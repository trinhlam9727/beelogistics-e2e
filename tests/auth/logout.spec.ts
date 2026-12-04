import { test, expect } from '@playwright/test';
import { LoginPage } from '@pages/auth/LoginPage';
import { HeaderBar } from '@pages/components/HeaderBar';

test.use({ storageState: { cookies: [], origins: [] } });

test('TC-LOGIN-008 Logout', { tag: ['@smoke', '@auth'] }, async ({ page }) => {
  // Arrange: đăng nhập
  const login = new LoginPage(page);
  const header = new HeaderBar(page);
  await login.goto();
  await login.login(process.env.SALES_USER!, process.env.SALES_PASS!);
  await header.expectLoggedInAs(process.env.SALES_NAME!);

  // Act: logout
  await header.logout();

  // Assert: về trang Login, Back không vào lại được
  await login.expectOnLoginPage();
  await page.goBack();
  await login.expectOnLoginPage();
});