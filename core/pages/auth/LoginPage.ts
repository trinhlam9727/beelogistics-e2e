import { Page, Locator, expect } from '@playwright/test';

/**
 * Trang đăng nhập. Giao diện cố định English (Constitution #13): trang login mặc định tiếng Việt
 * nên `goto()` luôn chọn English trước (nút chọn ngôn ngữ ở góc trên phải, nhãn "ANH" hoặc "ENG").
 * Trường đăng nhập là "Username" (không phải email), nên không có kiểm tra định dạng email.
 */
export class LoginPage {
  readonly username: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly requiredErrors: Locator;

  constructor(private page: Page) {
    this.username = page.getByPlaceholder(/username/i);
    this.password = page.getByPlaceholder(/password/i);
    this.submit = page.getByRole('button', { name: 'Login' });
    // Lỗi bắt buộc nhập hiện dưới từng ô để trống
    this.requiredErrors = page.getByText('This field is required.');
  }

  async goto() {
    await this.page.goto('/login');
    await this.page.getByRole('combobox').first().click();
    await this.page.getByRole('listbox').getByText(/^(ANH|ENG)$/).click();
    await expect(this.submit, 'Không chuyển được sang giao diện English ở trang đăng nhập').toBeVisible();
  }

  async login(username: string, password: string) {
    await this.username.fill(username);
    await this.password.fill(password);
    await this.submit.click();
  }

  /** Thông báo lỗi của máy chủ hiện dạng toast (tiêu đề "Lỗi" luôn là tiếng Việt, nội dung tiếng Anh). */
  async expectError(message: string) {
    await expect(this.page.getByText(message).first()).toBeVisible();
  }

  /** Số ô bắt buộc nhập đang báo lỗi "This field is required." */
  async expectRequiredErrors(count: number) {
    await expect(this.requiredErrors).toHaveCount(count);
  }

  async expectOnLoginPage() {
    await expect(this.page).toHaveURL(/\/login/);
    // Chưa đăng nhập thì trang login mặc định tiếng Việt, nên nút Login/Đăng nhập đều chấp nhận
    await expect(this.page.getByRole('button', { name: /^(Login|Đăng nhập)$/ })).toBeVisible();
  }
}
