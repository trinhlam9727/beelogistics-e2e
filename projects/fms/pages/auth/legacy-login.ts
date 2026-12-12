import { expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { env, authFile } from '@utils/env';
// G-32: import tĩnh. `await import('@qa/core/pages/login')` hỏng khi chạy qua Playwright (đường con của gói không có đuôi .ts)
import { loginRole } from '@qa/core/pages/login';

/**
 * Cách đăng nhập cũ viết tay (trước S.3), giữ làm phương án dự phòng.
 * Mặc định FMS đăng nhập theo project.json (lõi: loginRole). Chỉ khi đặt FMS_LEGACY_LOGIN=1 thì dùng hàm này,
 * ví dụ khi màn đăng nhập đổi mà chưa kịp sửa project.json.
 */
export async function legacyLogin(page: Page, role: string): Promise<string> {
  const { user, password } = env.users[role] ?? { user: '', password: '' };
  if (!user || !password) throw new Error(`Thiếu tài khoản vai ${role} trong config/.env.${env.name}`);
  await page.goto('/login');
  await page.getByRole('combobox').first().click();
  await page.getByRole('listbox').getByText(/^(ANH|ENG)$/).click();
  await expect(page.getByRole('button', { name: 'Login' }), 'Không chuyển được sang giao diện English ở trang đăng nhập').toBeVisible();
  await page.getByPlaceholder(/username/i).fill(user);
  await page.getByPlaceholder(/password/i).fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
  await page.waitForURL(/\/dashboard/);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByText('ENG', { exact: true }), 'Đã đăng nhập nhưng giao diện không phải English').toBeVisible();
  const file = authFile(role);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.context().storageState({ path: file });
  return file;
}

/** Đăng nhập một vai: mặc định theo project.json, FMS_LEGACY_LOGIN=1 thì theo cách cũ */
export async function fmsLogin(page: Page, role: string): Promise<string> {
  if (process.env.FMS_LEGACY_LOGIN === '1') return legacyLogin(page, role);
  return loginRole(page, role);
}
