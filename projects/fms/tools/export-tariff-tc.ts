/**
 * GĐ3.5: Sinh specs/Tariff-P2-Keyword.xlsx (17 cột chuẩn keyword handbook)
 * dựa trên hành vi thật ngày 07/12/2026 trong docs/bugs/ket-qua-tariff-0712.md.
 * Chạy: npm run tariff:export && npm run lint-tc specs/Tariff-P2-Keyword.xlsx
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import writeXlsxFile, { type Row } from 'write-excel-file/node';

const HEADERS = [
  'STT', 'TestcaseID', 'Function', 'Coverage Category', 'Case', 'Summary', 'Role', 'Severity', 'Priority',
  'Requirement Ref', 'Precondition', 'Test Steps', 'Input Data', 'Expected Results', 'Status', 'Note', 'BugID',
];

const head = (cols: string[]): Row =>
  cols.map((value) => ({ value, fontWeight: 'bold' as const, backgroundColor: '#1F4E78', textColor: '#FFFFFF' }));

async function main() {
  // Từ 12/12 file module trong specs/modules/ là nguồn chính (file 07 mục 8); script chỉ sinh bản tham khảo, không ghi đè file module
  const out = path.resolve('.runner/export/Tariff-P2-Keyword.xlsx');
  fs.mkdirSync(path.dirname(out), { recursive: true });

  const cases = [
    {
      id: 'TC-TRF-001',
      fn: 'Tariff Search',
      cat: 'UI Validation',
      kind: 'Positive',
      summary: 'Mở màn Tariff Search kiểm tra bộ lọc, nút hành động và cột bảng',
      role: 'Pricing',
      sev: 'Medium',
      pri: 'P2',
      req: 'TAR-01',
      pre: 'Đăng nhập test1 / Pricing, mở Tariff Search (/rate-cost-management/tariff-management)',
      steps: [
        '1. Mở | màn hình | Tariff Search',
        '2. Kiểm tra | nút | | Search; Create Tariff; Edit; View Detail; Activate; Deactivate; Clone; Delete',
        '3. Kiểm tra | cột | | Tariff Code; Tariff Name; Status',
      ].join('\n'),
      input: '-',
      expected: 'Hiển thị đầy đủ bộ lọc, nút hành động và cột bảng danh sách Tariff.',
      status: 'Ready',
      note: '[Auto: Yes] Kiểm smoke giao diện Tariff Search',
      bug: '',
    },
    {
      id: 'TC-TRF-002',
      fn: 'Tariff Search',
      cat: 'Filter',
      kind: 'Positive',
      summary: 'Lọc Tariff theo Status Active (theo dõi BUG-TRF-03)',
      role: 'Pricing',
      sev: 'Low',
      pri: 'P3',
      req: 'TAR-02',
      pre: 'Đăng nhập test1, có cả Tariff Active và Inactive trên TEST',
      steps: [
        '1. Mở | màn hình | Tariff Search',
        '2. Chọn | dropdown | Status | Active',
        '3. Bấm | nút | Search',
        '4. Kiểm tra | bảng | Result | chỉ có dòng Status là Active',
      ].join('\n'),
      input: 'Status = Active',
      expected: 'Bảng chỉ hiển thị các Tariff có Status = Active (đang dính BUG-TRF-03).',
      status: 'Bug-known',
      note: '[Auto: Yes] Bug-known BUG-TRF-03 (mặc định Active nhưng list hiện tất cả)',
      bug: 'BUG-TRF-03',
    },
    {
      id: 'TC-TRF-003',
      fn: 'Tariff Create',
      cat: 'Lifecycle',
      kind: 'Positive',
      summary: 'Tạo Tariff AUTO_TRF_* và Submit chuyển thẳng sang Inactive (không qua Pending)',
      role: 'Pricing',
      sev: 'High',
      pri: 'P1',
      req: 'TAR-03',
      pre: 'Đăng nhập test1, dùng dữ liệu tiền tố AUTO_TRF_',
      steps: [
        '1. Mở | màn hình | Tariff Create',
        '2. Nhập | input text | Tariff Name | AUTO_TRF_SUBMIT_01',
        '3. Chọn | dropdown | Tariff Type | Standard',
        '4. Nhập | input number | Rate | 50',
        '5. Chọn | dropdown | Currency | USD',
        '6. Bấm | nút | Submit',
        '7. Mở | màn hình | Tariff Search',
        '8. Kiểm tra | bảng | Result | chỉ có dòng Status là Inactive',
      ].join('\n'),
      input: 'Tariff Name = AUTO_TRF_SUBMIT_01; Rate = 50 USD; POD = GBSOU',
      expected: 'Submit thành công, Tariff có trạng thái Inactive (không tạo task Pending).',
      status: 'Ready',
      note: '[Auto: Yes] Luồng thật chốt 07/12: Create -> Submit -> Inactive',
      bug: '',
    },
    {
      id: 'TC-TRF-004',
      fn: 'Tariff Activate',
      cat: 'Lifecycle',
      kind: 'Positive',
      summary: 'Activate Tariff Inactive AUTO_TRF_* thành Active rồi Deactivate ngay để không ảnh hưởng Suggest Rate',
      role: 'Pricing',
      sev: 'High',
      pri: 'P1',
      req: 'TAR-04',
      pre: 'Có Tariff AUTO_TRF_ACT02 ở trạng thái Inactive',
      steps: [
        '1. Mở | màn hình | Tariff Search',
        '2. Nhập | input text | Tariff Name | AUTO_TRF_ACT02',
        '3. Bấm | nút | Search',
        '4. Tick | checkbox | Select row | dòng Tariff Code = AUTO_TRF_ACT02',
        '5. Bấm | nút | Activate',
        '6. Kiểm tra | hiển thị | | Active',
        '7. Bấm | nút | Deactivate',
        '8. Kiểm tra | hiển thị | | Inactive',
      ].join('\n'),
      input: 'Tariff = AUTO_TRF_ACT02',
      expected: 'Activate chuyển Active và Deactivate đưa lại về Inactive để bảo vệ Suggest Rate.',
      status: 'Ready',
      note: '[Auto: Yes] Luôn Deactivate dữ liệu AUTO_TRF_* sau khi test',
      bug: '',
    },
    {
      id: 'TC-TRF-005',
      fn: 'Tariff Edit',
      cat: 'Negative',
      kind: 'Bug',
      summary: 'Tariff lưu Draft mở Edit rồi bấm Submit bị chặn ngầm (BUG-TRF-01)',
      role: 'Pricing',
      sev: 'High',
      pri: 'P1',
      req: 'TAR-05',
      pre: 'Có Tariff Draft AUTO_TRF_ACT01 (TF_2612_0006)',
      steps: [
        '1. Mở | màn hình | Tariff Search',
        '2. Nhập | input text | Tariff Name | AUTO_TRF_ACT01',
        '3. Bấm | nút | Search',
        '4. Bấm | nút | Edit',
        '5. Bấm | nút | Submit',
        '6. Kiểm tra | hiển thị | | Inactive',
      ].join('\n'),
      input: 'Tariff = AUTO_TRF_ACT01 (Draft)',
      expected: 'Submit được Draft từ màn Edit mà không bị chặn ngầm ratelines[].charge_type_code.',
      status: 'Bug-known',
      note: '[Auto: No] Giữ AUTO_TRF_ACT01 làm bằng chứng BUG-TRF-01; không tự sửa Draft này',
      bug: 'BUG-TRF-01',
    },
    {
      id: 'TC-TRF-006',
      fn: 'Tariff Activate',
      cat: 'Negative',
      kind: 'Bug',
      summary: 'Activate trực tiếp Tariff Draft báo lỗi "Tariff ID cannot publish." (BUG-TRF-02)',
      role: 'Pricing',
      sev: 'Medium',
      pri: 'P2',
      req: 'TAR-06',
      pre: 'Có Tariff Draft AUTO_TRF_ACT01',
      steps: [
        '1. Mở | màn hình | Tariff Search',
        '2. Nhập | input text | Tariff Name | AUTO_TRF_ACT01',
        '3. Bấm | nút | Search',
        '4. Tick | checkbox | Select row | dòng Tariff Code = AUTO_TRF_ACT01',
        '5. Bấm | nút | Activate',
        '6. Kiểm tra | hiển thị | | Tariff ID cannot publish.',
      ].join('\n'),
      input: 'Tariff = AUTO_TRF_ACT01 (Draft)',
      expected: 'Thông báo rõ ràng cho người dùng lý do không thể Activate từ Draft.',
      status: 'Bug-known',
      note: '[Auto: No] Bug-known BUG-TRF-02; chờ dev sửa thông báo/luồng Draft',
      bug: 'BUG-TRF-02',
    },
    {
      id: 'TC-TRF-007',
      fn: 'Tariff Clone',
      cat: 'Positive',
      kind: 'Positive',
      summary: 'Clone Tariff AUTO_TRF_* tạo bản nháp mới không ghi đè bản gốc',
      role: 'Pricing',
      sev: 'Medium',
      pri: 'P2',
      req: 'TAR-07',
      pre: 'Có Tariff AUTO_TRF_ACT02 ở trạng thái Inactive',
      steps: [
        '1. Mở | màn hình | Tariff Search',
        '2. Nhập | input text | Tariff Name | AUTO_TRF_ACT02',
        '3. Bấm | nút | Search',
        '4. Tick | checkbox | Select row | dòng Tariff Code = AUTO_TRF_ACT02',
        '5. Bấm | nút | Clone',
        '6. Kiểm tra | nút | | Submit',
      ].join('\n'),
      input: 'Tariff = AUTO_TRF_ACT02',
      expected: 'Mở màn tạo mới đã điền sẵn thông tin bản sao từ Tariff gốc.',
      status: 'Ready',
      note: '[Auto: Yes] Clone kiểm tra nhanh cấu trúc dòng phí',
      bug: '',
    },
    {
      id: 'TC-TRF-008',
      fn: 'Tariff Cleanup',
      cat: 'Cleanup',
      kind: 'Positive',
      summary: 'Xác nhận Tariff AUTO_TRF_* sau Deactivate không còn Active trên màn danh sách',
      role: 'Pricing',
      sev: 'Medium',
      pri: 'P2',
      req: 'TAR-08',
      pre: 'Tariff AUTO_TRF_SUBMIT_01 đã Deactivate',
      steps: [
        '1. Mở | màn hình | Tariff Search',
        '2. Nhập | input text | Tariff Name | AUTO_TRF_SUBMIT_01',
        '3. Chọn | dropdown | Status | Inactive',
        '4. Bấm | nút | Search',
        '5. Kiểm tra | bảng | Result | chỉ có dòng Status là Inactive',
      ].join('\n'),
      input: 'Tariff = AUTO_TRF_SUBMIT_01; Status = Inactive',
      expected: 'Tariff test nằm ở Inactive, sạch khỏi Suggest Rate.',
      status: 'Ready',
      note: '[Auto: Yes] Bảo vệ Suggest Rate sau khi chạy Tariff automation',
      bug: '',
    },
  ];

  const rows: Row[] = [
    head(HEADERS),
    ...cases.map((c, idx) => [
      { value: idx + 1 },
      { value: c.id },
      { value: c.fn },
      { value: c.cat },
      { value: c.kind },
      { value: c.summary },
      { value: c.role },
      { value: c.sev },
      { value: c.pri },
      { value: c.req },
      { value: c.pre },
      { value: c.steps },
      { value: c.input },
      { value: c.expected },
      { value: c.status },
      { value: c.note },
      { value: c.bug },
    ]),
  ];

  await writeXlsxFile([
    {
      sheet: 'TC-Tariff',
      data: rows,
      columns: [6, 14, 16, 16, 12, 42, 10, 10, 10, 12, 32, 52, 28, 36, 12, 38, 14].map((width) => ({ width })),
    },
  ]).toFile(out);

  console.log(`Đã xuất ${cases.length} TC Tariff keyword → ${path.relative(process.cwd(), out)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
