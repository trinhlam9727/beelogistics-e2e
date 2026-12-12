import { test, expect } from '@fixtures';

/**
 * Kiểm tra phiên Operation đã lưu ở `.auth/` còn dùng được và giao diện vẫn là English.
 * Chạy không cần đăng nhập lại: npx playwright test --project=chromium --no-deps tests/smoke/session.spec.ts
 */
test('TC-AUTH-001 Phiên Operation đã lưu vào được Dashboard và giao diện là English', { tag: ['@smoke', '@auth'] }, async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  // Nút chọn ngôn ngữ ở đầu trang hiện "ENG" khi giao diện là English (kiểm bằng cách này vì
  // một số chuỗi trên Dashboard có thể không dịch nên không chứng minh được ngôn ngữ)
  await expect(page.getByText('ENG', { exact: true }), 'Phiên đã lưu không giữ giao diện English').toBeVisible();
});
