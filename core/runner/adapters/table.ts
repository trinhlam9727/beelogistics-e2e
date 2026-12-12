import type { Locator, Page } from '@playwright/test';
import { UiError } from '../core/errors';

/**
 * Adapter bảng. Dòng thông báo "No results found" chỉ có một ô, không tính là dòng dữ liệu.
 * Cột lấy theo tên tiêu đề; ô chọn dòng ở cột đầu có tiêu đề trống.
 */
export async function resolveTable(page: Page, zone?: string): Promise<Locator> {
  let t: Locator;
  if (!zone || zone === 'Result') {
    t = page.getByRole('table');
    await t.first().waitFor({ state: 'attached' });
    const n = await t.count();
    if (n !== 1) throw new UiError(`Có ${n} bảng trên màn hình: cần chỉ rõ vùng của bảng (tên mục, ví dụ Danh sách liên hệ)`);
    return t;
  }
  // Vùng là tiêu đề mục: lấy bảng đầu tiên sau tiêu đề đó
  const h = page.getByRole('heading', { name: zone, exact: true });
  await h.first().waitFor({ state: 'attached' }).catch(() => {
    throw new UiError(`Không thấy mục '${zone}' trên màn hình`);
  });
  t = h.first().locator('xpath=following::table[1]');
  return t;
}

export async function columns(table: Locator): Promise<string[]> {
  return (await table.locator('thead th').allInnerTexts()).map((s) => s.trim());
}

export interface TableData {
  columns: string[];
  rows: string[][];
}

export async function readTable(table: Locator): Promise<TableData> {
  const cols = await columns(table);
  const rows = await table.locator('tbody tr').evaluateAll((trs) =>
    trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => (td as HTMLElement).innerText.trim())).filter((cells) => cells.length > 1),
  );
  return { columns: cols, rows };
}

export function colIndex(cols: string[], name: string): number {
  const i = cols.indexOf(name);
  if (i < 0) throw new UiError(`Bảng không có cột '${name}'. Các cột: ${cols.filter(Boolean).join('; ')}`);
  return i;
}

export async function dataRowCount(table: Locator): Promise<number> {
  return (await readTable(table)).rows.length;
}

/** Chân bảng: "Showing 1 to 10 of 52 results" → { from, to, total }. */
export async function footer(page: Page): Promise<{ from: number; to: number; total: number }> {
  const el = page.getByText(/Showing \d+ to \d+ of \d+ results/).first();
  await el.waitFor({ state: 'visible' });
  const m = /Showing (\d+) to (\d+) of (\d+) results/.exec(await el.innerText());
  if (!m) throw new UiError('Không đọc được chân bảng "Showing x to y of N results"');
  return { from: Number(m[1]), to: Number(m[2]), total: Number(m[3]) };
}

/** Số dòng mỗi trang đang chọn (nút chọn số dòng, chỉ chứa chữ số). */
export async function perPage(page: Page): Promise<number> {
  const t = page.locator('button[data-slot="select-trigger"]').filter({ hasText: /^\d+$/ }).first();
  return Number((await t.innerText()).trim());
}

/** Trang hiện tại suy từ chân bảng và số dòng mỗi trang. */
export async function currentPage(page: Page): Promise<number> {
  const f = await footer(page);
  const pp = await perPage(page);
  return Math.floor((f.from - 1) / pp) + 1;
}
