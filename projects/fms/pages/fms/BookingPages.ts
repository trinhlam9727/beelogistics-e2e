import { expect, type Page } from '@playwright/test';
import { Ui } from './ui';

/**
 * Order (/booking/order-management) và Booking Confirmation (/booking/booking-confirmation).
 * Lưới Order chọn dòng bằng radio; lưới BC chọn bằng checkbox.
 */
export class OrderPages {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  /**
   * Từ Quotation ACCEPTED (đang mở ở màn Edit Quotation) bấm Create Order, điền phần còn thiếu, Submit to Create.
   * Contact Person không mang từ Quotation sang nên phải chọn lại; CRD chọn ngày `crd`.
   */
  async createFromQuotation(crd: Date, route?: { etd: Date; eta: Date; carrierSearch?: string; carrierName?: RegExp }): Promise<{ code: string; status: string; quotation: string }> {
    const { ui, page } = this;
    await ui.main.getByRole('button', { name: 'Create Order', exact: true }).click();
    await expect(page).toHaveURL(/\/booking\/order-management\/create/);
    await expect(page.getByRole('heading', { name: 'Create Order', level: 1 })).toBeVisible();
    await ui.lookup(ui.field('Contact Person *').getByRole('button'), '');
    await ui.pickDate(ui.field('CRD (Cargo Ready Date) *').getByRole('button'), crd);
    if (route) {
      // Từ 04/12 (chiều) Submit Order bắt buộc ETD của dòng tuyến (ORDER_ROUTE_DATE_REQUIRED).
      // Cột lưới Routes: 0 Service, 1 Shipping Type, 2 Origin, 3 Destination, 4 POR, 5 POL, 6 POD, 7 Delivery, 8 Carrier, 9 ETD, 10 ETA
      const cells = ui.main.getByRole('table').filter({ hasText: 'Shipping Type' }).first().getByRole('row').nth(1).getByRole('cell');
      if (route.carrierSearch && route.carrierName) await ui.choose(cells.nth(8).getByRole('combobox'), route.carrierName, route.carrierSearch);
      await ui.pickDate(cells.nth(9).getByRole('button').first(), route.etd);
      await ui.pickDate(cells.nth(10).getByRole('button').first(), route.eta);
    }
    const resp = ui.waitAction('order/save');
    await ui.main.getByRole('button', { name: 'Submit to Create' }).click();
    const r = await Ui.ok<{ order_info: { order_code: string; order_status: string; quotation_code: string } }>(await resp, 'Submit Order');
    return { code: r.order_info.order_code, status: r.order_info.order_status, quotation: r.order_info.quotation_code };
  }

  async openSearch() {
    await this.page.goto('/booking/order-management');
    await expect(this.page.getByRole('heading', { name: 'Order Management', level: 1 })).toBeVisible();
  }

  /** Tìm Order theo mã, chọn dòng, trả dòng */
  async select(orderNo: string) {
    const { ui } = this;
    await ui.main.getByRole('textbox', { name: 'Order ID' }).fill(orderNo);
    await ui.main.getByRole('button', { name: 'Search', exact: true }).click();
    const row = ui.row(orderNo);
    await row.getByRole('radio').check();
    return row;
  }

  /** Ops nhận Order: chọn dòng, Receive, OK. Trả trạng thái mới */
  async receive(orderNo: string): Promise<{ status: string }> {
    await this.openSearch();
    await this.select(orderNo);
    await this.ui.main.getByRole('button', { name: 'Receive', exact: true }).click();
    const resp = this.ui.waitAction('order/receive');
    await this.ui.confirm('Receive', 'OK');
    const r = await Ui.ok<{ order_info: { order_status: string } }>(await resp, 'Receive Order');
    return { status: r.order_info.order_status };
  }

  /** Đọc lại dòng Order trên lưới (để kiểm Received by, Booking Confirm, Shipment, Freight Job) */
  async rowText(orderNo: string) {
    await this.openSearch();
    await this.ui.main.getByRole('textbox', { name: 'Order ID' }).fill(orderNo);
    await this.ui.main.getByRole('button', { name: 'Search', exact: true }).click();
    return (await this.ui.row(orderNo).innerText()).replace(/\s+/g, ' ');
  }
}

export class BookingConfirmPages {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  async openSearch() {
    await this.page.goto('/booking/booking-confirmation');
    await expect(this.page.getByRole('heading', { name: 'Booking Confirmation Management', level: 1 })).toBeVisible();
  }

  private search() {
    // Có hai nút tên Search (kính lúp của ô Sale Owner và nút Search của form); nút form là nút cuối
    return this.ui.main.getByRole('button', { name: 'Search', exact: true }).last();
  }

  /** Tìm BC theo Order Code. Trả danh sách BC No tìm thấy */
  async findByOrder(orderNo: string): Promise<string[]> {
    await this.openSearch();
    await this.ui.main.getByRole('textbox', { name: 'Order Code' }).fill(orderNo);
    const resp = this.page.waitForResponse((r) => /booking-confirmation\/.*search/i.test(r.url()));
    await this.search().click();
    await resp.catch(() => undefined);
    const rows = this.ui.main.getByRole('row').filter({ hasText: orderNo });
    await expect(this.ui.main.getByRole('row').nth(1)).toBeVisible();
    const out: string[] = [];
    for (const t of await rows.allInnerTexts()) {
      const m = t.match(/BC_\d{4}_\d{4}/);
      if (m) out.push(m[0]);
    }
    return out;
  }

  /**
   * Tạo BC từ Order READY (nút Create Booking Confirm trên lưới Order), điền Carrier (và ETD/ETA nếu trống), Save.
   * Quy tắc chốt (Trinh 04/12): Receive không tự sinh BC, Ops phải bấm Create.
   */
  async createFromOrder(orderNo: string, d: { etd: Date; eta: Date; carrierSearch: string; carrierName: RegExp }) {
    const { ui, page } = this;
    const orders = new OrderPages(page);
    await orders.openSearch();
    await orders.select(orderNo);
    await ui.main.getByRole('button', { name: 'Create Booking Confirm' }).click();
    await expect(page.getByRole('heading', { name: 'Create Booking Confirmation', level: 1 })).toBeVisible();
    await ui.choose(ui.main.getByRole('combobox', { name: 'Enter carrier code/name' }).first(), d.carrierName, d.carrierSearch);
    const resp = ui.waitAction('booking-confirmation/general/create');
    await ui.main.getByRole('button', { name: 'Save', exact: true }).click();
    const r = await Ui.ok<{ general: { order_code: string; order_status: string; etd: string | null; eta: string | null } }>(await resp, 'Tạo Booking Confirmation');
    await expect(page).toHaveURL(/\/booking-confirmation\/edit\//);
    // Màn Edit mở ngay sau Create chưa có nút Update (thấy 04/12): tải lại trang Edit
    await page.goto(page.url());
    await expect(ui.main.getByRole('button', { name: 'Update', exact: true })).toBeVisible();
    // ETD/ETA chọn ở màn Create không được lưu (thấy 04/12), nên nhập ở màn Edit rồi Update.
    // Thiếu ETD/ETA thì Convert to Shipment lỗi 500 (BUG-SMOKE-04).
    // Từ 04/12 chiều Order có ETD/ETA tuyến và BC nhận sẵn (có nút Clear date): khi đó không cần nhập lại.
    let changed = false;
    for (const [label, date] of [['ETD', d.etd], ['ETA', d.eta]] as const) {
      const box = ui.field(label);
      if ((await box.getByRole('button', { name: 'Clear date' }).count()) === 0) {
        await ui.pickDate(box.getByRole('button').first(), date);
        changed = true;
      }
    }
    if (changed) {
      const upd = ui.waitAction('booking-confirmation/general/update');
      await ui.main.getByRole('button', { name: 'Update', exact: true }).click();
      const u = await Ui.ok<{ general: { etd: string; eta: string } }>(await upd, 'Cập nhật ETD/ETA Booking Confirmation');
      expect(u.general.etd, 'ETD đã lưu').toBeTruthy();
    }
    return { bcNo: r.general.order_code, status: r.general.order_status, etd: r.general.etd, eta: r.general.eta, datesFromOrder: !changed };
  }

  /** Chọn BC trên lưới */
  async select(bcNo: string) {
    await this.openSearch();
    await this.ui.main.getByRole('textbox', { name: 'BC No' }).fill(bcNo);
    await this.search().click();
    const row = this.ui.row(bcNo);
    await row.getByRole('checkbox').check();
    return row;
  }

  /** Change Status → Confirm BC */
  async confirm(bcNo: string) {
    await this.select(bcNo);
    await this.ui.main.getByRole('button', { name: 'Change Status' }).click();
    await this.page.getByRole('button', { name: 'Confirm BC' }).click();
    const resp = this.ui.waitAction('booking-confirmation/confirm');
    await this.ui.confirm('Confirm Booking Confirmation', 'Confirm');
    return Ui.ok<{ bc_status: string; order_status: string; order_no: string }>(await resp, 'Confirm BC');
  }

  /** Convert to Shipment từ lưới BC. Trả mã Shipment */
  async convertToShipment(bcNo: string) {
    await this.select(bcNo);
    await this.ui.main.getByRole('button', { name: 'Convert to Shipment' }).click();
    const resp = this.ui.waitAction('shipment/general/create');
    await this.ui.confirm('Convert to Shipment', 'OK');
    const r = await Ui.ok<{ general: { shipment_code: string; shipment_status: string } }>(await resp, 'Convert to Shipment');
    await expect(this.page).toHaveURL(new RegExp('/shipments/edit/' + r.general.shipment_code));
    return { shipmentNo: r.general.shipment_code, status: r.general.shipment_status };
  }
}
