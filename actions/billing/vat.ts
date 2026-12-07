import { VatInvoicePage } from '@pages/fms/BillingPages';
import { TEST_BILLING_SAMPLES } from '../../test-data/billing-samples';
import type { ActionHandler } from '../types';

/**
 * Hành động VAT Invoice (GĐ3.4):
 * - Mở màn VAT Invoice Search
 * - Kiểm tra quy tắc ngày VAT >= ngày AR Invoice (`BUG-VAT-03`) và tỷ giá hóa đơn USD (`BUG-VAT-01`)
 */
export const billingCheckVatRules: ActionHandler = async (page, ctx) => {
  const vat = new VatInvoicePage(page);
  await vat.openSearch();
  ctx.note('VAT Sample', TEST_BILLING_SAMPLES.vatInvoices[0].code);
};

export const billingCreateVatUsdBugCheck: ActionHandler = async (page, _ctx) => {
  const vat = new VatInvoicePage(page);
  vat.validateVatPreconditions({
    invoiceDateIso: '2026-12-07',
    vatDateIso: '2026-12-07',
    currency: 'USD',
  });
  await vat.openSearch();
};

export const billingCheckVatBackdateBug: ActionHandler = async (page, _ctx) => {
  const vat = new VatInvoicePage(page);
  vat.validateVatPreconditions({
    invoiceDateIso: '2026-12-07',
    vatDateIso: '2026-12-06',
    currency: 'VND',
  });
  await vat.openSearch();
};
