/**
 * Dữ liệu sample Billing có sẵn trên môi trường TEST (cập nhật 07/12/2026)
 * và ghi nhận các hạn chế / bug đã biết trên từng màn hình.
 */

export const TEST_BILLING_SAMPLES = {
  arInvoices: [
    {
      code: 'INV-2611-0007',
      currency: 'USD' as const,
      amount: 2_274.20,
      exchangeRate: 25_900,
      customerCode: 'FASGARBHA',
    },
    {
      code: 'INV-2612-0003',
      currency: 'USD' as const,
      amount: 3_420.58,
      customerCode: 'DANASGN',
    },
    {
      code: 'INV-2612-0002',
      currency: 'VND' as const,
      status: 'Paid',
    },
  ],
  apInvoices: [
    {
      code: 'INV-00897',
      currency: 'VND' as const,
      amount: 3_150_000,
      note: 'Trên TEST hiện chưa có AP invoice USD',
    },
  ],
  soa: [
    { code: 'SOA-2611-0011', status: 'Confirmed' },
    { code: 'SOA-2611-0006', status: 'payable' },
  ],
  receipts: {
    vndPosted: ['RCP-2612-0003', 'RCP-2612-0004'],
    bankAccountTest1: '12121234 - Cty TNHH VAN HAI - bankvanhai',
    usdReceiptBlocked: 'Post receipt USD hiện vẫn lỗi CORS/401',
  },
  vatInvoices: [
    {
      code: 'VAT-DRAFT-2612-0002',
      knownBug: 'BUG-VAT-01 (tỷ giá USD), BUG-VAT-03 (ngày VAT)',
    },
  ],
  /** Tỷ giá Selling USD ghi nhận trên TEST ngày 07/12/2026 */
  sellingRates0712: {
    morning: 26_180,
    updated: 26_230,
  },
  /** Quy tắc xử lý chênh lệch tỷ giá khi thu chéo tiền (Trinh duyệt 07/12 23:29) */
  overridePolicy: {
    defaultLocked: true,
    editableByRole: 'Accountant',
    requireReason: true,
    allowedStatus: 'Draft',
    maxVariancePercent: 2,
    auditLogged: true,
    approved: true,
    approvedAt: '2026-12-07 23:29',
  },
} as const;
