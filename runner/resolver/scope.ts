import type { Locator, Page } from '@playwright/test';
import { UserError } from '../core/errors';

/** Bóc vùng từ Dữ liệu của bước: "trong Show/Hide column" → "Show/Hide column". */
export function scopeOf(data: string): string | undefined {
  const m = /^trong\s+(.+?)(\s*\[\?:.*)?$/.exec(data.trim());
  return m ? m[1] : undefined;
}

/**
 * Gốc để tìm phần tử theo vùng.
 *  - Show/Hide column, Change Status menu: nội dung popover đang mở
 *  - tab <tên>: tìm trong cả trang (chỉ tab đang hiện mới nằm trong cây truy cập)
 */
export function scopeRoot(page: Page, scope?: string): Page | Locator {
  if (!scope) return page;
  if (scope === 'Show/Hide column' || scope === 'Change Status menu') return page.locator('[data-slot*="popover-content"]');
  if (scope.startsWith('tab ')) return page;
  throw new UserError(`vùng '${scope}' chưa hỗ trợ`);
}
