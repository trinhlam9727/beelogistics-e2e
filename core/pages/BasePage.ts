import { expect, type Locator, type Page } from '@playwright/test';
import { Select } from './components/Select';
import { Table } from './components/Table';

/**
 * Lớp nền cho page object của mọi project (S.3, page object 2 tầng):
 * - Lõi giữ thao tác theo chuẩn ARIA/HTML, không biết giao diện riêng của ứng dụng nào.
 * - Project kế thừa và chỉ thêm phần riêng (thư viện giao diện, API, cách chọn ngày…).
 * Testcase Excel không cần page object: bộ chạy keyword chỉ dùng catalog nhãn.
 */
export class BaseUi {
  /** Vùng nội dung chính (mặc định thẻ main; ứng dụng không có thẻ main thì truyền 'body' hoặc selector của vùng) */
  readonly main: Locator;
  constructor(readonly page: Page, mainSelector = 'main') {
    this.main = page.locator(mainSelector);
  }

  /** Khối chứa nhãn `label` (ô nhập không gắn `for` thì tìm theo khối cha của nhãn) */
  field(label: string, scope: Locator = this.main): Locator {
    return scope.getByText(label, { exact: true }).first().locator('xpath=ancestor::div[1]');
  }

  /** Ô nhập theo nhãn: thử nhãn gắn chuẩn trước, không có thì ô trong khối của nhãn */
  input(label: string, scope: Locator = this.main): Locator {
    return scope.getByLabel(label, { exact: true }).or(this.field(label, scope).locator('input, textarea').first()).first();
  }

  /**
   * Bấm ô chọn rồi chọn tùy chọn `role=option` theo tên; `typeFirst` gõ từ khoá trước (ô có lọc).
   * Danh sách có lúc mở chậm hoặc đóng ngay khi màn đang vẽ lại, nên thử lại (Escape → mở → chọn) tới `timeoutMs`.
   */
  async choose(combo: Locator, option: string | RegExp, typeFirst?: string, timeoutMs = 60_000) {
    const opt = typeof option === 'string'
      ? this.page.getByRole('option', { name: option, exact: true }).first()
      : this.page.getByRole('option', { name: option }).first();
    let attempt = 0;
    await expect(async () => {
      if (attempt++ > 0) await this.page.keyboard.press('Escape');
      await combo.click();
      if (typeFirst) {
        await this.page.keyboard.press('Control+A');
        await this.page.keyboard.type(typeFirst, { delay: 60 });
      }
      await opt.click({ timeout: Math.min(20_000, timeoutMs) });
    }).toPass({ timeout: timeoutMs });
  }

  select(control: Locator): Select { return new Select(this.page, control); }
  table(zone?: string): Promise<Table> { return Table.find(this.page, zone); }

  /** Dòng trong bảng chứa chữ `text` */
  row(text: string | RegExp, scope: Locator = this.main): Locator {
    return scope.getByRole('row').filter({ hasText: text }).first();
  }

  /** Hộp xác nhận (role alertdialog, không có thì dialog) có tiêu đề `title`: bấm nút `button` */
  async confirm(title: string | RegExp, button: string | RegExp) {
    const d = this.page.getByRole('alertdialog', { name: title }).or(this.page.getByRole('dialog', { name: title })).first();
    await d.getByRole('button', { name: button }).click();
    await expect(d).toBeHidden();
  }

  /** Thông báo nổi mới nhất (role status/alert); project dùng thư viện khác thì ghi đè */
  toast(): Locator {
    return this.page.getByRole('status').or(this.page.getByRole('alert')).last();
  }
}

/** Màn có đường dẫn và tiêu đề cố định: open() mở màn và chờ tiêu đề hiện */
export abstract class BasePage<U extends BaseUi = BaseUi> {
  abstract readonly path: string;
  /** Tiêu đề (heading) chứng tỏ màn đã mở; bỏ trống thì chỉ chờ đường dẫn */
  readonly heading?: string | RegExp;
  readonly ui: U;
  constructor(readonly page: Page, ui?: U) { this.ui = ui ?? (new BaseUi(page) as U); }

  async open() {
    await this.page.goto(this.path);
    if (this.heading) await expect(this.page.getByRole('heading', { name: this.heading }).first()).toBeVisible();
  }
}
