import { expect, type Page } from '@playwright/test';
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
    await ui.main.getByRole('button', { name: 'Attach Order' }).click();
    const batch = await Ui.ok<{ consol_batch_no: string; batch_status: string }>(await created, 'Tạo Consol Batch');
    expect(batch.batch_status).toBe('OPEN');
    const d = page.getByRole('dialog', { name: 'Search Orders' });
    await d.getByRole('button', { name: 'Clear date' }).click();
    for (const no of orderNos) {
      await d.getByRole('textbox', { name: 'Order No' }).fill(no);
      await d.getByRole('button', { name: 'Search', exact: true }).click();
      const row = d.getByRole('row').filter({ hasText: no });
      await expect(row, `Order ${no} phải hiện trong Search Orders (READY, cùng tuyến)`).toContainText('READY');
      await row.getByRole('checkbox').check();
    }
    const attached = ui.waitAction('consol/batch/order/attach');
    await d.getByRole('button', { name: 'Add Orders' }).click();
    await Ui.ok(await attached, 'Attach Order vào Batch');
    await expect(d).toBeHidden();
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

  /** Mã các Freight Job trong tab Freight Job/House Shipments */
  async jobs(): Promise<string[]> {
    const main = this.ui.main;
    await main.getByRole('tab', { name: 'Freight Job/House Shipments' }).click();
    const panel = main.getByRole('tabpanel', { name: 'Freight Job/House Shipments' });
    await expect(panel.getByRole('row').nth(1)).toBeAttached();
    const text = (await panel.getByRole('table').first().textContent()) ?? '';
    return [...new Set(text.match(/\b(SEA|AIR|JOB)-\d{4}-\d{4}\b/g) ?? [])];
  }

  /**
   * Edit → Commercial (AP) → Add Charge: nhập một dòng chi phí Consol (vendor, charge code, số lượng, đơn giá, tiền tệ) rồi Save.
   * Trên TEST 04/12 ô Charge Code của hộp "Create Charge" luôn "No results found" (BUG-SMOKE-10) nên bước này dừng ở đây.
   */
  async addApCharge(c: { vendorSearch: string; chargeCode: string; qty: number; unitPrice: number; currency: string; vat?: number }) {
    const { ui, page } = this;
    const main = ui.main;
    if (await main.getByRole('button', { name: 'Edit', exact: true }).isVisible()) await main.getByRole('button', { name: 'Edit', exact: true }).click();
    await main.getByRole('tab', { name: 'Commercial (AP)' }).click();
    await main.getByRole('tabpanel', { name: 'Commercial (AP)' }).getByRole('button', { name: 'Add Charge' }).click();
    const d = page.getByRole('dialog', { name: 'Create Charge' });
    const field = (label: string) => ui.field(label, d);
    await ui.pickDate(field('Incurred Date *').getByRole('button'), new Date());
    await ui.choose(d.getByRole('combobox', { name: 'Vendor *' }), /./, c.vendorSearch);
    await ui.typeAndPick(field('Charge Code *').getByRole('combobox'), c.chargeCode);
    await field('Quantity *').getByRole('textbox').fill(String(c.qty));
    await field('Unit Price *').getByRole('textbox').fill(String(c.unitPrice));
    if (c.vat) await field('VAT (%)').getByRole('textbox').fill(String(c.vat));
    await ui.choose(field('Currency *').getByRole('combobox'), new RegExp('^' + c.currency));
    const resp = page.waitForResponse((r) => r.request().method() === 'POST' && /consol\/charge\/(create|upsert|save)/.test(r.url()), { timeout: 60_000 });
    await d.getByRole('button', { name: 'Save' }).click();
    return Ui.ok(await resp, `Thêm chi phí Consol ${c.chargeCode}`);
  }

  /** Chọn tất cả dòng chi phí Consol và bấm Allocate (phân bổ xuống Job). Chưa chạy được trên TEST (xem addApCharge) */
  async allocateAll() {
    const panel = this.ui.main.getByRole('tabpanel', { name: 'Commercial (AP)' });
    await panel.getByRole('checkbox').first().check();
    const resp = this.page.waitForResponse((r) => r.request().method() === 'POST' && /consol\/charge\/.*alloc/i.test(r.url()), { timeout: 60_000 });
    await panel.getByRole('button', { name: 'Allocate', exact: true }).click();
    const dlg = this.page.getByRole('alertdialog').or(this.page.getByRole('dialog')).last();
    if (await dlg.isVisible()) await dlg.getByRole('button', { name: /Confirm|OK|Allocate/ }).last().click();
    return Ui.ok(await resp, 'Allocate chi phí Consol');
  }
}
