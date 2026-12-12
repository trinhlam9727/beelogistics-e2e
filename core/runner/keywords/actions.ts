import { expect } from '@playwright/test';
import { UiError, UserError } from '../core/errors';
import { ensureEnglish } from '../core/language';
import { isBlankToken, resolveTokens } from '../core/tokens';
import type { KeywordHandler } from '../core/types';
import { colIndex, columns, readTable } from '../adapters/table';
import { selectOption } from '../adapters/select';
import { locate } from '../resolver/locate';
import { scopeOf } from '../resolver/scope';
import { irreversibleAllowed, isIrreversibleName } from '../../guard';

/** Mở màn hình theo danh mục (config/labels.json) hoặc mở trực tiếp URL. */
export const open: KeywordHandler = {
  id: 'mo',
  action: 'Mở',
  components: ['màn hình', 'url'],
  async run(ctx, s) {
    let url: string;
    let ready: { component: string; name: string } | undefined;
    if (s.component === 'url') {
      url = s.data;
    } else {
      const screen = ctx.catalog.screens[s.name];
      if (!screen?.url) throw new UserError(`màn hình '${s.name}' chưa có URL trong danh mục`);
      if (screen.url.includes('<')) throw new UserError(`màn hình '${s.name}' có tham số trong URL: mở bằng Mở | url | | <đường dẫn>`);
      url = screen.url;
      ready = screen.ready;
    }
    const mark = ctx.net.mark();
    await ctx.page.goto(url);
    await ensureEnglish(ctx.page);
    if (ready) await expect(await locate(ctx, ready.component, ready.name)).toBeVisible();
    await ctx.net.settle(mark);
  },
};

/** Nhập giá trị vào ô văn bản. */
export const input: KeywordHandler = {
  id: 'nhap',
  action: 'Nhập',
  components: ['input text', 'textarea'],
  async run(ctx, s) {
    const el = await locate(ctx, s.component!, s.name);
    await el.fill(isBlankToken(s.data) ? '' : resolveTokens(s.data));
  },
};

/** Chọn giá trị trong dropdown. */
export const select: KeywordHandler = {
  id: 'chon',
  action: 'Chọn',
  components: ['dropdown'],
  supports: (s) => s.data.trim() !== '' && !/^\(.*\)$/.test(s.data.trim()),
  async run(ctx, s) {
    const el = await locate(ctx, 'dropdown', s.name);
    await selectOption(ctx.page, el, resolveTokens(s.data));
  },
};

/** Tick hoặc bỏ tick checkbox. "Select row" với dữ liệu "dòng <Cột> = <giá trị>" chọn đúng dòng của bảng. */
function tick(action: 'Tick' | 'Bỏ tick'): KeywordHandler {
  return {
    id: action === 'Tick' ? 'tick' : 'bo-tick',
    action,
    components: ['checkbox'],
    async run(ctx, s) {
      let cb;
      const m = /^dòng (.+?) = (.+)$/.exec(s.data.trim());
      if (s.name === 'Select row' && m) {
        // Màn hình nhiều bảng (màn chi tiết có hai bảng con): lấy bảng có cột cần tìm
        const tables = ctx.page.getByRole('table');
        await tables.first().waitFor({ state: 'attached' });
        let table = tables.first();
        if ((await tables.count()) > 1) {
          const hit = [];
          for (const t of await tables.all()) if ((await columns(t)).includes(m[1])) hit.push(t);
          if (hit.length !== 1) throw new UiError(`Có ${hit.length} bảng chứa cột '${m[1]}' (cần đúng 1)`);
          table = hit[0];
        }
        const idx = colIndex((await readTable(table)).columns, m[1]);
        const row = table.locator('tbody tr').filter({ has: ctx.page.locator('td') }).filter({
          has: ctx.page.locator(`td:nth-child(${idx + 1})`, { hasText: new RegExp(`^\\s*${m[2].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`) }),
        });
        const n = await row.count();
        if (n !== 1) throw new UiError(`Tìm thấy ${n} dòng có ${m[1]} = ${m[2]} (cần đúng 1)`);
        cb = row.getByRole('checkbox', { name: 'Select row' });
      } else {
        cb = await locate(ctx, 'checkbox', s.name, scopeOf(s.data));
      }
      if (action === 'Tick') await cb.check();
      else await cb.uncheck();
    },
  };
}
export const tickKw = tick('Tick');
export const untickKw = tick('Bỏ tick');

/** Bấm nút, liên kết, tab, mục menu; chờ dữ liệu tải xong. */
export const click: KeywordHandler = {
  id: 'bam',
  action: 'Bấm',
  components: ['nút', 'link', 'tab', 'tab con', 'menu item'],
  async run(ctx, s) {
    // Chốt chặn lần hai (lần một ở spec): không bao giờ bấm nút không đảo ngược khi máy chưa cho phép
    if (isIrreversibleName(s.name) && !irreversibleAllowed()) throw new UserError(`Bước "${s.raw}" là bước không đảo ngược, máy chưa đặt ALLOW_IRREVERSIBLE=1 nên không bấm`);
    const el = await locate(ctx, s.component!, s.name, scopeOf(s.data));
    const mark = ctx.net.mark();
    await el.click();
    await ctx.net.settle(mark);
  },
};

/** Đóng menu hoặc hộp thoại mà không chọn gì. */
export const close: KeywordHandler = {
  id: 'dong',
  action: 'Đóng',
  components: ['menu', 'hộp thoại'],
  async run(ctx) {
    await ctx.page.keyboard.press('Escape');
  },
};
