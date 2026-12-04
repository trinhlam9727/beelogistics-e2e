import { test, expect } from '@playwright/test';
import { LoginPage } from '@pages/auth/LoginPage';
import { HeaderBar } from '@pages/components/HeaderBar';
import data from '@data/auth/login.json';

const env = process.env;
const msg = data.messages;

// Test login phải bắt đầu khi CHƯA đăng nhập → xóa session đã lưu
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Login', { tag: '@auth' }, () => {
  let login: LoginPage;

  // Hook: mỗi test đều bắt đầu ở trang Login
  test.beforeEach(async ({ page }) => {
    login = new LoginPage(page);
    await login.goto();
  });

  test('TC-LOGIN-001 Đăng nhập thành công', { tag: '@smoke' }, async ({ page }) => {
    await login.login(env.SALES_USER!, env.SALES_PASS!);
    await new HeaderBar(page).expectLoggedInAs(env.SALES_NAME!);
  });

  test('TC-LOGIN-002 Sai password', { tag: '@regression' }, async () => {
    await login.login(env.SALES_USER!, 'WrongPass@1');
    await login.expectError(msg.invalidCredential);
    await login.expectOnLoginPage();
  });

  test('TC-LOGIN-003 Username không tồn tại', { tag: '@regression' }, async () => {
    await login.login(`notexist_${Date.now()}`, 'Abc@12345');
    await login.expectError(msg.invalidCredential);
  });

  // Data-driven: TC-LOGIN-004, 005, 010 sinh ra từ file JSON (lỗi bắt buộc nhập hiện dưới từng ô trống)
  for (const c of data.validationCases) {
    test(`${c.id} ${c.title}`, { tag: '@regression' }, async () => {
      await login.login(c.username, c.password);
      await login.expectRequiredErrors(c.requiredErrors);
      await login.expectOnLoginPage();
    });
  }

  test('TC-LOGIN-007 Tài khoản bị khóa', { tag: '@regression' }, async () => {
    test.skip(!env.INACTIVE_USER, 'Chưa có tài khoản Inactive trên môi trường này');
    // Lưu ý: UI trả cùng thông báo cho tài khoản bị khóa và sai thông tin, nên TC này chưa chứng minh được là do tài khoản bị khóa
    await login.login(env.INACTIVE_USER!, env.INACTIVE_PASS!);
    await login.expectError(msg.inactive);
  });

  test('TC-LOGIN-009 Vào URL nội bộ khi chưa login', { tag: ['@regression', '@security'] }, async ({ page }) => {
    await page.goto('/partner-management');
    await login.expectOnLoginPage();
    // Sau khi đăng nhập hệ thống phải quay lại đúng trang đã định vào
    await expect(page).toHaveURL(/redirect=%2Fpartner-management/);
  });
});