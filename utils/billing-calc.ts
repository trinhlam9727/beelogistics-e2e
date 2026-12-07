/**
 * Bộ tính kỳ vọng Billing theo quy tắc chốt 07/12/2026:
 * - Tỷ giá: dùng tỷ giá Selling trong master theo ngày chứng từ (vd 07/12 USD = 26.180 / 26.230).
 * - Quy đổi TỪNG DÒNG PHÍ sang đồng tiền đích trước rồi mới cộng.
 * - Làm tròn: VND tròn tới đồng; USD tròn tới 0,01.
 * - VAT tính theo từng dòng (đã quy đổi) rồi mới cộng vào tổng.
 */

export type Currency = 'VND' | 'USD';

export interface BillingLineInput {
  code: string;
  qty: number;
  unitPrice: number;
  currency: Currency;
  vatPercent: number;
}

export interface BillingLineResult {
  code: string;
  sourceCurrency: Currency;
  targetCurrency: Currency;
  exchangeRate: number;
  amountBeforeVat: number;
  vatAmount: number;
  totalAmount: number;
}

export interface BillingSummary {
  targetCurrency: Currency;
  lines: BillingLineResult[];
  subtotal: number;
  totalVat: number;
  grandTotal: number;
}

export function roundMoney(amount: number, currency: Currency): number {
  if (currency === 'VND') return Math.round(amount);
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/**
 * Tính bảng kỳ vọng cho danh sách dòng phí khi quy đổi về `targetCurrency`.
 * `sellingRates`: tỷ giá quy đổi 1 đơn vị `sourceCurrency` sang `targetCurrency` (mặc định cùng tiền = 1).
 */
export function calculateBillingExpected(
  lines: BillingLineInput[],
  targetCurrency: Currency,
  sellingRates: Partial<Record<Currency, number>> = {},
): BillingSummary {
  const computed: BillingLineResult[] = lines.map((line) => {
    const rate = line.currency === targetCurrency ? 1 : sellingRates[line.currency];
    if (rate === undefined || rate <= 0) {
      throw new Error(`Thiếu tỷ giá Selling từ ${line.currency} sang ${targetCurrency} cho dòng ${line.code}`);
    }
    const rawLine = line.qty * line.unitPrice * rate;
    const amountBeforeVat = roundMoney(rawLine, targetCurrency);
    const vatAmount = roundMoney((amountBeforeVat * line.vatPercent) / 100, targetCurrency);
    const totalAmount = roundMoney(amountBeforeVat + vatAmount, targetCurrency);
    return {
      code: line.code,
      sourceCurrency: line.currency,
      targetCurrency,
      exchangeRate: rate,
      amountBeforeVat,
      vatAmount,
      totalAmount,
    };
  });

  const subtotal = roundMoney(computed.reduce((s, r) => s + r.amountBeforeVat, 0), targetCurrency);
  const totalVat = roundMoney(computed.reduce((s, r) => s + r.vatAmount, 0), targetCurrency);
  const grandTotal = roundMoney(computed.reduce((s, r) => s + r.totalAmount, 0), targetCurrency);

  return { targetCurrency, lines: computed, subtotal, totalVat, grandTotal };
}

export interface RateOverrideInput {
  role: string;
  docStatus: string;
  sellingRate: number;
  overrideRate: number;
  reason?: string;
}

/**
 * Quy tắc override tỷ giá Value date khi thu chéo tiền (Trinh duyệt 07/12 23:29):
 * mặc định khóa, chỉ Accountant sửa, chỉ ở Draft, bắt buộc lý do, chặn lệch quá ±2% so với Selling.
 */
export function validateRateOverride(input: RateOverrideInput): { allowed: boolean; variancePct: number; reason?: string } {
  const variancePct = ((input.overrideRate - input.sellingRate) / input.sellingRate) * 100;
  if (input.role !== 'Accountant') return { allowed: false, variancePct, reason: 'Chỉ Accountant được override tỷ giá' };
  if (input.docStatus !== 'Draft') return { allowed: false, variancePct, reason: 'Chỉ được override tỷ giá khi chứng từ ở Draft' };
  if (!input.reason?.trim()) return { allowed: false, variancePct, reason: 'Bắt buộc nhập lý do override tỷ giá' };
  if (Math.abs(variancePct) > 2) return { allowed: false, variancePct, reason: `Lệch ${variancePct.toFixed(2)}% vượt ngưỡng ±2% so với Selling` };
  return { allowed: true, variancePct };
}

/** Trạng thái thực tế các màn hình Billing trên TEST (cập nhật 07/12/2026) */
export const BILLING_SCREEN_STATUS = {
  arApInvoice: { ready: true, note: 'Có, Issue được (chưa có AP USD)' },
  soa: { ready: true, knownIssue: 'Create payment request khi lưu báo "API not available yet"' },
  receipt: { ready: true, knownIssue: 'Cần Bank account; Post receipt USD còn lỗi CORS/401' },
  vatInvoice: { ready: true, knownBug: 'BUG-VAT-01 (tỷ giá hóa đơn USD), BUG-VAT-03 (ngày VAT)' },
  paymentProposalSearch: { ready: false, knownIssue: 'Coming soon, ngoài release' },
  paymentVoucher: { ready: false, knownIssue: 'Coming soon, ngoài release (Search, Create)' },
  journalEntry: { ready: false, note: 'Không có bút toán theo thiết kế' },
} as const;
