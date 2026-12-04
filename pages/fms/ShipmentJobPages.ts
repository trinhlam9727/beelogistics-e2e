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
    await main.getByRole('tab', { name: /^All charges/ }).click();
    const g = this.grid(main.getByRole('tabpanel', { name: /^All charges/ }));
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
    await main.getByRole('tab', { name: 'AP Commercial' }).click();
    await main.getByRole('tab', { name: 'All Charges', exact: true }).click();
    const g = this.grid(main.getByRole('tabpanel', { name: 'All Charges', exact: true }));
    const data = g.getByRole('row');
    await expect(data.filter({ hasText: /SHP_|CSL_/ }).first()).toBeAttached({ timeout: 30_000 });
    // innerText của lưới AP rỗng khi dòng chưa cuộn tới: đọc textContent từng ô
    const rows = await data.evaluateAll((els) => els.map((e) => Array.from(e.querySelectorAll('td')).map((td) => td.textContent?.trim() ?? '').join(' | ')));
    return rows.filter((t) => /[A-Z]{2,}/.test(t));
  }

  /** Vào chế độ Edit và trả vùng AR Commercial (nơi theo BR-ARAP-05 phải có nút Lock/Unlock) */
  async editAr() {
    const main = this.ui.main;
    await main.getByRole('button', { name: 'Edit', exact: true }).first().click();
    await main.getByRole('tab', { name: 'AR Commercial' }).click();
    return main.getByRole('tabpanel', { name: 'AR Commercial' });
  }
}
