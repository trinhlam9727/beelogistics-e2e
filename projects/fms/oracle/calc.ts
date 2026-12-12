import {
  calculateBillingExpected,
  roundMoney,
  validateRateOverride,
  type BillingLineInput,
  type Currency,
} from '../utils/billing-calc';
import type { ChargeLine } from '../test-data/smoke-e2e';

export { calculateBillingExpected, roundMoney, validateRateOverride };

export function roundByCurrency(amount: number, currency: Currency): number {
  return roundMoney(amount, currency);
}

export function convertAmountBySellingRate(amount: number, from: Currency, to: Currency, sellingRateVndPerUsd: number): number {
  if (from === to) return roundMoney(amount, to);
  if (from === 'USD' && to === 'VND') return roundMoney(amount * sellingRateVndPerUsd, 'VND');
  return roundMoney(amount / sellingRateVndPerUsd, 'USD');
}

export function calculateBillingDocument(
  lines: readonly BillingLineInput[],
  docCurrency: Currency,
  sellingRateVndPerUsd: number,
) {
  return calculateBillingExpected([...lines], docCurrency, {
    USD: docCurrency === 'VND' ? sellingRateVndPerUsd : 1,
    VND: docCurrency === 'USD' ? 1 / sellingRateVndPerUsd : 1,
  });
}

/** Quy đổi W/M hàng lẻ đường biển: max(CBM, KG / 1000), làm tròn 3 chữ số */
export function calcWm(volumeCbm: number, grossWeightKg: number): number {
  return Math.round(Math.max(volumeCbm, grossWeightKg / 1000) * 1000) / 1000;
}

/** Quy đổi Chargeable Weight hàng Air theo tỷ lệ 1:6000: max(GW, CBM × 1.000.000 / 6.000) */
export function calcAirChargeableWeight(grossWeightKg: number, volumeCbm: number): number {
  const volWeight = Math.round(((volumeCbm * 1_000_000) / 6_000) * 100) / 100;
  return Math.max(grossWeightKg, volWeight);
}

/** Phân bổ chi phí Consol theo CBM (làm tròn 0,01; phần dư dồn về HBL cuối để khớp tổng) */
export function allocateByCbm(totalCost: number, cbms: readonly number[]): number[] {
  const sum = cbms.reduce((s, v) => s + v, 0);
  if (sum <= 0 || cbms.length === 0) return cbms.map(() => 0);
  const out = cbms.map((c) => Math.round(((totalCost * c) / sum) * 100) / 100);
  const diff = Math.round((totalCost - out.slice(0, -1).reduce((s, v) => s + v, 0) - out[out.length - 1]) * 100) / 100;
  out[out.length - 1] = Math.round((out[out.length - 1] + diff) * 100) / 100;
  return out;
}

/** Tính tổng Subtotal, VAT (theo từng dòng) và Total cho danh sách ChargeLine */
export function calcChargesSummary(lines: readonly Pick<ChargeLine, 'qty' | 'selling' | 'tax' | 'currency'>[]): {
  subtotal: number;
  vat: number;
  total: number;
} {
  let subtotal = 0;
  let vat = 0;
  for (const l of lines) {
    const lineSub = roundByCurrency(l.qty * l.selling, l.currency);
    const lineVat = roundByCurrency((lineSub * l.tax) / 100, l.currency);
    subtotal = roundByCurrency(subtotal + lineSub, l.currency);
    vat = roundByCurrency(vat + lineVat, l.currency);
  }
  return {
    subtotal,
    vat,
    total: roundByCurrency(subtotal + vat, lines[0]?.currency ?? 'VND'),
  };
}

/** Quy đổi AR/AP đa tiền tệ qua bộ tính Billing chuẩn */
export function calcBillingLines(lines: readonly BillingLineInput[], docCurrency: 'VND' | 'USD', sellingRateVndPerUsd: number) {
  return calculateBillingDocument(lines, docCurrency, sellingRateVndPerUsd);
}

export type ReceiptMatchStatus = 'Unlinked' | 'Partial' | 'Matched' | 'Over';

export interface ReceiptAllocationInput {
  invoiceRemaining: number;
  invoiceCurrency: Currency;
  receiptAmount: number;
  receiptCurrency: Currency;
  sellingRateVndPerUsd: number;
  overrideRate?: number;
  linked?: boolean;
}

export interface ReceiptAllocationResult {
  rateUsed: number;
  convertedAmount: number;
  remainingAfter: number;
  excessAmount: number;
  matchStatus: ReceiptMatchStatus;
}

/** Tính phân bổ phiếu thu vào hóa đơn nguồn và trạng thái khớp Unlinked/Partial/Matched/Over */
export function calcReceiptAllocation(input: ReceiptAllocationInput): ReceiptAllocationResult {
  const rateUsed =
    input.invoiceCurrency === input.receiptCurrency ? 1 : (input.overrideRate ?? input.sellingRateVndPerUsd);
  const convertedAmount =
    input.invoiceCurrency === input.receiptCurrency
      ? roundMoney(input.receiptAmount, input.invoiceCurrency)
      : convertAmountBySellingRate(input.receiptAmount, input.receiptCurrency, input.invoiceCurrency, rateUsed);

  if (input.linked === false || convertedAmount <= 0) {
    return {
      rateUsed,
      convertedAmount,
      remainingAfter: roundMoney(input.invoiceRemaining, input.invoiceCurrency),
      excessAmount: convertedAmount > 0 ? roundMoney(input.receiptAmount, input.receiptCurrency) : 0,
      matchStatus: 'Unlinked',
    };
  }

  const diff = roundMoney(input.invoiceRemaining - convertedAmount, input.invoiceCurrency);
  if (diff > 0) {
    return { rateUsed, convertedAmount, remainingAfter: diff, excessAmount: 0, matchStatus: 'Partial' };
  }
  if (diff === 0) {
    return { rateUsed, convertedAmount, remainingAfter: 0, excessAmount: 0, matchStatus: 'Matched' };
  }
  return {
    rateUsed,
    convertedAmount,
    remainingAfter: 0,
    excessAmount: roundMoney(Math.abs(diff), input.invoiceCurrency),
    matchStatus: 'Over',
  };
}

