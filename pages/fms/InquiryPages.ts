import { expect, type Page } from '@playwright/test';
import { Ui } from './ui';

export interface InquiryInput {
  customerCode: string;
  /** Mã hoặc tên người liên hệ để chọn trong lookup; bỏ trống thì chọn dòng đầu */
  contact?: string;
  salesOwner: string;
  remark: string;
  commodityType: string;
  commodity: string;
  quantity: number;
  grossWeightKg: number;
  volumeCbm?: number;
  /** Bắt buộc với Sea; Air có thể bỏ qua nếu màn tự khóa/điền */
  shippingType?: string;
  origin: string;
  destination: string;
  /** Chế độ vận tải: mặc định Sea để giữ tương thích FCL/LCL */
  transportMode?: 'Sea' | 'Air';
  /** Chỉ với FCL */
  container?: string;
  containerQty?: number;
}

/** Màn Create an Inquiry (/sale-management/inquiry/create) */
export class InquiryCreatePage {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  async open() {
    await this.page.goto('/sale-management/inquiry/create');
    await expect(this.page.getByRole('heading', { name: 'Create an Inquiry', level: 1 })).toBeVisible();
  }

  /** Điền form và bấm Create. Trả mã Inquiry (từ phản hồi máy chủ) */
  async create(d: InquiryInput): Promise<{ code: string; status: string }> {
    const { ui, page } = this;
    const main = ui.main;
    await ui.choose(ui.field('Customer type *').getByRole('combobox'), 'Partner');
    await ui.lookup(ui.field('Customer Code *').getByRole('button'), d.customerCode, { box: 'Partner Code', value: d.customerCode });
    await ui.lookup(ui.field('Contact Person *').getByRole('button'), d.contact ?? '');
    await ui.choose(ui.field('Type of inquiry *').getByRole('combobox'), 'Shipment');
    await ui.lookup(ui.field('Sales Owner *').getByRole('button'), d.salesOwner);
    await main.getByRole('textbox', { name: 'Special requirement (Remark)' }).fill(d.remark);

    const cargo = main.getByRole('table').filter({ hasText: 'Commodity type' }).getByRole('row').nth(1).getByRole('cell');
    await ui.choose(cargo.nth(1).getByRole('combobox'), d.commodityType);
    await cargo.nth(2).getByRole('textbox').fill(d.commodity);
    await cargo.nth(4).getByRole('textbox').fill(String(d.quantity));
    await cargo.nth(7).getByRole('textbox').fill(String(d.grossWeightKg));
    if (d.volumeCbm) await cargo.nth(10).getByRole('textbox').fill(String(d.volumeCbm));

    const mode = d.transportMode ?? 'Sea';
    await main.getByRole('checkbox', { name: new RegExp(`^${mode}`) }).check();
    const route = main.getByRole('table').filter({ hasText: 'Shipping Type' }).getByRole('row').nth(1).getByRole('cell');
    if (d.shippingType) await ui.choose(route.nth(2).getByRole('combobox'), d.shippingType);
    await ui.typeAndPick(route.nth(3).getByRole('combobox'), d.origin);
    await ui.typeAndPick(route.nth(4).getByRole('combobox'), d.destination);

    if (d.container) {
      await main.getByRole('button', { name: 'Add Equipment' }).click();
      const eq = main.getByRole('table').filter({ hasText: 'Container / Truck Type' }).getByRole('row').nth(1).getByRole('cell');
      await ui.choose(eq.nth(1).getByRole('combobox'), new RegExp('^' + d.container));
      await eq.nth(2).getByRole('textbox').fill(String(d.containerQty ?? 1));
    }

    const resp = ui.waitAction('inquiry/create');
    await main.getByRole('button', { name: 'Create', exact: true }).click();
    const data = await Ui.ok<{ inquiry_code: string; inquiry_status: string }>(await resp, 'Tạo Inquiry');
    await expect(page).toHaveURL(new RegExp('/inquiry-detail/' + data.inquiry_code));
    return { code: data.inquiry_code, status: data.inquiry_status };
  }
}

/** Màn Manual Reviewing Inquiry (/sale-management/reviewing-inquiry/manual/:code) */
export class ManualReviewingPage {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  private code = '';

  async open(inquiryCode: string) {
    this.code = inquiryCode;
    await this.page.goto('/sale-management/reviewing-inquiry/manual/' + inquiryCode);
    await expect(this.page.getByRole('heading', { name: 'Manual Reviewing Inquiry', level: 1 })).toBeVisible();
    // Chờ dữ liệu Inquiry tải xong (mã và trạng thái hiện trên tab INQUIRY DETAIL) trước khi bấm Accept
    await expect(this.ui.main.getByText(inquiryCode, { exact: true }).first()).toBeVisible();
  }

  /** Accept: hộp thoại "Override & Accept" bắt nhập Process note. Trả review_code và trạng thái Inquiry */
  async accept(note: string): Promise<{ reviewCode: string; inquiryStatus: string }> {
    await this.ui.main.getByRole('button', { name: 'Accept', exact: true }).click();
    const d = this.page.getByRole('dialog', { name: 'Override & Accept' });
    await expect(d.getByRole('textbox', { name: 'Inquiry ID' })).toHaveValue(this.code);
    await d.getByRole('textbox', { name: 'Process note *' }).fill(note);
    const resp = this.ui.waitAction('reviewing/manual-submit');
    await d.getByRole('button', { name: 'Confirm' }).click();
    const data = await Ui.ok<{ review_code: string; inquiry_status: string }>(await resp, 'Manual Reviewing Accept');
    await expect(d).toBeHidden();
    return { reviewCode: data.review_code, inquiryStatus: data.inquiry_status };
  }
}

/** Màn Inquiry Search (/sale-management/inquiry) */
export class InquirySearchPage {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  async open() {
    await this.page.goto('/sale-management/inquiry');
    await expect(this.page.getByRole('heading', { name: 'Inquiry Management', level: 1 })).toBeVisible();
  }

  /** Tìm theo mã (Type of inquiry và Service type là bắt buộc) và trả dòng kết quả */
  async find(code: string, service: string | RegExp = /^Sea/) {
    const { ui } = this;
    await ui.main.getByRole('textbox', { name: 'Inquiry Code' }).fill(code);
    await ui.choose(ui.field('Type of inquiry *').getByRole('combobox'), 'Shipment');
    await ui.choose(ui.field('Service type *').getByRole('combobox'), service);
    await this.page.keyboard.press('Escape');
    await ui.main.getByRole('button', { name: 'Search', exact: true }).click();
    const row = ui.row(code);
    await expect(row).toBeVisible();
    return row;
  }

  /** Tick dòng Inquiry và bấm Create Quotation. Trả mã Quotation */
  async createQuotation(code: string, service: string | RegExp = /^Sea/): Promise<{ code: string; status: string; version: number }> {
    const row = await this.find(code, service);
    await row.getByRole('checkbox').check();
    const resp = this.ui.waitAction('quotation/create-by-inq');
    await this.ui.main.getByRole('button', { name: 'Create Quotation' }).click();
    const d = await Ui.ok<{ quotation_code: string; quotation_status: string; quotation_version: number }>(await resp, 'Create Quotation từ Inquiry');
    await expect(this.page).toHaveURL(new RegExp('/quotation/edit/' + d.quotation_code));
    return { code: d.quotation_code, status: d.quotation_status, version: d.quotation_version };
  }
}

/** Màn cấu hình Cargo Acceptance (/sale-management/cargo-acceptance) */
export class CargoAcceptancePage {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  async open() {
    await this.page.goto('/sale-management/cargo-acceptance');
    await expect(this.page.getByRole('heading', { name: /Cargo Acceptance/i, level: 1 })).toBeVisible();
  }

  /** Kiểm tra đã có rule Air (bắt buộc trước khi Accept Inquiry Air, nếu thiếu báo INQUIRY_NOT_READY) */
  async expectAirRuleConfigured() {
    await this.open();
    await expect(this.ui.main.getByText(/Air/i).first()).toBeVisible();
  }
}
