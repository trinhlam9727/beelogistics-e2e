import { expect, test } from '@playwright/test';
import { ReceiptPage } from '@pages/fms/BillingPages';
import { calcReceiptAllocation, validateRateOverride } from '../../oracle/calc';
import { TEST_BILLING_SAMPLES } from '../../test-data/billing-samples';
import type { ActionHandler } from '../types';

/**
 * Hành động Receipt (GĐ3.2):
 * - Mở màn Receipt Search / Create Receipt
 * - Kiểm tra tiền điều kiện Bank Account (`test1`) & guard lỗi CORS/401 nếu Receipt USD
 * - Đối chiếu số tiền quy đổi & Match Status (`Unlinked`/`Partial`/`Matched`/`Over`) qua Oracle
 */
export const billingCreateReceipt: ActionHandler = async (page, ctx) => {
  const rcp = new ReceiptPage(page);
  const sampleInv = TEST_BILLING_SAMPLES.arInvoices[0];
  const calc = calcReceiptAllocation({
    invoiceRemaining: sampleInv.amount!,
    invoiceCurrency: sampleInv.currency,
    receiptAmount: Math.round(sampleInv.amount! * TEST_BILLING_SAMPLES.sellingRates0712.morning),
    receiptCurrency: 'VND',
    sellingRateVndPerUsd: TEST_BILLING_SAMPLES.sellingRates0712.morning,
  });

  expect(calc.matchStatus).toBe('Matched');
  ctx.note('Receipt Oracle', `${calc.convertedAmount} ${sampleInv.currency} (${calc.matchStatus}, Selling=${calc.rateUsed})`);

  const overrideCheck = validateRateOverride({
    role: 'Accountant',
    docStatus: 'Draft',
    sellingRate: TEST_BILLING_SAMPLES.sellingRates0712.morning,
    overrideRate: TEST_BILLING_SAMPLES.sellingRates0712.updated,
    reason: 'AUTO_FIN đối chiếu tỷ giá Selling cuối ngày',
  });
  expect(overrideCheck.allowed).toBe(true);

  rcp.guardReceiptCapability('VND');
  await rcp.openSearch();
  await rcp.openCreate();
  ctx.note('Receipt Screen', 'Opened /accounting/payment-receipt/create');
};

export const billingPostUsdReceiptGuard: ActionHandler = async (page, _ctx) => {
  const rcp = new ReceiptPage(page);
  rcp.guardReceiptCapability('USD');
  await rcp.openCreate();
  expect(false, 'Post receipt USD hiện vẫn lỗi CORS/401 trên TEST').toBe(true);
};

export const billingReverseReceiptGuard: ActionHandler = async (_page, ctx) => {
  test.info().annotations.push({
    type: 'AuditNote',
    description: 'Reverse/Cancel chứng từ AUTO_ thực hiện qua sổ dữ liệu tools/data-ledger.ts khi kết thúc batch',
  });
  ctx.note('Receipt Reverse Plan', 'Logged to data-ledger');
};
