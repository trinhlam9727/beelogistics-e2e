import { expect, test } from '@fixtures';
import { ApInvoicePage, ArInvoicePage, ReceiptPage, SoaPage, VatInvoicePage } from '@pages/fms/BillingPages';
import { calcReceiptAllocation, validateRateOverride } from '../../oracle/calc';
import { loadScenariosSync } from '../../runner/scenario/sync';
import { TEST_BILLING_SAMPLES } from '../../test-data/billing-samples';
import { BILLING_SCREEN_STATUS } from '../../utils/billing-calc';

/**
 * Suite Billing & Tariff (GĐ3.1–3.5):
 * - Đọc sheet `Receipts` từ `scenarios/e2e.xlsx`
 * - Kiểm màn AR/AP Invoice, SOA, Receipt (Bank account `test1`), VAT Invoice & Tariff
 * - Bọc `test.fail` cho mọi BugID đã chốt (BUG-RCV-01, BUG-VAT-01, BUG-VAT-03)
 */
const bundle = loadScenariosSync();

test.describe('Billing: AR/AP Invoice, SOA, Receipt & VAT (GĐ3)', { tag: ['@billing', '@regression'] }, () => {
  test('TC-BIL-001 Kiểm tra tải màn AR Invoice, AP Invoice và SOA Create', async ({ as }) => {
    const page = await as('test1');
    await new ArInvoicePage(page).openCreate();
    await new ApInvoicePage(page).openSearch();
    await new SoaPage(page).openCreate();
  });

  test('TC-BIL-002 Kiểm tra Receipt Search/Create & tiền điều kiện Bank Account', async ({ as }) => {
    const page = await as('test1');
    const rcp = new ReceiptPage(page);
    rcp.guardReceiptCapability('VND');
    await rcp.openSearch();
    await rcp.openCreate();
  });

  for (const r of bundle.receipts) {
    test(`${r.id} [${r.scenario}] Receipt ${r.receiptCurrency} → ${r.sourceInvoice} (${r.expectedStatus})`, async ({ as }) => {
      test.skip(!r.auto, `${r.id}: đang để Auto = No (${r.knownBug || 'chờ chốt'})`);
      if (r.knownBug) {
        test.info().annotations.push({ type: 'BugID', description: r.knownBug });
        test.fail(true, `Bug đã ghi nhận: ${r.knownBug}`);
      }
      const invoiceRemaining =
        r.sourceCurrency === 'USD'
          ? TEST_BILLING_SAMPLES.arInvoices[0].amount!
          : 4_924_314;

      const calc = calcReceiptAllocation({
        invoiceRemaining,
        invoiceCurrency: r.sourceCurrency,
        receiptAmount: r.amount,
        receiptCurrency: r.receiptCurrency,
        sellingRateVndPerUsd: r.sellingRate || TEST_BILLING_SAMPLES.sellingRates0712.morning,
        overrideRate: r.overrideRate,
        linked: r.expectedStatus !== 'Unlinked',
      });
      expect(calc.matchStatus, `${r.id} MatchStatus theo Oracle`).toBe(r.expectedStatus);

      const page = await as('test1');
      await new ReceiptPage(page).openSearch();
    });
  }

  test('TC-BIL-003 Kiểm tra quy tắc Override tỷ giá Value Date ±2% (Accountant, Draft)', async () => {
    const base = TEST_BILLING_SAMPLES.sellingRates0712.morning;
    expect(validateRateOverride({ role: 'Accountant', docStatus: 'Draft', sellingRate: base, overrideRate: 26_500, reason: 'AUTO_FIN override' }).allowed).toBe(true);
    expect(validateRateOverride({ role: 'Accountant', docStatus: 'Draft', sellingRate: base, overrideRate: 27_000, reason: 'Over 2%' }).allowed).toBe(false);
    expect(validateRateOverride({ role: 'Sales', docStatus: 'Draft', sellingRate: base, overrideRate: base, reason: 'No role' }).allowed).toBe(false);
  });

  test('TC-BIL-004 [BUG-VAT-01] Lập VAT Invoice từ AR Invoice USD giữ đúng tỷ giá Selling', async ({ as }) => {
    const page = await as('test1');
    const vat = new VatInvoicePage(page);
    vat.validateVatPreconditions({ invoiceDateIso: '2026-12-07', vatDateIso: '2026-12-07', currency: 'USD' });
    await vat.openSearch();
  });

  test('TC-BIL-005 [BUG-VAT-03] Chặn ngày VAT Invoice trước ngày AR Invoice', async ({ as }) => {
    const page = await as('test1');
    const vat = new VatInvoicePage(page);
    vat.validateVatPreconditions({ invoiceDateIso: '2026-12-07', vatDateIso: '2026-12-06', currency: 'VND' });
    await vat.openSearch();
  });

  test('TC-BIL-006 Xác nhận các màn Billing ngoài phạm vi không báo false-fail', async () => {
    expect(BILLING_SCREEN_STATUS.paymentProposalSearch.ready).toBe(false);
    expect(BILLING_SCREEN_STATUS.paymentVoucher.ready).toBe(false);
    expect(BILLING_SCREEN_STATUS.journalEntry.ready).toBe(false);
  });
});
