import { test as setup } from '@playwright/test';
import { defaultRole, roleLabel } from '../../project';
import { loginRole } from '../../pages/login';

/**
 * Đăng nhập vai mặc định của project một lần và lưu phiên cho mọi test, theo cách đăng nhập khai ở project.json.
 * Dùng khi project không có tests/setup/auth.setup.ts riêng. Mật khẩu chỉ lấy từ biến môi trường, không ghi vào log.
 */
setup(`Đăng nhập vai mặc định (${roleLabel(defaultRole()) || defaultRole()})`, async ({ page }) => {
  await loginRole(page, defaultRole());
});
