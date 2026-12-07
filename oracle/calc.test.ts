import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateByCbm,
  calcAirChargeableWeight,
  calcBillingLines,
  calcChargesSummary,
  calcWm,
  validateRateOverride,
} from './calc';
import { AIR_C00001240, AIR_C00001266, FCL_C00001193, LCL_C00001224 } from '../test-data/smoke-e2e';
import { TEST_BILLING_SAMPLES } from '../test-data/billing-samples';

test('TC-ORC-001 Tính W/M LCL: chọn max(CBM, KG/1000)', () => {
  assert.equal(calcWm(20.8, 5_482.5), 20.8);
  assert.equal(calcWm(35.7, 8_860.4), 35.7);
  assert.equal(calcWm(5, 8_000), 8);
});

test('TC-ORC-002 Phân bổ chi phí Consol C00001224 By CBM ra đúng 1.198,30 và 2.056,70 USD', () => {
  const allocated = allocateByCbm(
    LCL_C00001224.consolCostTotalUsd,
    LCL_C00001224.orders.map((o) => o.volumeCbm),
  );
  assert.deepEqual(allocated, [1_198.3, 2_056.7]);
  assert.equal(allocated[0] + allocated[1], LCL_C00001224.consolCostTotalUsd);
});

test('TC-ORC-003 Tính Chargeable Weight Air 1:6000 cho C00001266 và C00001240', () => {
  assert.equal(calcAirChargeableWeight(AIR_C00001266.grossWeightKg, AIR_C00001266.volumeCbm), 1_576.5);
  assert.equal(calcAirChargeableWeight(AIR_C00001240.grossWeightKg, 0), 181);
  assert.equal(calcAirChargeableWeight(100, 1), 166.67);
});

test('TC-ORC-004 Tổng AR phí local FCL C00001193 khớp DN S00001197 (4.924.314 VND)', () => {
  const res = calcChargesSummary(FCL_C00001193.charges);
  assert.deepEqual(res, FCL_C00001193.expected);
});

test('TC-ORC-005 Tổng AR Air C00001266 khớp 11.514,90 USD và AP 262.731.461 VND', () => {
  const ar = calcChargesSummary(
    AIR_C00001266.ar.map((l) => ({ qty: l.qty, selling: l.price, tax: l.tax, currency: l.currency })),
  );
  assert.deepEqual(ar, { subtotal: 11_514.9, vat: 0, total: 11_514.9 });

  const ap = calcChargesSummary(
    AIR_C00001266.ap.map((l) => ({ qty: l.qty, selling: l.price, tax: l.tax, currency: l.currency })),
  );
  assert.equal(ap.total, AIR_C00001266.apExpected.total);
});

test('TC-ORC-006 Tổng AR Air nhập C00001240 (khách VND 864.000, đại lý USD 95,00)', () => {
  const cust = calcChargesSummary(
    AIR_C00001240.arCustomer.map((l) => ({ qty: l.qty, selling: l.price, tax: l.tax, currency: l.currency })),
  );
  assert.deepEqual(cust, { subtotal: 800_000, vat: 64_000, total: 864_000 });

  const agent = calcChargesSummary(
    AIR_C00001240.arAgent.map((l) => ({ qty: l.qty, selling: l.price, tax: l.tax, currency: l.currency })),
  );
  assert.deepEqual(agent, { subtotal: 87.97, vat: 7.03, total: 95 });
});

test('TC-ORC-007 Quy đổi tỷ giá Selling và quy tắc override ±2% (chốt 07/12 23:29)', () => {
  const inv007 = TEST_BILLING_SAMPLES.arInvoices[0];
  const calc = calcBillingLines(
    [{ code: inv007.code, qty: 1, unitPrice: inv007.amount!, vatPercent: 0, currency: 'USD' }],
    'VND',
    TEST_BILLING_SAMPLES.sellingRates0712.morning,
  );
  assert.equal(calc.grandTotal, Math.round(inv007.amount! * TEST_BILLING_SAMPLES.sellingRates0712.morning));

  const ok = validateRateOverride({
    role: 'Accountant',
    docStatus: 'Draft',
    sellingRate: TEST_BILLING_SAMPLES.sellingRates0712.morning,
    overrideRate: 26_500,
    reason: 'Chốt theo ngân hàng',
  });
  assert.equal(ok.allowed, true);
  const blocked = validateRateOverride({
    role: 'Accountant',
    docStatus: 'Draft',
    sellingRate: TEST_BILLING_SAMPLES.sellingRates0712.morning,
    overrideRate: 27_000,
    reason: 'Lệch > 2%',
  });
  assert.equal(blocked.allowed, false);
});
