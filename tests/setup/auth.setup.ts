import { test as setup, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { env, authFile } from '@utils/env';

/**
 * Đăng nhập tài khoản Operation một lần và lưu phiên (storageState) để mọi test dùng lại.
 *
 * Giao diện mặc định là Vietnamese và quay về Vietnamese khi hết phiên, nên bước này
 * LUÔN chọn English trước khi đăng nhập rồi kiểm tra đã đổi được (Constitution #13).
 *
 * Mật khẩu chỉ lấy từ biến môi trường (OPS_USER, OPS_PASS), không ghi vào mã hay log.
 */
setup('Đăng nhập Operation và đặt giao diện English', async ({ page }) => {
  setup.skip(env.uiLang !== 'en', 'Bước này mới hỗ trợ UI_LANG=en');

  await page.goto('/login');

  // 1. Chọn English TRƯỚC khi đăng nhập. Nút chọn ngôn ngữ ở góc trên phải (role combobox),
  //    trong danh sách tùy chọn tiếng Anh có nhãn "ANH" (giao diện Việt) hoặc "ENG" (giao diện Anh).
  await page.getByRole('combobox').first().click();
  await page.getByRole('listbox').getByText(/^(ANH|ENG)$/).click();

  // 2. Kiểm tra giao diện đã sang English; nếu không thì dừng ngay với thông báo rõ
  await expect(
    page.getByRole('button', { name: 'Login' }),
    'Không chuyển được sang giao diện English ở trang đăng nhập',
  ).toBeVisible();

  // 3. Đăng nhập
  await page.getByPlaceholder(/username/i).fill(env.users.ops.user);
  await page.getByPlaceholder(/password/i).fill(env.users.ops.password);
  await page.getByRole('button', { name: 'Login' }).click();

  // 4. Đã vào Dashboard và vẫn là English: nút chọn ngôn ngữ ở đầu trang hiện "ENG"
  await page.waitForURL(/\/dashboard/);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(
    page.getByText('ENG', { exact: true }),
    'Đã đăng nhập nhưng giao diện không phải English',
  ).toBeVisible();

  // 5. Lưu phiên (cookie + localStorage). Thư mục .auth nằm ngoài Git.
  const file = authFile('ops');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.context().storageState({ path: file });
});
