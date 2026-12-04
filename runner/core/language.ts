import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Đảm bảo giao diện là English (Constitution #13).
 *
 * Phát hiện 2026-11-21: ngôn ngữ giao diện là thiết lập lưu phía máy chủ theo tài khoản
 * (`/iam-admin-sloop/profile` → `profileData.language`), không nằm trong storageState. Bất kỳ ai đăng nhập cùng tài khoản
 * với ngôn ngữ khác ở trang đăng nhập đều có thể đổi nó, nên runner kiểm tra và tự đổi lại về English
 * mỗi lần mở màn hình thay vì tin vào phiên đã lưu.
 *
 * Nút chọn ngôn ngữ ở đầu trang là `button[role=combobox][data-slot=select-trigger]` hiện "ENG" hoặc "VIỆT";
 * dùng data-slot vì nút không có tên truy cập (ngoại lệ của Constitution #7).
 */
export async function ensureEnglish(page: Page, timeout = 15_000): Promise<void> {
  const trigger = page
    .locator('button[role="combobox"][data-slot="select-trigger"]')
    .filter({ hasText: /^(ENG|VIỆT)$/ })
    .first();
  await trigger.waitFor({ state: 'visible', timeout });
  if ((await trigger.innerText()).trim() === 'ENG') return;
  await trigger.click();
  // Trong giao diện tiếng Việt tùy chọn English có nhãn "ANH"
  await page.getByRole('listbox').getByText(/^(ANH|ENG)$/).click();
  await expect(trigger, 'Không đổi được giao diện về English').toHaveText('ENG', { timeout });
}
