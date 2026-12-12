import { test as setup } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { env, authFile } from '../../env';
import { defaultRole } from '../../project';
import { ConfiguredLogin } from '../../pages/login';
import { inProject } from '../../paths';

/**
 * Đăng nhập vai mặc định của project một lần và lưu phiên cho mọi test, theo cách đăng nhập khai ở project.json.
 * Dùng khi project không có tests/setup/auth.setup.ts riêng. Mật khẩu chỉ lấy từ biến môi trường, không ghi vào log.
 */
setup('Đăng nhập vai mặc định của project', async ({ page }) => {
  const role = defaultRole();
  const acc = env.users[role];
  const login = new ConfiguredLogin(page);
  await login.goto();
  await login.login(acc.user, acc.password);
  await login.expectLoggedIn();
  const file = inProject(authFile(role));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.context().storageState({ path: file });
});
