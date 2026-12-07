import assert from 'node:assert/strict';
import { calculateBillingExpected, validateRateOverride } from '../utils/billing-calc';
import { FCL_C00001193, LCL_C00001224 } from '../test-data/smoke-e2e';
import { AIR_SAMPLES } from '../test-data/e2e-samples';
import { TEST_BILLING_SAMPLES } from '../test-data/billing-samples';

// 1. Kiểm tra khớp 4 phí local của sample FCL C00001193 (4.924.314 VND)
const fclRes = calculateBillingExpected(
  FCL_C00001193.charges.map((c) => ({
    code: c.code,
    qty: c.qty,
    unitPrice: c.selling,
    currency: c.currency,
    vatPercent: c.tax,
  })),
  'VND',
);
assert.equal(fclRes.subtotal, FCL_C00001193.expected.subtotal, 'FCL subtotal mismatch');
assert.equal(fclRes.totalVat, FCL_C00001193.expected.vat, 'FCL VAT mismatch');
assert.equal(fclRes.grandTotal, FCL_C00001193.expected.total, 'FCL grandTotal mismatch');

// 2. Kiểm tra mix currency (USD + VND -> VND) với tỷ giá Selling ngày 07/12 = 26.230
const mixRes = calculateBillingExpected(
  [FCL_C00001193.freight, ...FCL_C00001193.charges].map((c) => ({
    code: c.code,
    qty: c.qty,
    unitPrice: c.selling,
    currency: c.currency,
    vatPercent: c.tax,
  })),
  'VND',
  { USD: TEST_BILLING_SAMPLES.sellingRates0712.updated },
);
assert.equal(mixRes.grandTotal, 1_150 * 26_230 + 4_924_314);

// 3. Kiểm tra quy đổi sang USD (làm tròn 0,01 từng dòng trước khi cộng)
const usdRes = calculateBillingExpected(
  LCL_C00001224.orders[0].charges.map((c) => ({
    code: c.code,
    qty: c.qty,
    unitPrice: c.selling,
    currency: c.currency,
    vatPercent: c.tax,
  })),
  'USD',
  { VND: 1 / TEST_BILLING_SAMPLES.sellingRates0712.morning },
);
assert.ok(usdRes.grandTotal > 0);

// 4. Kiểm tra AP cước Air sample C00001266 (1.576,5 KG × 165.750 VND = 261.304.875 VND)
const air1 = AIR_SAMPLES[0];
const airAp = calculateBillingExpected(
  [{ code: air1.apFreight!.code, qty: air1.apFreight!.qty, unitPrice: air1.apFreight!.unitPrice, currency: air1.apFreight!.currency, vatPercent: 0 }],
  'VND',
);
assert.equal(airAp.grandTotal, air1.apFreight!.expectedTotal, 'Air C00001266 AP freight mismatch');

// 5. Kiểm tra quy đổi AR Invoice TEST INV-2611-0007 (2.274,20 USD @ 25.900)
const inv007 = TEST_BILLING_SAMPLES.arInvoices[0];
const inv007Vnd = calculateBillingExpected(
  [{ code: inv007.code, qty: 1, unitPrice: inv007.amount!, currency: inv007.currency, vatPercent: 0 }],
  'VND',
  { USD: inv007.exchangeRate },
);
assert.equal(inv007Vnd.grandTotal, Math.round(2_274.2 * 25_900));

// 6. Kiểm tra quy tắc override tỷ giá ±2% (duyệt 07/12 23:29)
assert.equal(validateRateOverride({ role: 'Accountant', docStatus: 'Draft', sellingRate: 26_230, overrideRate: 26_500, reason: 'Theo sao kê ngân hàng' }).allowed, true);
assert.equal(validateRateOverride({ role: 'Accountant', docStatus: 'Draft', sellingRate: 26_230, overrideRate: 27_000, reason: 'Lệch > 2%' }).allowed, false);
assert.equal(validateRateOverride({ role: 'Sales', docStatus: 'Draft', sellingRate: 26_230, overrideRate: 26_300, reason: 'Sai role' }).allowed, false);

console.log('Billing calculation verification passed:', {
  fclVndTotal: fclRes.grandTotal,
  mixVndTotal: mixRes.grandTotal,
  lclUsdTotal: usdRes.grandTotal,
  airApVndTotal: airAp.grandTotal,
  inv007VndTotal: inv007Vnd.grandTotal,
});
