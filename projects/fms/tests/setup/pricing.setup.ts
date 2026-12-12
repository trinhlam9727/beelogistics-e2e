import { test as setup, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { env, authFile } from '@utils/env';

/**
 * Đăng nhập tài khoản Pricing (pricing04) một lần và lưu phiên vào `.auth/<env>-pricing.json`.
 * Không đụng phiên Operation. Chạy riêng: `npm run setup:auth:pricing`.
 *
 * Mật khẩu chỉ lấy từ biến môi trường (PRICING_USER, PRICING_PASS), không ghi vào mã hay log.
 * Cùng quy trình với auth.setup.ts: chọn English trước khi đăng nhập rồi kiểm tra đã đổi được.
 */
setup('Đăng nhập Pricing và đặt giao diện English', async ({ page }) => {
  setup.skip(env.uiLang !== 'en', 'Bước này mới hỗ trợ UI_LANG=en');
  const { user, password } = env.users.pricing;
  if (!user || !password) throw new Error('Thiếu PRICING_USER hoặc PRICING_PASS trong config/.env.' + env.name);

  await page.goto('/login');

  await page.getByRole('combobox').first().click();
  await page.getByRole('listbox').getByText(/^(ANH|ENG)$/).click();
  await expect(
    page.getByRole('button', { name: 'Login' }),
    'Không chuyển được sang giao diện English ở trang đăng nhập',
  ).toBeVisible();

  await page.getByPlaceholder(/username/i).fill(user);
  await page.getByPlaceholder(/password/i).fill(password);
  await page.getByRole('button', { name: 'Login' }).click();

  await page.waitForURL(/\/dashboard/);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(
    page.getByText('ENG', { exact: true }),
    'Đã đăng nhập nhưng giao diện không phải English',
  ).toBeVisible();

  const file = authFile('pricing');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.context().storageState({ path: file });
});
