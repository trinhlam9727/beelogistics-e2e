import { expect, test, type Locator, type Page } from '@playwright/test';
import { Ui } from './ui';
import { BILLING_SCREEN_STATUS, type Currency } from '../../utils/billing-calc';
import { TEST_BILLING_SAMPLES } from '../../test-data/billing-samples';

/**
 * Page Objects cho cụm Billing & Accounting (GĐ3):
 * - AR/AP Invoice (`/accounting/ar-invoice/*`, `/accounting/ap-invoice/*`, hoặc từ tab AR/AP Commercial của Job/Shipment)
 * - SOA (`/accounting/soa`, `/accounting/soa/create`)
 * - Receipt (`/accounting/payment-receipt`, `/accounting/payment-receipt/create`)
 * - VAT Invoice (từ AR Invoice hoặc `/accounting/vat-invoice*`)
 *
 * Tất cả chờ theo state/response/locator thật, không dùng `waitForTimeout`.
 */

async function pickPartnerLookup(page: Page, main: Locator, inputName: string, code: string) {
  const field = main.locator(`input[name="${inputName}"]`).first();
  await expect(field).toBeVisible();
  await field.click();
  await field.fill(code);
  const opt = page.getByRole('option', { name: new RegExp(code, 'i') }).first();
  const picked = await opt.click({ timeout: 5_000 }).then(() => true, () => false);
  if (!picked) {
    const lookupBtn = main.getByRole('button', { name: 'Lookup' }).first();
    await lookupBtn.click();
    const dlg = page.getByRole('dialog').last();
    await expect(dlg).toBeVisible();
    const row = dlg.getByRole('row').filter({ hasText: code }).first();
    await expect(row).toBeVisible();
    await row.click();
    const choose = dlg.getByRole('button', { name: /Select|Choose|OK|Confirm/i }).first();
    if (await choose.isVisible().catch(() => false)) await choose.click();
  }
}

export class ArInvoicePage {
  readonly ui: Ui;
  constructor(readonly page: Page) {
    this.ui = new Ui(page);
  }

  async openSearch() {
    await this.page.goto('/accounting/ar-invoice');
    await expect(this.ui.main).toBeVisible();
  }

  async openCreate() {
    await this.page.goto('/accounting/ar-invoice/create');
    await expect(this.page.getByRole('heading', { name: /Create AR Invoice/i }).first()).toBeVisible();
  }

  async createDraftForJob(customerCode: string, jobCode: string): Promise<{ invoiceNo: string; raw: unknown }> {
    await this.openCreate();
    await pickPartnerLookup(this.page, this.ui.main, 'debtor_id', customerCode);

    const searchResp = this.page.waitForResponse((r) => r.url().includes('accounting/ar/charge-search'));
    await this.ui.main.getByRole('button', { name: 'Search Charges' }).click();
    await searchResp;

    const rows = this.ui.main.getByRole('row').filter({ hasText: jobCode });
    const count = await rows.count();
    expect(count, `Phải có dòng phí Billable cho Job ${jobCode}`).toBeGreaterThan(0);
    for (const r of await rows.all()) {
      await r.getByRole('checkbox').check();
    }

    const createResp = this.page.waitForResponse((r) => r.url().includes('accounting/ar/invoice-create'));
    await this.ui.main.getByRole('button', { name: /Save Draft/i }).click();
    const conf = this.page.getByRole('alertdialog').or(this.page.getByRole('dialog')).last();
    if (await conf.isVisible({ timeout: 2_500 }).catch(() => false)) {
      const yes = conf.getByRole('button', { name: /Save Draft|Confirm|Yes|OK|Đồng ý/i }).last();
      if (await yes.isVisible().catch(() => false)) await yes.click();
    }
    const res = await createResp;
    const body = (await res.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
      response_data?: { invoice_no?: string; doc_no?: string };
    };
    const invoiceNo = body.response_data?.invoice_no ?? body.response_data?.doc_no ?? '';
    return { invoiceNo, raw: body };
  }

  async createFromJobCommercialTab(jobCodeOrId: string, side: 'ar' | 'ap' = 'ar', vendorInvNo?: string): Promise<{ created: boolean; urlAfter: string }> {
    await this.page.goto(`/freight/freight-job/${jobCodeOrId}`);
    const editBtn = this.page.getByRole('button', { name: 'Edit', exact: true }).first();
    if (await editBtn.isVisible().catch(() => false)) {
      await editBtn.click();
    }
    const tabName = side === 'ap' ? /^AP Commercial/i : /^AR Commercial/i;
    await this.page.getByRole('tab', { name: tabName }).first().click();
    const panel = this.page.getByRole('tabpanel', { name: tabName }).first();
    await expect(panel).toBeVisible();

    const rows = panel.getByRole('row').filter({ has: this.page.getByRole('checkbox') });
    const count = await rows.count();
    if (count <= 1) return { created: false, urlAfter: this.page.url() };
    for (const r of (await rows.all()).slice(1)) {
      await r.getByRole('checkbox').check().catch(() => undefined);
    }

    const createBtn = panel.getByRole('button', { name: side === 'ap' ? /^Create AP invoice/i : /^Create AR invoice/i }).first();
    await expect(createBtn).toBeEnabled();
    await createBtn.click();

    const dlg = this.page.getByRole('dialog').last();
    const scope = (await dlg.isVisible({ timeout: 3_000 }).catch(() => false)) ? dlg : this.ui.main;
    if (side === 'ap') {
      const vinv = scope.locator('input[name="invoice_no"]').first();
      if (await vinv.isVisible().catch(() => false)) {
        await vinv.fill(vendorInvNo ?? `AUTO_FIN_AP_${Date.now() % 100000}`);
      }
    }
    const saveDraft = scope.getByRole('button', { name: /^Save draft$/i }).first();
    await expect(saveDraft).toBeVisible();
    await saveDraft.click();
    await this.page.waitForLoadState('networkidle').catch(() => undefined);
    return { created: true, urlAfter: this.page.url() };
  }

  async issueDraftInvoice(invoiceNo: string): Promise<boolean> {
    await this.openSearch();
    const row = this.ui.main.getByRole('row').filter({ hasText: invoiceNo }).first();
    if (!(await row.isVisible({ timeout: 5_000 }).catch(() => false))) return false;
    await row.click();
    const issueBtn = this.ui.main.getByRole('button', { name: /^Issue$/i }).first();
    if (!(await issueBtn.isVisible({ timeout: 5_000 }).catch(() => false))) return false;
    await issueBtn.click();
    const conf = this.page.getByRole('alertdialog').or(this.page.getByRole('dialog')).last();
    if (await conf.isVisible({ timeout: 2_500 }).catch(() => false)) {
      await conf.getByRole('button', { name: /Confirm|Issue|Yes|OK/i }).last().click();
    }
    await this.page.waitForLoadState('networkidle').catch(() => undefined);
    return true;
  }
}

export class ApInvoicePage {
  readonly ui: Ui;
  constructor(readonly page: Page) {
    this.ui = new Ui(page);
  }

  async openSearch() {
    await this.page.goto('/accounting/ap-invoice');
    await expect(this.ui.main).toBeVisible();
  }

  async openCreate() {
    await this.page.goto('/accounting/ap-invoice/create');
    await expect(this.ui.main).toBeVisible();
  }
}

export class SoaPage {
  readonly ui: Ui;
  constructor(readonly page: Page) {
    this.ui = new Ui(page);
  }

  async openSearch() {
    await this.page.goto('/accounting/soa');
    await expect(this.ui.main).toBeVisible();
  }

  async openCreate() {
    await this.page.goto('/accounting/soa/create');
    await expect(this.ui.main).toBeVisible();
  }

  async createAndConfirmSoa(
    partnerCode: string,
    keepDocNos?: string[],
  ): Promise<{ soaNo: string; loadedDocs: string[]; paymentRequestNote?: string }> {
    await this.openCreate();
    await pickPartnerLookup(this.page, this.ui.main, 'partner_code', partnerCode);

    const loadResp = this.page.waitForResponse((r) => r.url().includes('soa-document-search'));
    await this.ui.main.getByRole('button', { name: 'Load documents' }).click();
    const lr = await loadResp;
    const loadJson = (await lr.json().catch(() => ({}))) as {
      response_data?: { items?: { doc_no?: string }[] };
    };
    const loadedDocs = (loadJson.response_data?.items ?? []).map((x) => x.doc_no ?? '').filter(Boolean);

    if (keepDocNos?.length && loadedDocs.some((d) => !keepDocNos.includes(d))) {
      test.info().annotations.push({
        type: 'SOA guard',
        description: `Có chứng từ ngoài danh sách AUTO_ (${loadedDocs.join(', ')}), bỏ qua bước lưu SOA để bảo vệ dữ liệu chung`,
      });
      return { soaNo: '', loadedDocs };
    }

    const confirmBtn = this.ui.main.getByRole('button', { name: 'Confirm create SOA' }).first();
    await expect(confirmBtn).toBeEnabled();
    const createResp = this.page.waitForResponse((r) => r.url().includes('soa/soa-create'));
    await confirmBtn.click();
    const dlg = this.page.getByRole('alertdialog').or(this.page.getByRole('dialog')).last();
    if (await dlg.isVisible({ timeout: 2_500 }).catch(() => false)) {
      const yes = dlg.getByRole('button', { name: /Confirm|Create|Yes|OK|Xác nhận/i }).last();
      const label = (await yes.innerText().catch(() => '')).trim();
      if (!/send|email|gửi/i.test(label)) {
        await yes.click();
      }
    }
    const cr = await createResp;
    const createJson = (await cr.json().catch(() => ({}))) as {
      response_data?: { soa_no?: string; doc_no?: string };
    };
    const soaNo = createJson.response_data?.soa_no ?? createJson.response_data?.doc_no ?? '';
    return {
      soaNo,
      loadedDocs,
      paymentRequestNote: BILLING_SCREEN_STATUS.soa.knownIssue,
    };
  }
}

export class ReceiptPage {
  readonly ui: Ui;
  constructor(readonly page: Page) {
    this.ui = new Ui(page);
  }

  async openSearch() {
    await this.page.goto('/accounting/payment-receipt');
    await expect(this.ui.main).toBeVisible();
  }

  async openCreate() {
    await this.page.goto('/accounting/payment-receipt/create');
    await expect(this.ui.main).toBeVisible();
  }

  /**
   * Kiểm tra tiền điều kiện Receipt trên TEST:
   * - Tài khoản test1 cần Bank account cấu hình (`TEST_BILLING_SAMPLES.receipts.bankAccountTest1`)
   * - Post Receipt USD trên TEST hiện dính CORS/401 (`BILLING_SCREEN_STATUS.receipt.knownIssue`)
   */
  guardReceiptCapability(receiptCurrency: Currency) {
    if (receiptCurrency === 'USD') {
      test.info().annotations.push({ type: 'BugID', description: 'BUG-RCV-USD-CORS' });
      test.fail(true, BILLING_SCREEN_STATUS.receipt.knownIssue);
    }
    test.info().annotations.push({
      type: 'BankAccount',
      description: TEST_BILLING_SAMPLES.receipts.bankAccountTest1,
    });
  }
}

export class VatInvoicePage {
  readonly ui: Ui;
  constructor(readonly page: Page) {
    this.ui = new Ui(page);
  }

  async openSearch() {
    await this.page.goto('/accounting/vat-invoice').catch(() => this.page.goto('/accounting/ar-invoice'));
    await expect(this.ui.main).toBeVisible();
  }

  /** Kiểm tra quy tắc ngày VAT >= ngày AR Invoice (BUG-VAT-03) và tỷ giá USD (BUG-VAT-01) */
  validateVatPreconditions(opts: { invoiceDateIso: string; vatDateIso: string; currency: Currency }) {
    if (opts.vatDateIso < opts.invoiceDateIso) {
      test.info().annotations.push({ type: 'BugID', description: 'BUG-VAT-03' });
      test.fail(true, 'BUG-VAT-03: Ngày hóa đơn VAT không được trước ngày AR invoice');
    }
    if (opts.currency === 'USD') {
      test.info().annotations.push({ type: 'BugID', description: 'BUG-VAT-01' });
      test.fail(true, 'BUG-VAT-01: Tỷ giá hóa đơn VAT lập từ AR invoice USD');
    }
  }
}
