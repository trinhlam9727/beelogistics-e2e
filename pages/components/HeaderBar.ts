import { Page, Locator, expect } from '@playwright/test';
import { env } from '@utils/env';

export class HeaderBar {
  // ===== 1. Khai báo biến locator =====
  readonly userMenu: Locator;
  readonly myAccount: Locator;
  readonly dashboardTitle: Locator;

  constructor(private page: Page) {
    // Chỉ khai báo cách tìm phần tử, KHÔNG click ở đây

    // Avatar: phần tử mở dropdown có chứa avatar (không phải nút chuông)
    this.userMenu = page.locator('[data-slot="dropdown-menu-trigger"]')
                        .filter({ has: page.locator('[data-slot="avatar-fallback"]') });

    // Link "My Account" trong dropdown avatar
    this.myAccount = page.getByRole('link', { name: 'My Account' });

    // Tiêu đề trang Dashboard (h1)
    this.dashboardTitle = page.getByRole('heading', { name: 'Dashboard', level: 1 });
  }

  // ===== 2. Kiểm tra đã đăng nhập – trang lúc này là Dashboard =====
  async expectLoggedIn() {
    // Chờ chuyển sang trang Dashboard (giới hạn = thời gian còn lại của cả test)
    await this.page.waitForURL(/\/dashboard/, { timeout: 0 });
    // Tiêu đề Dashboard hiện ra
    await expect(this.dashboardTitle).toBeVisible({ timeout: env.timeout.medium });
    // Avatar user hiện ra
    await expect(this.userMenu).toBeVisible();
  }

  // ===== 3. Kiểm tra tên đầy đủ trong trang Personal Profile =====
  async expectLoggedInAs(name?: string) {
    // Kiểm tra đã đăng nhập trước
    await this.expectLoggedIn();
    if (!name) return;

    // Bấm avatar → My Account
    await this.userMenu.click();
    await this.myAccount.click();

    // Đã vào đúng trang Personal Profile
    await expect(this.page).toHaveURL(/\/personal-profile/);
    await expect(this.page.getByRole('heading', { name: 'Personal profile' })).toBeVisible();

    // Kiểm tra đúng ô "Full name" (tên xuất hiện 2 lần trên trang)
    const fullNameField = this.page.getByText('Full name', { exact: true }).locator('..');
    await expect(fullNameField).toContainText(name);
  }

  // ===== 4. Đăng xuất: avatar → "Log out" (mục menu là div, không phải link) =====
  async logout() {
    await this.userMenu.click();
    await this.page.getByRole('menu').getByText('Log out', { exact: true }).click();
  }
}