import { expect, type Locator, type Page } from '@playwright/test';
import { Ui } from './ui';

/** Màn Edit Shipment (/shipment-management/shipments/edit/:code), tab Service Jobs */
export class ShipmentPage {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  async open(code: string) {
    await this.page.goto('/shipment-management/shipments/edit/' + code);
    await expect(this.page.getByRole('heading', { name: new RegExp('Shipment - ' + code), level: 1 })).toBeVisible();
  }

  /**
   * Các Job của Shipment, đọc từ phản hồi `shipment/job/list` khi tải trang (lưới Service Jobs ở cuối trang
   * không ổn định để đọc bằng locator trong context test). Job sinh sau Convert nên thử lại tới 60 giây.
   */
  async jobs(): Promise<{ code: string; text: string }[]> {
    let jobs: { job_code: string; job_type?: string; service_type?: string; shipping_type?: string; job_status?: string }[] = [];
    await expect(async () => {
      const resp = this.page.waitForResponse((r) => new URL(r.url()).pathname.endsWith('/shipment/job/list'), { timeout: 20_000 });
      await this.page.reload();
      const body = await (await resp).json();
      jobs = body?.response_data?.jobs ?? [];
      expect(jobs.length, 'Shipment chưa có Job').toBeGreaterThan(0);
    }).toPass({ timeout: 60_000 });
    return jobs.map((j) => ({ code: j.job_code, text: [j.job_code, j.job_type, j.service_type, j.shipping_type, j.job_status].filter(Boolean).join(' ') }));
  }
}

/** Trường Job dùng để so binding (tên theo API freight-job/detail) */
export interface JobBinding {
  job_code: string; job_status: string; shipment_no?: string; booking_confirmation_no?: string; quotation_no?: string;
  direction?: string; service_type?: string; shipping_type?: string; pol?: string; pod?: string; etd?: string | null; eta?: string | null;
  customer_id?: string;
  cargo: { commodity_name?: string; package_quantity?: number; gross_weight?: number; volume?: number | null }[];
}

/** Một bên (partner) chọn qua ô gợi ý: từ khóa gõ và tên/mã cần khớp trong danh sách */
export interface PartyPick { search: string; match: RegExp }

export interface ArRow {
  charge: string;
  quantity: string;
  unit: string;
  currency: string;
  unitPrice: string;
  taxRate: string;
  taxAmount: string;
  total: string;
  status: string;
  text: string;
}

/** Màn View/Edit Freight Job (/freight/freight-job/:id) */
export class FreightJobPage {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  /** Mở Job từ bảng Freight Job Management (dạng thẻ) theo mã */
  async open(jobNo: string) {
    await this.page.goto('/freight/freight-job');
    await this.ui.main.getByRole('textbox', { name: 'Search...' }).fill(jobNo);
    await this.ui.main.getByRole('button', { name: 'Search', exact: true }).click();
    await this.ui.main.getByText(jobNo, { exact: true }).first().click();
    await expect(this.page.getByRole('heading', { name: /Freight Job/, level: 1 })).toBeVisible();
  }

  private grid(panel: Locator) {
    return panel.getByRole('table').first();
  }

  /**
   * Đọc các dòng tab AR Commercial → All charges theo tên cột. Lưới tải dần: chờ tới khi có ít nhất
   * `minRows` dòng có mã charge. Dòng chưa cuộn tới có innerText rỗng nên đọc textContent từng ô.
   */
  async arRows(minRows = 1): Promise<ArRow[]> {
    const main = this.ui.main;
    await main.getByRole('tab', { name: 'AR Commercial' }).click();
    await this.page.getByRole('tab', { name: /^All charges/ }).click();
    const g = this.grid(this.page.getByRole('tabpanel', { name: /^All charges/ }));
    const heads = (await g.getByRole('row').first().getByRole('columnheader').allInnerTexts()).map((h) => h.trim());
    const col = (name: string) => heads.findIndex((h) => h === name);
    const idx = { charge: col('Charge code'), quantity: col('Quantity'), unit: col('Unit'), currency: col('Currency'), unitPrice: col('Unit price'), taxRate: col('Tax rate'), taxAmount: col('Tax amount'), total: col('Total (incl. tax)'), status: col('Status') };
    const read = async () => {
      const cells = await g.getByRole('row').evaluateAll((els) => els.map((e) => Array.from(e.querySelectorAll('td')).map((td) => td.textContent?.trim() ?? '')));
      return cells.filter((c) => c.length > 0 && c[idx.charge]).map((c) => ({
        charge: c[idx.charge], quantity: c[idx.quantity], unit: c[idx.unit], currency: c[idx.currency], unitPrice: c[idx.unitPrice],
        taxRate: c[idx.taxRate], taxAmount: c[idx.taxAmount], total: c[idx.total], status: c[idx.status], text: c.join(' | '),
      }));
    };
    let rows: ArRow[] = [];
    await expect(async () => {
      rows = await read();
      expect(rows.length, 'Số dòng AR đã tải').toBeGreaterThanOrEqual(minRows);
    }).toPass({ timeout: 30_000 }).catch(() => undefined);
    return rows;
  }

  /** Đọc các dòng AP (tab AP Commercial → All Charges) dạng text */
  async apRows(): Promise<string[]> {
    const main = this.ui.main;
    await this.page.getByRole('tab', { name: 'AP Commercial' }).click();
    // Tên tab có kèm số dòng từ 04/12 chiều ("All Charges 10"); AR dùng "All charges" chữ c thường
    await this.page.getByRole('tab', { name: /^All Charges/ }).click();
    // Tab nội dung có lúc nằm ngoài thẻ main (context mới): tìm trên cả trang
    const g = this.grid(this.page.getByRole('tabpanel', { name: /^All Charges/ }));
    const data = g.getByRole('row');
    await expect(data.filter({ hasText: /SHP_|CSL_/ }).first()).toBeAttached({ timeout: 30_000 });
    // innerText của lưới AP rỗng khi dòng chưa cuộn tới: đọc textContent từng ô
    const rows = await data.evaluateAll((els) => els.map((e) => Array.from(e.querySelectorAll('td')).map((td) => td.textContent?.trim() ?? '').join(' | ')));
    return rows.filter((t) => /[A-Z]{2,}/.test(t));
  }

  /**
   * Dữ liệu Job đọc từ API khi tải trang (freight-job/detail, freight-job/cargo/detail), dùng để kiểm binding
   * Shipment/Booking/Order → Job.
   */
  async binding(): Promise<JobBinding> {
    const detail = this.page.waitForResponse((r) => r.url().endsWith('/freight-job/detail'), { timeout: 30_000 });
    const cargo = this.page.waitForResponse((r) => r.url().endsWith('/freight-job/cargo/detail'), { timeout: 30_000 });
    await this.page.reload();
    const d = (await (await detail).json())?.response_data ?? {};
    const c = (await (await cargo).json())?.response_data ?? {};
    return { ...(d.general ?? {}), job_code: d.job_code, job_status: d.job_status, cargo: [...(c.cargo_details ?? []), ...(c.packages ?? [])] };
  }

  /**
   * Edit → tab Parties: điền các bên theo HBL của sample rồi Save (Save gọi freight-job/update và parties/upsert).
   * - Shipper/Notify/Bill-to dùng nút "Same as Customer" / "Same as Consignee" / "Use Customer" nếu `same` được đặt.
   * - ETD/ETA của Job chưa có khi Job sinh từ Convert Batch (không kế thừa từ Consol/Schedule) mà Save bắt buộc:
   *   truyền `etd`/`eta` để điền nếu trống.
   * Trả danh sách party đã lưu (party_role, partner_id) từ phản hồi máy chủ.
   */
  async fillParties(p: {
    consignee: PartyPick; hblAgent: PartyPick; handlingAgent?: PartyPick; billingAgent?: PartyPick; creditor?: PartyPick;
    shipper?: PartyPick | 'customer'; carrier?: PartyPick; etd?: Date; eta?: Date;
  }) {
    const { ui, page } = this;
    const main = ui.main;
    // Màn View → bấm Edit, chờ nút Save hiện (đang ở Edit thì đã có Save)
    const save = main.getByRole('button', { name: 'Save', exact: true });
    await expect(save.or(main.getByRole('button', { name: 'Edit', exact: true }).first())).toBeVisible();
    if (!(await save.isVisible())) await main.getByRole('button', { name: 'Edit', exact: true }).first().click();
    await expect(save).toBeVisible();
    await main.getByRole('tab', { name: 'Parties' }).click();
    const tp = main.getByRole('tabpanel', { name: 'Parties' });
    const pick = (label: string, v: PartyPick) => ui.choose(tp.getByRole('combobox', { name: label }), v.match, v.search);
    if (!p.shipper || p.shipper === 'customer') await tp.getByRole('button', { name: 'Same as Customer' }).first().click();
    else await pick('Shipper *', p.shipper);
    await pick('Consignee *', p.consignee);
    await tp.getByRole('button', { name: 'Same as Consignee' }).click();
    await tp.getByRole('button', { name: 'Use Customer' }).click();
    await pick('HBL/HAWB Agent *', p.hblAgent);
    if (p.handlingAgent) await pick('Handling Agent', p.handlingAgent);
    if (p.billingAgent) await pick('Billing Agent', p.billingAgent);
    if (p.creditor) await pick('Creditor (Carrier/Co-loader)', p.creditor);
    if (p.carrier) await ui.choose(tp.getByRole('combobox', { name: 'Enter carrier code/name' }), p.carrier.match, p.carrier.search);
    for (const [label, d] of [['ETD *', p.etd], ['ETA *', p.eta]] as const) {
      const box = ui.field(label);
      if (d && (await box.getByRole('button', { name: 'Clear date' }).count()) === 0) await ui.pickDate(box.getByRole('button').first(), d);
    }
    const parties = ui.waitAction('freight-job/parties/upsert');
    await main.getByRole('button', { name: 'Save', exact: true }).click();
    return Ui.ok<{ party_role: string; partner_id: string; partner_name: string }[]>(await parties, 'Lưu Parties của Freight Job');
  }

  /**
   * AR Commercial → All charges: tick mọi dòng phí của Job và bấm "Mark Billable (n)".
   * Quy tắc đã chốt (Trinh 04/12): AR không có Lock/Unlock, thay bằng Billable. Máy chủ gọi
   * `ar/charge-mark-billable` rồi `ar/charge-lock`; dòng phí chuyển WIP → Billable.
   * Trả số dòng đã cập nhật.
   */
  async markBillable(jobCode: string): Promise<number> {
    const { ui, page } = this;
    await this.editAr();
    await page.getByRole('tab', { name: /^All charges/ }).click();
    const panel = page.getByRole('tabpanel', { name: /^All charges/ });
    const rows = panel.getByRole('row').filter({ hasText: jobCode });
    await expect(rows.first()).toBeVisible();
    const n = await rows.count();
    for (const r of await rows.all()) await r.getByRole('checkbox').check();
    const marked = ui.waitAction('accounting/ar/charge-mark-billable');
    await page.getByRole('button', { name: new RegExp(`^Mark Billable \\(${n}\\)`) }).click();
    const r = await Ui.ok<{ updated_count: number; failed: unknown[] }>(await marked, 'Mark Billable');
    expect(r.failed, 'Mark Billable: dòng lỗi').toHaveLength(0);
    return r.updated_count;
  }

  /** Vào chế độ Edit và trả vùng AR Commercial (nơi theo BR-ARAP-05 phải có nút Lock/Unlock) */
  async editAr() {
    const main = this.ui.main;
    const save = main.getByRole('button', { name: 'Save', exact: true });
    await expect(save.or(main.getByRole('button', { name: 'Edit', exact: true }).first())).toBeVisible();
    if (!(await save.isVisible())) await main.getByRole('button', { name: 'Edit', exact: true }).first().click();
    await expect(save).toBeVisible();
    await this.page.getByRole('tab', { name: 'AR Commercial' }).click();
    return this.page.getByRole('tabpanel', { name: 'AR Commercial' });
  }
}
