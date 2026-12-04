import { expect, type Locator, type Page } from '@playwright/test';
import { Ui } from './ui';

export interface ScheduleInput {
  name: string;
  origin: string;
  destination: string;
  /** Từ khóa tìm hãng tàu, ví dụ "Ocean Network" */
  carrierSearch: string;
  carrierName: string | RegExp;
  transitDays: number;
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'EOM';
  operationDay?: string;
  cargoCutoffDays: number;
  siCutoffHours: number;
  containerType: string;
  maxCbm: number;
  maxKgs: number;
}

/** Màn Create Consol Schedule (/freight/consol-schedule/create). Hiệu lực mặc định: hôm nay → +7 ngày */
export class ConsolScheduleCreatePage {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  async open() {
    await this.page.goto('/freight/consol-schedule/create');
    await expect(this.page.getByRole('heading', { name: 'Create Consol Schedule', level: 1 })).toBeVisible();
  }

  async create(d: ScheduleInput): Promise<{ code: string; count: number }> {
    const { ui, page } = this;
    const main = ui.main;
    await main.getByRole('textbox', { name: 'Schedule Name *' }).fill(d.name);
    await ui.typeAndPick(main.getByRole('combobox', { name: 'Select origin' }), d.origin);
    await ui.typeAndPick(main.getByRole('combobox', { name: 'Select destination' }), d.destination);
    await ui.choose(main.getByRole('combobox', { name: 'Enter carrier code/name' }).first(), d.carrierName, d.carrierSearch);
    await main.getByRole('spinbutton', { name: 'Standard transit time *' }).fill(String(d.transitDays));
    await ui.choose(main.getByRole('combobox', { name: 'Select frequency' }), d.frequency);
    if (d.operationDay) await ui.choose(main.getByRole('combobox', { name: 'FRIDAY or 1-31' }), d.operationDay);

    const co = main.getByRole('region', { name: 'Cut-off' });
    const cargo = co.getByRole('row', { name: /^Cargo cut-off/ });
    await cargo.getByRole('textbox').fill(String(d.cargoCutoffDays));
    await cargo.getByRole('combobox', { name: 'Location' }).click();
    await page.getByRole('option', { name: new RegExp('^' + d.origin) }).first().click();
    await co.getByRole('row', { name: /^SI \/ document cut-off/ }).getByRole('textbox').fill(String(d.siCutoffHours));

    const cap = main.getByRole('region', { name: 'Planned Consol capacity' });
    await ui.choose(cap.getByRole('combobox', { name: 'Select container type' }), d.containerType);
    await cap.getByRole('textbox', { name: 'Enter max volume' }).fill(String(d.maxCbm));
    await cap.getByRole('textbox', { name: 'Enter max payload' }).fill(String(d.maxKgs));

    const resp = ui.waitAction('consol/schedule/create');
    await main.getByRole('button', { name: 'Create Schedule' }).click();
    const r = await Ui.ok<{ schedule_code: string; schedule_count: number; schedule_status: string }>(await resp, 'Tạo Consol Schedule');
    expect(r.schedule_status, 'Schedule mới phải ở trạng thái Active (A)').toBe('A');
    return { code: r.schedule_code, count: r.schedule_count };
  }
}

/**
 * Màn Create LCL Consol Batch (/freight/consol-batch/create).
 * Hành vi đã thấy trên TEST 04/12: bấm Attach Order khi Batch chưa lưu thì hệ thống tự tạo Batch
 * (consol/batch/create, trạng thái OPEN, 0 order) rồi mới mở hộp thoại "Search Orders".
 * Hộp thoại chỉ lọc Order cùng tuyến và service với Batch, mặc định ETD = ETD của schedule.
 */
export class ConsolBatchCreatePage {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  async open() {
    await this.page.goto('/freight/consol-batch/create');
    await expect(this.page.getByRole('heading', { name: 'Create LCL Consol Batch', level: 1 })).toBeVisible();
  }

  /** Chọn Direction và Schedule (dòng instance có Planned ETD chứa `etdText`, ví dụ "11-Dec-2026") */
  async fillHeader(direction: 'Export' | 'Import', scheduleCode: string, etdText: string) {
    const { ui, page } = this;
    await ui.choose(ui.main.getByRole('combobox', { name: 'Select direction' }), direction);
    await ui.field('Linked Schedule').getByRole('button').click();
    const d = page.getByRole('dialog', { name: 'Select Schedule' });
    await d.getByRole('textbox', { name: 'Search' }).fill(scheduleCode);
    await d.getByRole('row').filter({ hasText: scheduleCode }).filter({ hasText: etdText }).getByRole('checkbox').check();
    await d.getByRole('button', { name: 'Select' }).click();
    await expect(d).toBeHidden();
    await expect(ui.main.getByRole('textbox', { name: /consol-schedule/ })).toHaveValue(new RegExp(scheduleCode));
  }

  /**
   * Attach các Order (theo mã) vào Batch rồi Save. Trả Batch No do hệ thống sinh.
   * - Max Volume/Max Payload tự điền từ Schedule nhưng form vẫn báo "This field is required" nếu không gõ lại.
   * - Hộp "Search Orders" lọc sẵn ETD = ETD schedule; Order chưa có ETD sẽ không hiện nên phải Clear date.
   */
  async attachOrders(orderNos: string[], capacity: { maxCbm: number; maxKgs: number }): Promise<{ batchNo: string; totalOrders: number }> {
    const { ui, page } = this;
    await ui.main.getByRole('spinbutton', { name: 'Max Volume (CBM) *' }).fill(String(capacity.maxCbm));
    await ui.main.getByRole('spinbutton', { name: 'Max Payload (KGS) *' }).fill(String(capacity.maxKgs));
    const created = ui.waitAction('consol/batch/create');
    const d = page.getByRole('dialog', { name: 'Search Orders' });
    // Lần bấm đầu sau khi chọn Schedule có lúc không làm gì (chỉ kiểm form): bấm lại tới khi hộp thoại mở
    await expect(async () => {
      if (!(await d.isVisible())) await ui.main.getByRole('button', { name: 'Attach Order' }).click();
      await expect(d).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    const batch = await Ui.ok<{ consol_batch_no: string; batch_status: string }>(await created, 'Tạo Consol Batch');
    expect(batch.batch_status).toBe('OPEN');
    // Tìm lại trong hộp thoại thì các dòng đã tick bị bỏ chọn: attach từng Order một (mở lại hộp thoại cho Order sau)
    for (let i = 0; i < orderNos.length; i++) {
      const no = orderNos[i];
      if (i > 0) {
        await ui.main.getByRole('button', { name: 'Attach Order' }).click();
        await expect(d).toBeVisible();
      }
      if (await d.getByRole('button', { name: 'Clear date' }).count()) await d.getByRole('button', { name: 'Clear date' }).click();
      await d.getByRole('textbox', { name: 'Order No' }).fill(no);
      await d.getByRole('button', { name: 'Search', exact: true }).click();
      const row = d.getByRole('row').filter({ hasText: no });
      await expect(row, `Order ${no} phải hiện trong Search Orders (READY, cùng tuyến)`).toContainText('READY');
      await row.getByRole('checkbox').check();
      const attached = ui.waitAction('consol/batch/order/attach');
      await d.getByRole('button', { name: 'Add Orders' }).click();
      await Ui.ok(await attached, `Attach Order ${no} vào Batch`);
      await expect(d).toBeHidden();
      await expect(ui.main.getByRole('row').filter({ hasText: no })).toBeVisible();
    }
    const updated = ui.waitAction('consol/batch/update');
    await ui.main.getByRole('button', { name: 'Save', exact: true }).click();
    await Ui.ok(await updated, 'Lưu Consol Batch');
    await expect(page).toHaveURL(new RegExp('/consol-batch/' + batch.consol_batch_no));
    const total = await ui.main.getByText('Total Orders', { exact: true }).locator('xpath=following-sibling::*[1]').innerText().catch(() => '');
    return { batchNo: batch.consol_batch_no, totalOrders: Number(total) || 0 };
  }
}

/** Màn Convert batch to consol (/freight/consol-batch/convert-to-consol) */
export class ConvertBatchPage {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  async convert(batchNo: string, opts = { bc: true, shipment: true, job: true }) {
    const { ui, page } = this;
    await page.goto('/freight/consol-batch/convert-to-consol');
    await expect(page.getByRole('heading', { name: 'Convert batch to consol', level: 1 })).toBeVisible();
    await ui.choose(ui.main.getByRole('combobox', { name: 'Enter Batch No' }), new RegExp('^' + batchNo), batchNo);
    await expect(ui.main.getByText('1. BATCH INFORMATION')).toBeVisible();
    if (opts.bc) await ui.main.getByRole('checkbox', { name: 'Create Booking Confirmation' }).check();
    if (opts.shipment) await ui.main.getByRole('checkbox', { name: 'Create Shipment' }).check();
    if (opts.job) await ui.main.getByRole('checkbox', { name: 'Create Job' }).check();
    await ui.main.getByRole('button', { name: 'Confirm & Convert' }).click();
    const resp = ui.waitAction('consol/batch/order/convert');
    await ui.confirm('Convert Batch to Consol', 'Confirm & Convert');
    return Ui.ok<{ consol_code: string; attached_job_codes: string[]; booking_confirm_nos: string[]; shipment_codes: string[]; unattached_job_codes: string[] }>(await resp, 'Convert Batch to Consol');
  }
}

/** Màn View/Edit Consol (/freight/consol/:code) */
export class ConsolPage {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  async open(code: string) {
    await this.page.goto('/freight/consol/' + code);
    await expect(this.page.getByRole('heading', { name: 'View Consol', level: 1 })).toBeVisible();
  }

  /**
   * Các Freight Job của Consol, đọc từ phản hồi `consol/job/list` khi tải trang (lưới trong tab đọc bằng locator
   * không ổn định ở context test). Trả cả số kiện/KG/CBM của từng Job để đối chiếu cargo.
   */
  async jobs(code: string): Promise<{ job_code: string; customer_id?: string; packages?: number; gross_weight?: number; volume?: number }[]> {
    let items: Record<string, unknown>[] = [];
    await expect(async () => {
      const resp = this.page.waitForResponse((r) => r.url().endsWith('/consol/job/list'), { timeout: 20_000 });
      await this.page.goto('/freight/consol/' + code);
      items = (await (await resp).json())?.response_data?.items ?? [];
      expect(items.length, 'Consol chưa có Job').toBeGreaterThan(0);
    }).toPass({ timeout: 60_000 });
    return items as { job_code: string }[];
  }

  /** Mở Consol ở chế độ Edit, tab Commercial (AP) */
  async openApEdit(code: string) {
    await this.page.goto('/freight/consol/edit/' + code);
    await this.ui.main.getByRole('tab', { name: 'Commercial (AP)' }).click();
    return this.ui.main.getByRole('tabpanel', { name: 'Commercial (AP)' });
  }

  /** Gõ đè một ô số đã định dạng (fill nối chuỗi vào giá trị cũ, thấy 04/12) */
  private async setNumber(box: Locator, v: number) {
    await box.click();
    await this.page.keyboard.press('Control+A');
    await this.page.keyboard.press('Backspace');
    await this.page.keyboard.type(String(v), { delay: 40 });
    await this.page.keyboard.press('Tab');
  }

  /**
   * Add Charge trong tab Commercial (AP) của Consol (đang mở bằng openApEdit).
   * - Ô Charge Code hiện và tìm theo TÊN phí (Seafreight…), không tìm được theo mã.
   * - Exchange Rate tự điền theo tiền tệ nhưng form vẫn báo bắt buộc nếu không gõ lại.
   * - Amount gửi lên là giá trị tính ở lần render trước (BUG-SMOKE-12): chờ ô Amount hiện đúng số rồi mới Save,
   *   sau đó kiểm Amount trong phản hồi máy chủ.
   */
  async addApCharge(c: { vendorSearch: string; vendorName: RegExp; chargeName: string; chargeCode: string; qty: number; unitPrice: number; currency: string }) {
    const { ui, page } = this;
    await ui.main.getByRole('tabpanel', { name: 'Commercial (AP)' }).getByRole('button', { name: 'Add Charge' }).click();
    const d = page.getByRole('dialog', { name: 'Create Charge' });
    await expect(d).toBeVisible();
    const field = (label: string) => ui.field(label, d);
    // Ô ngày có thể đã nhớ ngày của lần nhập trước (có nút Clear date)
    if ((await field('Incurred Date *').getByRole('button', { name: 'Clear date' }).count()) === 0) {
      await ui.pickDate(field('Incurred Date *').getByRole('button').first(), new Date());
    }
    await ui.choose(d.getByRole('combobox', { name: 'Vendor *' }), c.vendorName, c.vendorSearch);
    await ui.choose(field('Charge Code *').getByRole('combobox'), c.chargeName, c.chargeName);
    await expect(field('Charge Name').getByRole('textbox')).toHaveValue(c.chargeName);
    await this.setNumber(field('Quantity *').getByRole('textbox'), c.qty);
    await this.setNumber(field('Unit Price *').getByRole('textbox'), c.unitPrice);
    // Hộp thoại nhớ tiền tệ của lần nhập trước; bấm lại đúng tiền tệ đang chọn sẽ bỏ chọn nó, nên chỉ chọn khi khác
    const currency = field('Currency *').getByRole('combobox');
    const currencyValue = async () => `${(await currency.textContent()) ?? ''} ${await currency.inputValue().catch(() => '')}`;
    if (!(await currencyValue()).includes(c.currency)) await ui.choose(currency, new RegExp('^' + c.currency));
    await expect.poll(currencyValue, { message: 'Tiền tệ đã chọn' }).toContain(c.currency);
    const rate = field('Exchange Rate *').getByRole('textbox');
    await expect(rate).not.toHaveValue('');
    await this.setNumber(rate, Number((await rate.inputValue()).replace(/[^\d.]/g, '')));
    const amount = c.qty * c.unitPrice;
    await expect(field('Amount').getByRole('textbox')).toHaveValue(new RegExp('^' + amount.toLocaleString('en-US').replace(/[.,]/g, '[.,]') + '([.,]0+)?$'));
    const resp = ui.waitAction('consol/charge/create');
    await d.getByRole('button', { name: 'Save' }).click();
    const r = await Ui.ok<{ charge_id: number; charge_code: string }>(await resp, `Thêm chi phí Consol ${c.chargeCode}`);
    expect(r.charge_code).toBe(c.chargeCode);
    await expect(d).toBeHidden();
    return r;
  }

  /** Đọc các dòng chi phí Consol qua phản hồi `consol/charge/list` (tải lại tab) */
  async apCharges(code: string) {
    const resp = this.page.waitForResponse((r) => r.url().includes('/consol/charge/list'), { timeout: 30_000 });
    await this.openApEdit(code);
    const body = await (await resp).json();
    return (body?.response_data?.items ?? body?.response_data ?? []) as { charge_id: number; charge_code: string; currency_code: string; quantity: number; unit_price: number; amount: number; exchange_rate: number; equivalent_amount: number; status: string }[];
  }

  /**
   * Chọn mọi dòng chi phí → Allocate → chọn Allocation Method → Recalculate → Save.
   * Trả kết quả preview (mỗi charge: số tiền phân bổ cho từng Job).
   */
  async allocateAllFrom(code: string, expectedCharges: number, method: 'By CBM' | 'By KG' | 'Equally by HBL', note: string) {
    // Mở lại tab AP và chờ lưới tải đủ số dòng chi phí rồi mới tick (tick sớm thì màn Allocate nhận charge_list rỗng)
    const list = this.page.waitForResponse((r) => r.url().includes('/consol/charge/list'), { timeout: 30_000 });
    await this.openApEdit(code);
    await list;
    const panel = this.page.getByRole('tabpanel', { name: 'Commercial (AP)' });
    const rows = panel.getByRole('row').filter({ has: this.page.getByRole('checkbox') }).filter({ hasText: code });
    await expect(rows).toHaveCount(expectedCharges);
    for (const r of await rows.all()) await r.getByRole('checkbox').check();
    return this.allocateSelected(method, note);
  }

  /** Bấm Allocate với các dòng đang tick → chọn phương pháp → Recalculate → Save */
  async allocateSelected(method: 'By CBM' | 'By KG' | 'Equally by HBL', note: string) {
    const { ui, page } = this;
    const panel = page.getByRole('tabpanel', { name: 'Commercial (AP)' });
    await panel.getByRole('button', { name: 'Allocate', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Allocate Consol Charge', level: 1 })).toBeVisible();
    // Ô Allocation Method là combobox có lọc: khi mở bằng cách bấm vào ô, danh sách chỉ hiện mục khớp chữ đang có
    // ("By KG"). Xóa chữ trong ô rồi mở bằng nút mũi tên để thấy đủ 5 phương pháp.
    const methodBox = ui.field('Allocation Method');
    await expect(async () => {
      await methodBox.getByRole('combobox').click();
      await page.keyboard.press('Control+A');
      await page.keyboard.press('Backspace');
      if (!(await page.getByRole('option', { name: method, exact: true }).isVisible())) await methodBox.getByRole('button').first().click();
      await page.getByRole('option', { name: method, exact: true }).click({ timeout: 5_000 });
      await expect(methodBox.getByRole('combobox')).toHaveValue(method, { timeout: 3_000 });
    }).toPass({ timeout: 40_000 });
    const preview = page.waitForResponse((r) => r.url().includes('/consol/charge/preview-allocation'), { timeout: 30_000 });
    await ui.main.getByRole('button', { name: 'Recalculate' }).click();
    const sentMethod = JSON.parse((await preview).request().postData() ?? '{}').allocation_method;
    expect.soft(sentMethod, 'Phương pháp phân bổ gửi lên máy chủ').toBe(method.replace(/^By /, '').toUpperCase());
    const pv = await Ui.ok<{ charge_list: { consol_charge: { charge_code: string; total_amt: number }; job_charges: { job_code: string; volume: number; percentage: number; amount: number }[] }[] }>(await preview, 'Recalculate phân bổ');
    await ui.main.getByRole('textbox', { name: 'Allocate Note...' }).fill(note);
    const saved = ui.waitAction('consol/charge/allocated-jobs');
    await ui.main.getByRole('button', { name: 'Save', exact: true }).click();
    await Ui.ok(await saved, 'Lưu phân bổ chi phí Consol');
    return pv.charge_list;
  }

  /**
   * Edit → tab Parties của Consol (Master Document Parties) theo MBL, rồi Save trong tab (consol/general/update).
   * Master notify dùng nút "Same as consignee".
   */
  async fillParties(code: string, p: { shipper: { search: string; match: RegExp }; consignee: { search: string; match: RegExp }; carrier: { search: string; match: RegExp }; shippingLine: { search: string; match: RegExp } }) {
    const { ui, page } = this;
    await page.goto('/freight/consol/edit/' + code);
    await ui.main.getByRole('tab', { name: 'Parties' }).click();
    const tp = ui.main.getByRole('tabpanel', { name: 'Parties' });
    await ui.choose(tp.getByRole('combobox', { name: 'Master Shipper *' }), p.shipper.match, p.shipper.search);
    await ui.choose(tp.getByRole('combobox', { name: 'Master Consignee *' }), p.consignee.match, p.consignee.search);
    await tp.getByRole('button', { name: 'Same as consignee' }).click();
    await ui.choose(tp.getByRole('combobox', { name: 'Carrier / Co-loader / Consolidator' }), p.carrier.match, p.carrier.search);
    await ui.choose(tp.getByRole('combobox', { name: 'Enter carrier code/name' }), p.shippingLine.match, p.shippingLine.search);
    const resp = ui.waitAction('consol/general/update');
    await tp.getByRole('button', { name: 'Save' }).click();
    return Ui.ok(await resp, 'Lưu Parties của Consol');
  }
}
