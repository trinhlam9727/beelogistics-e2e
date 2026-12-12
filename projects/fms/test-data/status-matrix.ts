/**
 * Ma trận trạng thái & quy tắc chuyển trạng thái (đồng bộ docs/automation-plan/03-dau-vao-automation.md, 07/12/2026).
 * Dùng làm nguồn dữ liệu duy nhất cho bộ kiểm tra Trạng thái & Cascade (P1).
 */

export interface EntityLifecycleSpec {
  entity: string;
  statuses: readonly string[];
  stages?: readonly string[];
  transitions: readonly {
    from: string;
    action: string;
    to: string;
    rule: string;
    knownBug?: { bugId: string; actualBehavior: string };
  }[];
  cascadeRules: readonly string[];
}

export const STATUS_MATRIX: EntityLifecycleSpec[] = [
  {
    entity: 'Inquiry & Quotation',
    statuses: ['NEW', 'REVIEWING', 'PRICING', 'QUOTING', 'WON', 'LOST', 'REJECTED', 'CANCELLED'],
    stages: ['Inquiry', 'Reviewing', 'Pricing Preparation', 'Quoting', 'Negotiation'],
    transitions: [
      {
        from: 'Reviewing / ACCEPTED',
        action: 'Tạo Quotation từ Inquiry (quotation/create-by-inq)',
        to: 'PRICING / Pricing Preparation / COST_REQUESTED (Quotation NEW / DRAFT)',
        rule: 'Sau khi Inquiry ACCEPTED, sự kiện Quotation tự đẩy đủ 3 lớp Inquiry status / Stage / Status chi tiết; ghi dòng ở tab Processing',
        knownBug: {
          bugId: 'BUG-IQ-01 / BUG-IQ-04',
          actualBehavior: 'Stage giữ Reviewing, inquiry_status lưu PRICING (mất status chi tiết); tab Processing thiếu Accept và Create Quotation',
        },
      },
      {
        from: 'Inquiry / NEW',
        action: 'Bấm Create Quotation trên Inquiry chưa duyệt',
        to: 'Bị chặn (nút nên tắt, không tạo dữ liệu)',
        rule: 'Chỉ Inquiry Reviewing/ACCEPTED mới được tạo Quotation',
        knownBug: {
          bugId: 'BUG-IQ-05',
          actualBehavior: 'Nút Create Quotation vẫn bật ở UI; server chặn bằng thông báo lỗi',
        },
      },
      {
        from: 'QUOTING / Negotiation / NEGOTIATING (Quotation NEGOTIATION / ACCEPTED)',
        action: 'Tạo Shipment đầu tiên từ Order của Quotation',
        to: 'WON / Negotiation / WON (Quotation CLOSED / WON)',
        rule: 'Quotation và Inquiry chuyển WON khi Shipment đầu tiên được tạo (Trinh chốt 07/12); Order chưa có Shipment giữ ACCEPTED / NEGOTIATING; không có stage Closed cho Inquiry',
        knownBug: {
          bugId: 'BUG-IQ-02 / BUG-IQ-03',
          actualBehavior: 'Quotation vẫn ACCEPTED (57 Order có Shipment) và Inquiry kẹt Reviewing/PRICING',
        },
      },
      {
        from: 'NEW, REVIEWING, PRICING, QUOTING',
        action: 'Cancel Inquiry',
        to: 'CANCELLED / giữ stage lúc hủy / CANCELLED',
        rule: 'Cancel Inquiry nằm trong phạm vi (BA-07 đã chốt); Delete chỉ khi NEW; Quotation đang mở chờ BA-10',
        knownBug: {
          bugId: 'BUG-IQ-06',
          actualBehavior: 'Master INQUIRY_STATUS trên TEST thiếu CANCELLED (và FAIL của Sheet2)',
        },
      },
    ],
    cascadeRules: [
      'Inquiry có 3 lớp: Inquiry status → Stage → Status chi tiết; không có stage Closed (BA-02 đã chốt).',
      'Khi một Inquiry có nhiều Quotation: lấy trạng thái Quotation đang mở đi xa nhất; chỉ cần 1 Quotation WON → Inquiry WON; Inquiry chỉ LOST khi mọi Quotation đã đóng và không cái nào WON.',
      'Nguồn chi tiết: docs/qa-release-0812/mapping-stage-inquiry-quotation.md → rules/state-machine.xlsx (TC-IQ).',
    ],
  },
  {
    entity: 'Order & Booking Confirm',
    statuses: ['DRAFT', 'SUBMITTED', 'READY', 'CONFIRMED', 'CANCELLED', 'REJECTED'],
    transitions: [
      { from: 'SUBMITTED', action: 'Receive Order', to: 'READY', rule: 'BR-ORD-02; không tự sinh BC (chốt 04/12)' },
      { from: 'READY (Order) + DRAFT (BC)', action: 'Confirm BC', to: 'CONFIRMED', rule: 'BR-BKG-01: BC và Order cùng chuyển CONFIRMED' },
      { from: 'READY / CONFIRMED (chưa có Shipment)', action: 'Cancel / Reject Order', to: 'CANCELLED / REJECTED', rule: 'BR-ORD-04: kéo BC sang CANCELLED' },
      { from: 'CONFIRMED', action: 'Cancel BC', to: 'CANCELLED', rule: 'BR-ORD-04 / BR-BKG-06/07: Order gốc (hoặc mọi Order gốc nếu Merge) chuyển REJECTED' },
    ],
    cascadeRules: [
      'Split BC: Cancel 1 BC con không hủy BC khác và Order; Cancel BC active cuối cùng → Order tự REJECTED (BR-BKG-06).',
      'Merge BC: Cancel BC Merge → mọi Order gốc chuyển REJECTED (BR-BKG-07).',
      'Booking confirm không có Reject, chỉ Cancel hoặc Revise (BR-BKG-05).',
    ],
  },
  {
    entity: 'Shipment',
    statuses: ['NEW', 'CANCELLED'],
    stages: ['CREATED', 'EXECUTING', 'DELIVERED', 'BILLING', 'CLOSED'],
    transitions: [
      {
        from: 'NEW',
        action: 'Cancel Shipment (nhập lý do)',
        to: 'CANCELLED',
        rule: 'Cancel cần lý do; Cancel detach Job và Job đó add được vào Shipment khác (Trinh chốt 07/12)',
        knownBug: { bugId: 'BUG-STS-08', actualBehavior: 'App chưa detach Job khi Cancel Shipment' },
      },
      {
        from: 'CREATED',
        action: 'Đi theo tiến độ Job',
        to: 'EXECUTING → DELIVERED → BILLING → CLOSED',
        rule: 'Stage đi theo tiến độ Job',
        knownBug: { bugId: 'BUG-STS-02', actualBehavior: 'Stage không tự chuyển trên TEST' },
      },
    ],
    cascadeRules: [
      'Convert BC → Shipment NEW, tự sinh Freight Job (BR-BKG-04).',
      'Cancel Shipment → detach Job để tái gắn vào Shipment khác (BUG-STS-08).',
    ],
  },
  {
    entity: 'Consol',
    statuses: ['DRAFT', 'SI_SUBMITTED', 'LOCKED', 'CLOSED'],
    transitions: [
      { from: 'DRAFT', action: 'Lock Consol', to: 'LOCKED', rule: 'Có bước SI_SUBMITTED trước khi LOCKED' },
      {
        from: 'LOCKED',
        action: 'Close Consol',
        to: 'CLOSED',
        rule: 'Close chỉ từ LOCKED (BR-CSL-03); LOCKED/CLOSED không được sửa',
        knownBug: { bugId: 'BUG-STS-01 / BUG-STS-07', actualBehavior: 'Close được từ DRAFT (BUG-STS-01); LOCKED/CLOSED vẫn sửa được (BUG-STS-07)' },
      },
    ],
    cascadeRules: [
      'Carrier Booking (/booking/carrier-booking) tạo riêng và gắn vào Consol sau khi có Consol (BUG-A8-09).',
    ],
  },
  {
    entity: 'Consol Batch',
    statuses: ['OPEN', 'EXPIRED', 'CONVERTED'],
    transitions: [
      { from: 'OPEN', action: 'Convert Batch', to: 'CONVERTED', rule: 'Convert từ OPEN (BR-CSL-02)' },
      {
        from: 'OPEN',
        action: 'Cancel Batch',
        to: 'CANCELLED',
        rule: 'Cancel có trong release; Cancel Batch không cascade (BR-CSL-07)',
        knownBug: { bugId: 'BUG-CSL-01', actualBehavior: 'Hiện thiếu Cancel trên Consol Batch' },
      },
    ],
    cascadeRules: [
      'Cancel Batch không cascade (BR-CSL-07).',
    ],
  },
  {
    entity: 'Freight Job',
    statuses: ['NEW'],
    transitions: [
      {
        from: 'NEW',
        action: 'Close / Reopen / Cancel',
        to: 'CLOSED / NEW / CANCELLED',
        rule: 'Close, Reopen, Cancel có trong release (Trinh chốt 07/12)',
        knownBug: { bugId: 'BUG-STS-04', actualBehavior: 'Hiện Job chỉ có NEW' },
      },
    ],
    cascadeRules: [],
  },
  {
    entity: 'Task',
    statuses: ['PENDING', 'COMPLETED'],
    transitions: [
      { from: 'PENDING', action: 'Complete Task', to: 'COMPLETED', rule: 'Deadline = ngày tạo + 2 ngày' },
      { from: 'COMPLETED', action: 'Reopen Task', to: 'PENDING', rule: 'PENDING ↔ COMPLETED' },
    ],
    cascadeRules: [],
  },
  {
    entity: 'Event',
    statuses: ['NEW', 'PENDING', 'COMPLETED'],
    transitions: [
      {
        from: 'NEW / PENDING',
        action: 'Complete Event',
        to: 'COMPLETED',
        rule: 'Milestone theo Event chính; COMPLETED không bắt buộc Event date (Trinh chốt 07/12, BUG-STS-05 đã loại)',
      },
    ],
    cascadeRules: [],
  },
  {
    entity: 'Tariff (P3)',
    statuses: ['DRAFT', 'INACTIVE', 'ACTIVE'],
    transitions: [
      {
        from: 'NEW',
        action: 'Create → Submit → Activate',
        to: 'INACTIVE → ACTIVE',
        rule: 'Thực tế TEST 07/12: Submit đi thẳng Inactive (chưa qua Pending duyệt); Activate chuyển Active',
      },
      {
        from: 'DRAFT',
        action: 'Edit → Submit',
        to: 'INACTIVE',
        rule: 'Draft mở Edit rồi Submit phải lưu/chuyển được sang Inactive/Pending',
        knownBug: {
          bugId: 'BUG-TRF-01 / BUG-TRF-02 / BUG-TRF-03',
          actualBehavior:
            'Edit Tariff Draft bị chặn ngầm do trường ẩn bắt buộc ratelines[].charge_type_code (BUG-TRF-01); Activate trực tiếp Draft báo "Tariff ID cannot publish." (BUG-TRF-02); filter Status mặc định Active nhưng list hiện tất cả (BUG-TRF-03). Giữ TF_2612_0006 làm bằng chứng, không sửa.',
        },
      },
    ],
    cascadeRules: [
      'Lưu ý dữ liệu TEST: giữ AUTO_TRF_ACT01 (TF_2612_0006) ở Draft làm bằng chứng; AUTO_TRF_ACT02 đã Deactivate để không lọt vào Suggest Rate.',
    ],
  },
];

export interface StatusTransitionCase {
  id: string;
  entity: 'Task' | 'Event' | 'Job' | 'Shipment' | 'Consol';
  from: string;
  action: string;
  expected: string;
  outcome0412: 'PASS' | 'FAIL' | 'NOTE' | 'REMOVED_BUG';
  bugId?: string;
}

/** 28 ca kiểm thử từ docs/qa-release-0812/ma-tran-chuyen-trang-thai.md */
export const ST_CASES: StatusTransitionCase[] = [
  { id: 'ST-TSK-01', entity: 'Task', from: '—', action: 'Mở Edit Task', expected: 'Chỉ có PENDING, COMPLETED (BR-JOB-09)', outcome0412: 'PASS' },
  { id: 'ST-TSK-02', entity: 'Task', from: 'PENDING', action: 'Chọn COMPLETED, Save', expected: 'COMPLETED, đếm Completed tăng', outcome0412: 'PASS' },
  { id: 'ST-TSK-03', entity: 'Task', from: 'COMPLETED', action: 'Chọn PENDING, Save', expected: 'Về PENDING', outcome0412: 'PASS' },
  { id: 'ST-TSK-04', entity: 'Task', from: '—', action: 'Deadline mặc định', expected: 'Ngày tạo + 2', outcome0412: 'PASS' },

  { id: 'ST-EVT-01', entity: 'Event', from: 'NEW', action: 'Booking confirmed → COMPLETED', expected: 'Event và milestone COMPLETED', outcome0412: 'PASS' },
  { id: 'ST-EVT-02', entity: 'Event', from: 'NEW', action: 'Event chính → COMPLETED có ngày', expected: 'Milestone COMPLETED, ghi ngày', outcome0412: 'PASS' },
  { id: 'ST-EVT-03', entity: 'Event', from: 'COMPLETED', action: 'Về NEW', expected: 'Event, milestone về NEW', outcome0412: 'PASS' },
  { id: 'ST-EVT-04', entity: 'Event', from: 'NEW', action: 'COMPLETED không nhập Event date', expected: 'Cho phép COMPLETED không bắt buộc Event date (Trinh chốt 07/12, BUG-STS-05 đã loại)', outcome0412: 'REMOVED_BUG' },
  { id: 'ST-EVT-05', entity: 'Event', from: 'COMPLETED', action: 'Về NEW, gửi event_date null', expected: 'Xóa ngày', outcome0412: 'FAIL', bugId: 'BUG-STS-06' },
  { id: 'ST-EVT-06', entity: 'Event', from: 'Arrival NEW', action: 'Hoàn thành Cargo delivered trước Arrival', expected: 'Chặn hoặc cảnh báo thứ tự (chưa có BR)', outcome0412: 'NOTE' },

  { id: 'ST-SHP-01', entity: 'Job', from: 'NEW', action: 'Hoàn thành Departure from POL (có ngày)', expected: 'ATD của Job = ngày thực tế', outcome0412: 'FAIL', bugId: 'BUG-STS-03' },
  { id: 'ST-SHP-02', entity: 'Job', from: 'NEW', action: 'Hoàn thành cả 5 milestone', expected: 'Job sang trạng thái giao hàng; Current milestone MS_DELIVERED', outcome0412: 'FAIL', bugId: 'BUG-STS-02' },
  { id: 'ST-JOB-01', entity: 'Job', from: 'Open', action: 'Close (thủ công, có confirm)', expected: 'Closed, read-only, phí tự Lock', outcome0412: 'FAIL', bugId: 'BUG-STS-04' },
  { id: 'ST-JOB-02', entity: 'Job', from: 'Closed', action: 'Reopen', expected: 'Về trạng thái trước', outcome0412: 'FAIL', bugId: 'BUG-STS-04' },
  { id: 'ST-JOB-03', entity: 'Job', from: 'Open', action: 'Cancel', expected: 'Cancelled, giữ lịch sử', outcome0412: 'FAIL', bugId: 'BUG-STS-04' },

  { id: 'ST-SHP-03', entity: 'Shipment', from: 'NEW / CREATED', action: 'Hoàn thành mọi milestone', expected: 'Stage chuyển EXECUTING → DELIVERED', outcome0412: 'FAIL', bugId: 'BUG-STS-02' },
  { id: 'ST-SHP-04', entity: 'Shipment', from: 'NEW', action: 'Cancel không nhập lý do', expected: 'Nút Confirm Cancel tắt', outcome0412: 'PASS' },
  { id: 'ST-SHP-05', entity: 'Shipment', from: 'NEW', action: 'Cancel có lý do (mã dùng 1 lần)', expected: 'CANCELLED, stage CLOSED, Job tự detach', outcome0412: 'FAIL', bugId: 'BUG-STS-08' },
  { id: 'ST-SHP-06', entity: 'Shipment', from: 'CANCELLED', action: 'Cancel lần hai', expected: 'Bị chặn (SHIPMENT-ALREADY-CANCELLED)', outcome0412: 'PASS' },

  { id: 'ST-CSL-01', entity: 'Consol', from: 'DRAFT', action: 'Lock (có confirm)', expected: 'LOCKED', outcome0412: 'PASS' },
  { id: 'ST-CSL-02', entity: 'Consol', from: 'LOCKED', action: 'Unlock', expected: 'DRAFT', outcome0412: 'PASS' },
  { id: 'ST-CSL-03', entity: 'Consol', from: 'LOCKED / DRAFT', action: 'Lock lần hai / Unlock khi DRAFT', expected: 'Bị chặn (INVALID_STATUS)', outcome0412: 'PASS' },
  { id: 'ST-CSL-04', entity: 'Consol', from: 'LOCKED', action: 'Nút trên lưới', expected: 'Edit tắt, Unlock bật, Close bật', outcome0412: 'FAIL', bugId: 'BUG-STS-01' },
  { id: 'ST-CSL-05', entity: 'Consol', from: 'LOCKED', action: 'Close (gọi API)', expected: 'CLOSED', outcome0412: 'FAIL', bugId: 'BUG-STS-01' },
  { id: 'ST-CSL-06', entity: 'Consol', from: 'DRAFT', action: 'Close Consol', expected: 'Bị chặn (phải Lock trước)', outcome0412: 'FAIL', bugId: 'BUG-STS-01' },
  { id: 'ST-CSL-07', entity: 'Consol', from: 'CLOSED', action: 'Lock / Unlock', expected: 'Bị chặn (INVALID_STATUS)', outcome0412: 'PASS' },
  { id: 'ST-CSL-08', entity: 'Consol', from: 'LOCKED, CLOSED', action: 'Mở thẳng /freight/consol/edit/<code>, sửa, Update', expected: 'Không sửa được', outcome0412: 'FAIL', bugId: 'BUG-STS-07' },
  { id: 'ST-CSL-09', entity: 'Consol', from: 'CLOSED', action: 'Nút Generate SI', expected: 'Tắt (chưa có BR)', outcome0412: 'NOTE' },
];

/** Thiết kế 3 lớp Inquiry status (file inquiry status.xlsx, Trinh 07/12) */
export interface InquiryLayerSpec {
  inquiryStatus: string;
  stage: string;
  detailStatuses: readonly string[];
  note?: string;
}

export const INQUIRY_3_LAYER_DESIGN: InquiryLayerSpec[] = [
  { inquiryStatus: 'NEW', stage: 'Inquiry', detailStatuses: ['NEW'] },
  { inquiryStatus: 'REVIEWING', stage: 'Reviewing', detailStatuses: ['REVIEWED', 'PENDING_INFO', 'ACCEPTED', 'RISK_REVIEW'] },
  {
    inquiryStatus: 'PRICING',
    stage: 'Pricing Preparation',
    detailStatuses: ['COST_REQUESTED', 'COST_PENDING', 'COST_RECEIVED', 'COST_UPDATED', 'PRICING_REJECTED', 'PRICING_ACCEPTED'],
  },
  { inquiryStatus: 'QUOTING', stage: 'Quoting', detailStatuses: ['APPROVAL_PENDING', 'APPROVED', 'QUOTED', 'APPROVAL_REJECTED'], note: 'Sheet2 thêm APPROVAL_REJECTED' },
  { inquiryStatus: 'QUOTING', stage: 'Negotiation', detailStatuses: ['NEGOTIATING', 'FAIL'], note: 'Sheet2 thêm FAIL' },
  { inquiryStatus: 'WON', stage: 'Negotiation', detailStatuses: ['WON'] },
  { inquiryStatus: 'LOST', stage: 'Quoting hoặc Negotiation', detailStatuses: ['LOST'] },
  { inquiryStatus: 'REJECTED', stage: 'Reviewing', detailStatuses: ['REJECTED'], note: 'Sheet1 thêm Quoting / APPROVAL_REJECTED' },
  { inquiryStatus: 'CANCELLED', stage: 'Stage lúc hủy', detailStatuses: ['CANCELLED'] },
];

/** Master data code-define đang khai báo trên TEST (07/12) */
export const TEST_CODE_DEFINE_MASTER: readonly { object: 'Inquiry' | 'Quotation'; stage: string; statuses: readonly string[] }[] = [
  { object: 'Inquiry', stage: 'Inquiry', statuses: ['NEW'] },
  { object: 'Inquiry', stage: 'Reviewing', statuses: ['REVIEWED', 'PENDING_INFO', 'ACCEPTED', 'REJECTED', 'RISK_REVIEW'] },
  { object: 'Inquiry', stage: 'PricingPreparation', statuses: ['COST_REQUESTED', 'COST_PENDING', 'COST_RECEIVED', 'COST_UPDATED', 'PRICING_REJECTED', 'PRICING_ACCEPTED'] },
  { object: 'Inquiry', stage: 'Quoting', statuses: ['APPROVAL_PENDING', 'APPROVED', 'APPROVAL_REJECTED', 'QUOTED'] },
  { object: 'Inquiry', stage: 'Negotiation', statuses: ['NEGOTIATING', 'WON', 'LOST'] },
  { object: 'Quotation', stage: 'NEW', statuses: ['DRAFT'] },
  { object: 'Quotation', stage: 'PRICING', statuses: ['COSTING', 'PRICING_PREPARE'] },
  { object: 'Quotation', stage: 'QUOTATION', statuses: ['QUOTING', 'QUOTED'] },
  { object: 'Quotation', stage: 'NEGOTIATION', statuses: ['NEGOTIATION', 'ACCEPTED'] },
  { object: 'Quotation', stage: 'CLOSED', statuses: ['WON', 'LOST', 'CUSTOMER_REJECT', 'EXPIRED'] },
];

/** 16 sự kiện mapping Inquiry ↔ Quotation từ docs/qa-release-0812/mapping-stage-inquiry-quotation.md */
export interface InquiryQuotationMappingRow {
  seq: number;
  event: string;
  quotationStageStatus: string;
  expectedInquiry: string;
  appTodayInquiry: string;
  settled: boolean;
  bugIds?: readonly string[];
  baIds?: readonly string[];
}

export const INQUIRY_QUOTATION_MAPPING: InquiryQuotationMappingRow[] = [
  { seq: 1, event: 'Tạo Quotation từ Inquiry ACCEPTED', quotationStageStatus: 'NEW / DRAFT', expectedInquiry: 'PRICING / Pricing Preparation / COST_REQUESTED', appTodayInquiry: 'Reviewing / PRICING', settled: true, bugIds: ['BUG-IQ-01', 'BUG-IQ-04'] },
  { seq: 2, event: 'Lưu Costing, đang chờ giá mua', quotationStageStatus: 'PRICING / COSTING', expectedInquiry: 'PRICING / Pricing Preparation / COST_PENDING', appTodayInquiry: 'Reviewing / PRICING', settled: true, bugIds: ['BUG-IQ-02'] },
  { seq: 3, event: 'Validate Costing + Send to Pricing', quotationStageStatus: 'PRICING / PRICING_PREPARE', expectedInquiry: 'PRICING / Pricing Preparation / COST_RECEIVED', appTodayInquiry: 'Reviewing / PRICING', settled: true, bugIds: ['BUG-IQ-02'] },
  { seq: 4, event: 'Send to Quoting, margin dưới ngưỡng, chờ duyệt', quotationStageStatus: 'PRICING / PRICING_PREPARE (Approval = Pending)', expectedInquiry: 'QUOTING / Quoting / APPROVAL_PENDING', appTodayInquiry: 'Reviewing / PRICING', settled: true, bugIds: ['BUG-IQ-02'] },
  { seq: 5, event: 'Quản lý từ chối giá', quotationStageStatus: 'PRICING / PRICING_PREPARE (Approval = Rejected)', expectedInquiry: 'QUOTING / Quoting / APPROVAL_REJECTED (Sheet2) hoặc REJECTED (Sheet1)', appTodayInquiry: 'Reviewing / PRICING', settled: false, bugIds: ['BUG-IQ-02'], baIds: ['BA-08'] },
  { seq: 6, event: 'Được duyệt, hoặc không cần duyệt', quotationStageStatus: 'QUOTATION / QUOTING', expectedInquiry: 'QUOTING / Quoting / APPROVED', appTodayInquiry: 'Reviewing / PRICING', settled: true, bugIds: ['BUG-IQ-02'] },
  { seq: 7, event: 'Confirm Quotation, Send to customer / Mark as sent', quotationStageStatus: 'QUOTATION / QUOTED', expectedInquiry: 'QUOTING / Quoting / QUOTED', appTodayInquiry: 'Reviewing / PRICING', settled: true, bugIds: ['BUG-IQ-02'] },
  { seq: 8, event: 'Khách phản hồi, đang đàm phán', quotationStageStatus: 'NEGOTIATION / NEGOTIATION', expectedInquiry: 'QUOTING / Negotiation / NEGOTIATING', appTodayInquiry: 'Reviewing / PRICING', settled: true, bugIds: ['BUG-IQ-02'] },
  { seq: 9, event: 'Khách Accept (Record Customer Response)', quotationStageStatus: 'NEGOTIATION / ACCEPTED', expectedInquiry: 'QUOTING / Negotiation / NEGOTIATING (chưa WON)', appTodayInquiry: 'Reviewing / PRICING', settled: true, bugIds: ['BUG-IQ-02'] },
  { seq: 10, event: 'Khách Request Adjustment hoặc Rework Pricing (version mới)', quotationStageStatus: 'PRICING / DRAFT, version + 1', expectedInquiry: 'PRICING / Pricing Preparation / COST_UPDATED', appTodayInquiry: 'Reviewing / PRICING', settled: true, bugIds: ['BUG-IQ-02'] },
  { seq: 11, event: 'Shipment đầu tiên được tạo từ Order của Quotation', quotationStageStatus: 'CLOSED / WON', expectedInquiry: 'WON / Negotiation / WON', appTodayInquiry: 'Quotation vẫn ACCEPTED; Inquiry Reviewing / PRICING', settled: true, bugIds: ['BUG-IQ-02', 'BUG-IQ-03'], baIds: ['BA-01'] },
  { seq: 12, event: 'Tạo thêm Shipment từ Quotation đã WON', quotationStageStatus: 'CLOSED / WON (giữ nguyên)', expectedInquiry: 'WON (giữ nguyên)', appTodayInquiry: 'chưa kiểm', settled: true },
  { seq: 13, event: 'Khách Reject', quotationStageStatus: 'CLOSED / CUSTOMER_REJECT', expectedInquiry: 'LOST / Negotiation / LOST', appTodayInquiry: 'chưa có dữ liệu Quotation có Inquiry', settled: true },
  { seq: 14, event: 'Sales đánh dấu Lost (chỉ khi Inquiry ở Quoting/QUOTED hoặc Negotiation/NEGOTIATING)', quotationStageStatus: 'CLOSED / LOST', expectedInquiry: 'LOST / giữ stage hiện tại (Quoting hoặc Negotiation) / LOST', appTodayInquiry: 'chưa có dữ liệu Quotation có Inquiry', settled: true },
  { seq: 15, event: 'Quá Validity Date, chưa có Shipment', quotationStageStatus: 'CLOSED / EXPIRED', expectedInquiry: 'Không tự đổi; chờ BA chốt', appTodayInquiry: 'Reviewing / PRICING', settled: false, bugIds: ['BUG-IQ-02'], baIds: ['BA-04'] },
  { seq: 16, event: 'Cancel Inquiry (từ NEW, REVIEWING, PRICING, QUOTING)', quotationStageStatus: 'Quotation đang mở: chờ BA-10', expectedInquiry: 'CANCELLED / giữ stage lúc hủy / CANCELLED', appTodayInquiry: 'chưa có CANCELLED trong master', settled: false, bugIds: ['BUG-IQ-06'], baIds: ['BA-07', 'BA-10'] },
];

export const MULTI_QUOTATION_RULES: readonly string[] = [
  'Inquiry lấy trạng thái của Quotation đang mở đi xa nhất theo thứ tự bảng mapping (dòng số lớn hơn thắng).',
  'Chỉ cần một Quotation WON thì Inquiry WON, và không lùi lại khi Quotation khác LOST hoặc EXPIRED.',
  'Inquiry chỉ LOST khi mọi Quotation của nó đã đóng và không có cái nào WON.',
  'Sau khi Inquiry đã WON, LOST hoặc CANCELLED thì không tạo thêm Quotation từ Inquiry đó.',
];

export const IQ_BUGS: readonly { id: string; severity: 'High' | 'Medium' | 'Low'; summary: string; evidence: string }[] = [
  { id: 'BUG-IQ-01', severity: 'High', summary: 'Tạo Quotation đưa Inquiry status về PRICING nhưng Stage vẫn Reviewing (đúng ra Pricing Preparation / COST_REQUESTED); master & filter thiếu PRICING.', evidence: 'INQ-2612-0021 → Q-2612-0068 (07/12)' },
  { id: 'BUG-IQ-02', severity: 'High', summary: 'Inquiry không đổi theo Quotation sau khi tạo (Quotation ACCEPTED, WON, EXPIRED đều giữ Inquiry ở Reviewing/PRICING).', evidence: 'Q-2610-0007 WON → INQ_2610_0001 Reviewing/PRICING; 37 Quotation ACCEPTED' },
  { id: 'BUG-IQ-03', severity: 'High', summary: 'Quotation không lên WON khi Order đã có Shipment (57 Order CONFIRMED có Shipment vẫn giữ Quotation ACCEPTED).', evidence: 'ORD_2612_0052 → SHP_2612_0043, Q-2612-0065 ACCEPTED' },
  { id: 'BUG-IQ-04', severity: 'Medium', summary: 'Tab Processing của Inquiry chỉ có dòng CREATE INQUIRY, không ghi Accept và Create Quotation.', evidence: 'INQ-2612-0021' },
  { id: 'BUG-IQ-05', severity: 'Low', summary: 'Nút Create Quotation vẫn bật với Inquiry NEW (server chặn); tạo từ Inquiry hợp lệ không có xác nhận.', evidence: 'INQ-2612-0042' },
  { id: 'BUG-IQ-06', severity: 'Medium', summary: 'Master INQUIRY_STATUS thiếu CANCELLED (và FAIL của Sheet2) dù Cancel Inquiry nằm trong phạm vi.', evidence: 'code-define INQUIRY_STATUS (07/12)' },
];

export const IQ_BA_QUESTIONS: readonly { id: string; status: 'OPEN' | 'SETTLED'; question: string }[] = [
  { id: 'BA-01', status: 'OPEN', question: 'Mốc WON là Shipment đầu tiên (Trinh 07/12) hay Order đầu tiên (A04 §6.10)? Nếu Shipment bị Cancel hết thì có lùi về ACCEPTED/NEGOTIATING không?' },
  { id: 'BA-02', status: 'SETTLED', question: 'Không có stage Closed; WON dưới Negotiation, LOST dưới Quoting hoặc Negotiation.' },
  { id: 'BA-03', status: 'SETTLED', question: 'PRICING là Inquiry status hợp lệ ở lớp trên; stage đi kèm là Pricing Preparation.' },
  { id: 'BA-04', status: 'OPEN', question: 'Quotation EXPIRED (không còn Quotation mở) thì Inquiry LOST hay giữ nguyên chờ Sales xử lý?' },
  { id: 'BA-05', status: 'OPEN', question: 'PRICING_REJECTED và PRICING_ACCEPTED của Inquiry phát sinh từ thao tác nào?' },
  { id: 'BA-06', status: 'OPEN', question: 'Sau khi có Quotation, Inquiry đã PRICING còn được sửa không và sửa có đẩy sang Quotation không?' },
  { id: 'BA-07', status: 'SETTLED', question: 'Cancel Inquiry nằm trong phạm vi, cho phép từ NEW, REVIEWING, PRICING, QUOTING.' },
  { id: 'BA-08', status: 'OPEN', question: 'APPROVAL_REJECTED thuộc QUOTING (Sheet2) hay REJECTED (Sheet1)?' },
  { id: 'BA-09', status: 'OPEN', question: 'Status FAIL (Sheet2, dưới Negotiation) phát sinh từ thao tác nào và khác LOST thế nào?' },
  { id: 'BA-10', status: 'OPEN', question: 'Cancel Inquiry khi còn Quotation đang mở thì chặn Cancel hay đóng Quotation kèm theo?' },
];

