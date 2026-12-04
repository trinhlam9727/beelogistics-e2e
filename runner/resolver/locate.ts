import type { Locator, Page } from '@playwright/test';
import { UiError, UserError } from '../core/errors';
import type { RunContext } from '../core/types';
import { find, namesOf, suggest } from '../core/catalog';
import { overrideFor } from './overrides';
import { scopeRoot } from './scope';

type Root = Page | Locator;
type Strategy = (root: Root, name: string) => Locator;

/** Cách tìm theo loại component (docs/runner-design.md mục 4). */
const STRATEGIES: Record<string, Strategy[]> = {
  'input text': [
    (r, n) => r.getByLabel(n, { exact: true }),
    (r, n) => r.getByRole('textbox', { name: n, exact: true }),
    (r, n) => r.getByPlaceholder(n, { exact: true }),
    // Nhãn không gắn với ô (màn tạo Partner): lấy ô nhập trong khung của trường (div ngoài cùng chỉ có một nhãn)
    (r, n) =>
      r
        .locator('label')
        .filter({ hasText: new RegExp('^\\s*' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s*\\*)?\\s*$') })
        .first()
        .locator('xpath=ancestor::div[count(.//label)=1][last()]')
        .locator('input:not([role=combobox]):not([type=checkbox]), textarea')
        .first(),
  ],
  textarea: [(r, n) => r.getByLabel(n, { exact: true }), (r, n) => r.getByRole('textbox', { name: n, exact: true })],
  dropdown: [(r, n) => r.getByRole('combobox', { name: n, exact: true }), (r, n) => r.getByLabel(n, { exact: true })],
  checkbox: [(r, n) => r.getByRole('checkbox', { name: n, exact: true })],
  nút: [(r, n) => r.getByRole('button', { name: n, exact: true })],
  link: [(r, n) => r.getByRole('link', { name: n, exact: true })],
  tab: [(r, n) => r.getByRole('tab', { name: n, exact: true })],
  'tab con': [(r, n) => r.getByRole('tab', { name: n, exact: true })],
  'menu item': [
    (r, n) => r.getByRole('menuitem', { name: n, exact: true }),
    (r, n) => r.getByRole('option', { name: n, exact: true }),
    (r, n) => r.getByRole('button', { name: n, exact: true }), // mục trong popover Change Status là button
  ],
};

export function supportedComponents(): string[] {
  return Object.keys(STRATEGIES);
}

/** Ô lọc nhanh nằm trong tiêu đề cột và không có tên truy cập: tìm theo tên cột. */
function quickFilter(page: Page, name: string): Locator | undefined {
  const m = /^ô lọc nhanh (.+)$/.exec(name);
  if (!m) return undefined;
  const col = m[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return page.getByRole('table').locator('thead th').filter({ hasText: new RegExp(`^\\s*${col}\\s*$`) }).locator('input');
}

/**
 * Tìm đúng một phần tử theo loại component, nhãn và vùng.
 * Không thấy hoặc thấy nhiều hơn một thì dừng và báo kèm gợi ý, không đoán.
 */
export async function locate(ctx: RunContext, component: string, name: string, scope?: string, timeout = 15_000): Promise<Locator> {
  const candidates: Locator[] = [];

  const ov = overrideFor(component, name);
  if (ov) {
    let l = ctx.page.locator(ov.selector);
    if (ov.hasText) l = l.filter({ hasText: new RegExp(ov.hasText) });
    candidates.push(ov.first ? l.first() : l);
  }
  const qf = component === 'input text' ? quickFilter(ctx.page, name) : undefined;
  if (qf) candidates.push(qf);

  if (!candidates.length) {
    const strategies = STRATEGIES[component];
    if (!strategies) throw new UserError(`component '${component}' chưa hỗ trợ (hỗ trợ: ${supportedComponents().join(', ')})`);
    const root = scopeRoot(ctx.page, scope);
    candidates.push(...strategies.map((s) => s(root, name)));
  }

  try {
    await Promise.any(candidates.map((l) => l.first().waitFor({ state: 'attached', timeout })));
  } catch {
    const sg = suggest(name, namesOf(ctx.catalog, [component]));
    const known = find(ctx.catalog, name, [component]).length
      ? ''
      : ` (nhãn này ${ctx.catalog.byName.has(name) ? 'có trong danh mục nhưng ở loại khác' : 'không có trong danh mục'})`;
    throw new UiError(`Không thấy ${component} '${name}' trên màn hình${scope ? ' trong ' + scope : ''}${known}${sg.length ? '. Có phải: ' + sg.join(' / ') + '?' : ''}`);
  }

  for (const loc of candidates) {
    const n = await loc.count();
    if (n === 1) return loc;
    if (n > 1) throw new UiError(`Có ${n} ${component} tên '${name}' trên màn hình: cần ghi rõ vùng (trong <vùng>) hoặc khai báo ngoại lệ`);
  }
  throw new UiError(`${component} '${name}' xuất hiện rồi biến mất, thử lại`);
}
