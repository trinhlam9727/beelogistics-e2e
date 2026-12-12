import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { UiError } from '../core/errors';
import { firstOutOfOrderDesc } from '../core/collation';
import type { KeywordHandler, RunContext } from '../core/types';
import { colIndex, columns, currentPage, footer, perPage, readTable, resolveTable } from '../adapters/table';
import { readOptions } from '../adapters/select';
import { locate } from '../resolver/locate';
import { overrideFor } from '../resolver/overrides';
import { isFieldScope, loadCatalog } from '../core/catalog';

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const stripPending = (s: string) => s.replace(/\[\?:[^\]]*\]/g, '').trim();
const items = (data: string) => stripPending(data).split(';').map((x) => x.trim()).filter(Boolean);

type Cond =
  | { kind: 'only'; col: string; op: 'là' | 'chứa'; val: string }
  | { kind: 'none'; col: string; op: 'là' | 'chứa'; val: string }
  | { kind: 'empty' }
  | { kind: 'sortDesc'; col: string }
  | { kind: 'noCol'; col: string }
  | { kind: 'perPage' }
  | { kind: 'total' };

function parseCond(data: string): Cond | undefined {
  const d = stripPending(data);
  let m: RegExpExecArray | null;
  if ((m = /^chỉ có dòng (.+?) (là|chứa) (.+)$/.exec(d))) return { kind: 'only', col: m[1], op: m[2] as 'là' | 'chứa', val: m[3] };
  if ((m = /^không có dòng (.+?) (là|chứa) (.+)$/.exec(d))) return { kind: 'none', col: m[1], op: m[2] as 'là' | 'chứa', val: m[3] };
  if (d === 'trống') return { kind: 'empty' };
  if ((m = /^sắp xếp giảm dần (.+)$/.exec(d))) return { kind: 'sortDesc', col: m[1] };
  if ((m = /^không có cột (.+)$/.exec(d))) return { kind: 'noCol', col: m[1] };
  if (d === 'số dòng không vượt Per page') return { kind: 'perPage' };
  if (d === 'tổng số kết quả khớp số dòng qua các trang') return { kind: 'total' };
  return undefined;
}

const match = (cell: string, op: 'là' | 'chứa', val: string) => (op === 'là' ? cell.trim() === val : cell.toLowerCase().includes(val.toLowerCase()));

/** Chạy kiểm tra có thể thử lại tới khi đạt: hàm trả về chuỗi rỗng khi đạt, hoặc mô tả sai lệch. */
async function poll(fn: () => Promise<string>, message: string): Promise<void> {
  try {
    await expect.poll(fn, { message }).toBe('');
  } catch (e) {
    throw new UiError((e as Error).message);
  }
}

async function countAcrossPages(ctx: RunContext): Promise<{ total: number; counted: number }> {
  const { page } = ctx;
  const nav = (sel: string) => page.locator(sel);
  if ((await currentPage(page)) !== 1) {
    const mark = ctx.net.mark();
    await nav('main nav button:text-is("1")').click();
    await ctx.net.settle(mark);
  }
  const total = (await footer(page)).total;
  let counted = 0;
  for (let i = 0; i < 500; i++) {
    counted += (await readTable(await resolveTable(page))).rows.length;
    const next = nav('main nav li:last-child button');
    if (await next.isDisabled()) break;
    const mark = ctx.net.mark();
    await next.click();
    await ctx.net.settle(mark);
  }
  return { total, counted };
}

async function checkTable(ctx: RunContext, zone: string, c: Cond): Promise<void> {
  const { page } = ctx;
  const get = async () => readTable(await resolveTable(page, zone));
  switch (c.kind) {
    case 'only':
      return poll(async () => {
        const t = await get();
        const i = colIndex(t.columns, c.col);
        if (t.rows.length === 0) return 'Bảng không có dòng nào';
        const bad = t.rows.findIndex((r) => !match(r[i] ?? '', c.op, c.val));
        return bad < 0 ? '' : `Dòng ${bad + 1}: ${c.col} = "${t.rows[bad][i]}", mong đợi ${c.op} "${c.val}"`;
      }, `Bảng phải chỉ có dòng có ${c.col} ${c.op} ${c.val}`);
    case 'none':
      return poll(async () => {
        const t = await get();
        const i = colIndex(t.columns, c.col);
        const hit = t.rows.findIndex((r) => match(r[i] ?? '', c.op, c.val));
        return hit < 0 ? '' : `Vẫn còn dòng ${hit + 1} có ${c.col} ${c.op} "${c.val}"`;
      }, `Bảng không được có dòng có ${c.col} ${c.op} ${c.val}`);
    case 'empty':
      return poll(async () => ((await get()).rows.length === 0 ? '' : `Bảng còn ${(await get()).rows.length} dòng dữ liệu`), 'Bảng vẫn còn dòng dữ liệu, mong đợi trống');
    case 'sortDesc':
      return poll(async () => {
        const t = await get();
        const i = colIndex(t.columns, c.col);
        const vals = t.rows.map((r) => r[i] ?? '');
        // Cột ngày (yyyy-mm-dd) so sánh theo chuỗi; cột mã so sánh theo thứ tự của hệ thống
        const isDate = vals.length > 0 && vals.every((v) => /^\d{4}-\d{2}-\d{2}/.test(v));
        const bad = isDate ? vals.slice(1).map((v, k) => [vals[k], v] as [string, string]).find(([a, b]) => a < b) : firstOutOfOrderDesc(vals);
        return bad ? `"${bad[0]}" đứng trước "${bad[1]}" trái thứ tự giảm dần theo ${c.col}` : '';
      }, `Bảng phải sắp xếp giảm dần theo ${c.col}`);
    case 'noCol':
      return poll(async () => ((await columns(await resolveTable(page, zone))).includes(c.col) ? `Cột ${c.col} vẫn còn` : ''), `Cột ${c.col} phải ẩn`);
    case 'perPage': {
      const t = await get();
      const pp = await perPage(page);
      if (t.rows.length > pp) throw new UiError(`Trang có ${t.rows.length} dòng, vượt số dòng mỗi trang ${pp}`);
      return;
    }
    case 'total': {
      const r = await countAcrossPages(ctx);
      if (r.counted !== r.total) throw new UiError(`Chân bảng ghi ${r.total} kết quả nhưng đếm được ${r.counted} dòng qua các trang`);
      return;
    }
  }
}

const labelOf = (page: Page, name: string): Locator => page.locator('main label').filter({ hasText: new RegExp(`^\\s*${esc(name)}(\\s*\\*)?\\s*$`) });

/** Kiểm tra trạng thái biểu mẫu: tên đặc biệt của `Kiểm tra | hiển thị | <tên> | <dữ liệu>`. */
const FORM_STATE = ['lỗi bắt buộc', 'có lỗi bắt buộc', 'không có lỗi bắt buộc', 'số lỗi bắt buộc', 'tab bị khóa', 'trường bị khóa', 'nút bị khóa', 'thứ tự tab'];
/** Chuẩn thông báo (QC-02, 2026-11-30): mỗi trường một câu riêng "<Tên trường> is required." */
const requiredMessage = (field: string) => `${field} is required.`;
/** Thông báo bắt buộc ở một ô, bất kể câu chữ. Thông báo của danh sách vai trò ("This list ...") được lọc riêng khi đếm. */
const ANY_FIELD_REQUIRED = / is required\.\s*$/;

/** Khung của một trường: thẻ div ngoài cùng chỉ chứa đúng một nhãn (chứa cả ô nhập và thông báo lỗi dưới ô). */
const fieldBox = (page: Page, name: string): Locator => labelOf(page, name).first().locator('xpath=ancestor::div[count(.//label)=1][last()]');

async function checkFormState(page: Page, kind: string, data: string): Promise<void> {
  switch (kind) {
    case 'lỗi bắt buộc':
      for (const n of items(data)) await expect(fieldBox(page, n).getByText(requiredMessage(n), { exact: true }), `Trường '${n}' không báo "${requiredMessage(n)}"`).toBeVisible();
      return;
    case 'có lỗi bắt buộc':
      for (const n of items(data)) await expect(fieldBox(page, n).getByText(ANY_FIELD_REQUIRED), `Trường '${n}' không báo lỗi bắt buộc`).toBeVisible();
      return;
    case 'không có lỗi bắt buộc':
      for (const n of items(data)) await expect(fieldBox(page, n).getByText(/is required/), `Trường '${n}' báo lỗi bắt buộc dù đã nhập`).toHaveCount(0);
      return;
    case 'số lỗi bắt buộc':
      await expect(page.getByText(ANY_FIELD_REQUIRED).filter({ hasNotText: /This list|At least one/ }), `Số ô báo lỗi bắt buộc khác ${data}`).toHaveCount(Number(data));
      return;
    case 'thứ tự tab': {
      const want = items(data);
      await poll(async () => {
        const have = (await page.getByRole('tab').allInnerTexts()).map((t) => t.trim());
        return have.join(' > ') === want.join(' > ') ? '' : `Thứ tự tab là: ${have.join(' > ')}`;
      }, `Các tab phải theo thứ tự ${want.join(' > ')}`);
      return;
    }
    case 'tab bị khóa':
      for (const n of items(data)) await expect(page.getByRole('tab', { name: n, exact: true }), `Tab '${n}' không bị khóa`).toBeDisabled();
      return;
    case 'trường bị khóa':
      for (const n of items(data)) await expect(fieldBox(page, n).locator('input,textarea').first(), `Trường '${n}' không bị khóa`).toBeDisabled();
      return;
    case 'nút bị khóa':
      for (const n of items(data)) await expect(page.getByRole('button', { name: n, exact: true }), `Nút '${n}' không bị khóa`).toBeDisabled();
      return;
  }
}

async function expectAll(names: string[], make: (n: string) => Locator, kind: string): Promise<void> {
  for (const n of names) await expect(make(n), `Không thấy ${kind} '${n}'`).toBeVisible();
}

async function optionsOf(ctx: RunContext, name: string): Promise<string[]> {
  const { page } = ctx;
  if (name === 'Change Status') {
    const popover = page.locator('[data-slot*="popover-content"]');
    await popover.first().waitFor({ state: 'visible' });
    return (await popover.getByRole('button').allInnerTexts()).map((s) => s.trim());
  }
  return readOptions(page, await locate(ctx, 'dropdown', name));
}

/** Kiểm tra: hiển thị, danh sách phần tử, nút khả dụng, bảng, trường, tùy chọn. */
export const check: KeywordHandler = {
  id: 'kiem-tra',
  action: 'Kiểm tra',
  components: ['hiển thị', 'bộ lọc', 'nút', 'cột', 'tab', 'tab con', 'trường', 'tùy chọn', 'nút khả dụng', 'bảng'],
  supports: (s) => {
    if (s.component === 'bảng') return !!parseCond(s.data);
    return stripPending(s.data) !== '';
  },
  async run(ctx, s) {
    const { page } = ctx;
    const data = stripPending(s.data);
    switch (s.component) {
      case 'hiển thị':
        if (s.name && FORM_STATE.includes(s.name)) {
          await checkFormState(page, s.name, data);
        } else if (s.name === 'chỉ báo trang') {
          await poll(async () => ((await currentPage(page)) === Number(data) ? '' : `Đang ở trang ${await currentPage(page)}`), `Chỉ báo trang phải là ${data}`);
        } else if (s.name) {
          await expect(await resolveTable(page, s.name), `Không thấy "${data}" trong mục ${s.name}`).toContainText(data);
        } else {
          // Q-GATE: chữ có thể hiện ở nhiều chỗ (menu và tiêu đề trang): thấy ít nhất một chỗ là đạt (trước đây báo lỗi strict mode)
          await expect(page.getByText(data).filter({ visible: true }).first(), `Không thấy văn bản "${data}"`).toBeVisible();
        }
        return;
      case 'bộ lọc':
        return expectAll(items(data), (n) => labelOf(page, n), 'bộ lọc');
      case 'nút':
        return expectAll(items(data), (n) => page.getByRole('button', { name: n, exact: true }), 'nút');
      case 'tab':
      case 'tab con':
        return expectAll(items(data), (n) => page.getByRole('tab', { name: n, exact: true }), s.component);
      case 'nút khả dụng':
        for (const n of items(data)) await expect(page.getByRole('button', { name: n, exact: true }), `Nút '${n}' không khả dụng`).toBeEnabled();
        return;
      case 'cột': {
        const want = items(data);
        return poll(async () => {
          const have = (await columns(await resolveTable(page, s.name))).filter(Boolean);
          const missing = want.filter((c) => !have.includes(c));
          return missing.length ? `Thiếu cột: ${missing.join('; ')}. Có: ${have.join('; ')}` : '';
        }, 'Bảng phải có đủ các cột');
      }
      case 'trường':
        if (!s.name || s.name === 'General Info' || data.includes(';') || isFieldScope(loadCatalog(), s.name)) return expectAll(items(data), (n) => labelOf(page, n), 'trường');
        return poll(async () => {
          const byLabel = page.getByLabel(s.name, { exact: true });
          let input = byLabel;
          if ((await byLabel.count()) === 0) {
            // Nhãn không gắn với ô (một số form tạo/sửa/xem): dùng ngoại lệ nếu có, không thì ô trong khung của trường
            const ov = overrideFor('dropdown', s.name);
            input = ov && (await page.locator(ov.selector).count()) === 1 ? page.locator(ov.selector) : fieldBox(page, s.name).locator('input:not([type=hidden]):not([type=checkbox]), textarea').first();
            if ((await input.count()) === 0) return `Chưa thấy trường ${s.name}`;
          }
          const v = await input.inputValue();
          const want = data === '(rỗng)' ? '' : data;
          return v === want ? '' : `Trường ${s.name} = "${v}", mong đợi "${want}"`;
        }, `Trường ${s.name} phải có giá trị đúng`);
      case 'tùy chọn': {
        const have = await optionsOf(ctx, s.name);
        const missing = items(data).filter((o) => !have.includes(o));
        if (missing.length) throw new UiError(`${s.name} thiếu tùy chọn: ${missing.join('; ')}. Có: ${have.join('; ')}`);
        return;
      }
      case 'bảng':
        return checkTable(ctx, s.name, parseCond(data)!);
    }
  },
};
