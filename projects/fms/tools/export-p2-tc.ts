/**
 * GĐ4.5: Sinh specs/P2-Doc-Rate-Admin-Keyword.xlsx (Document Workspace, Pending Document Approval, Cost Search, Cargo Acceptance Rule Config)
 * Chạy: npm run p2:export && npm run lint-tc specs/P2-Doc-Rate-Admin-Keyword.xlsx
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
  const out = path.resolve('.runner/export/P2-Doc-Rate-Admin-Keyword.xlsx');
  fs.mkdirSync(path.dirname(out), { recursive: true });

  const cases = [
    {
      id: 'TC-DOC-P2-01',
      fn: 'Document Workspace',
      cat: 'UI Validation',
      kind: 'Positive',
      summary: 'Mở màn Document Workspace kiểm tra bộ lọc, nút hành động và cột bảng',
      role: 'Ops',
      sev: 'Medium',
      pri: 'P2',
      req: 'DOC-01',
      pre: 'Đăng nhập ops, mở Document Workspace (/document/doc-management)',
      steps: [
        '1. Mở | màn hình | Document Workspace',
        '2. Kiểm tra | nút | | Search; Upload Document; View Detail; Submit Approval',
        '3. Kiểm tra | cột | | Document Code; Status',
      ].join('\n'),
      input: '-',
      expected: 'Hiển thị đầy đủ bộ lọc, nút thao tác và cột bảng quản lý tài liệu.',
      status: 'Ready',
      note: '[Auto: Yes] Kiểm smoke giao diện Document Workspace',
      bug: '',
    },
    {
      id: 'TC-DOC-P2-02',
      fn: 'Pending Document Approval',
      cat: 'Approval',
      kind: 'Positive',
      summary: 'Mở màn Pending Document Approval kiểm tra phê duyệt tài liệu',
      role: 'Manager',
      sev: 'High',
      pri: 'P1',
      req: 'DOC-02',
      pre: 'Đăng nhập manager, mở Pending Document Approval (/document/pending-approve-management)',
      steps: [
        '1. Mở | màn hình | Pending Document Approval',
        '2. Kiểm tra | nút | | Search; Approve; Reject',
        '3. Kiểm tra | cột | | Document Code; Status',
      ].join('\n'),
      input: '-',
      expected: 'Hiển thị danh sách tài liệu chờ duyệt và nút Approve/Reject.',
      status: 'Ready',
      note: '[Auto: Yes] Kiểm tra màn hình chờ duyệt tài liệu',
      bug: '',
    },
    {
      id: 'TC-RAT-P2-01',
      fn: 'Cost Search',
      cat: 'Rate & Cost',
      kind: 'Positive',
      summary: 'Tra cứu Cost Search theo dịch vụ Freight',
      role: 'Pricing',
      sev: 'Medium',
      pri: 'P2',
      req: 'RAT-01',
      pre: 'Đăng nhập pricing, mở Cost Search (/rate-cost-management/rate-management)',
      steps: [
        '1. Mở | màn hình | Cost Search',
        '2. Chọn | dropdown | Service | Freight',
        '3. Bấm | nút | Search',
        '4. Kiểm tra | cột | | Rate Code; Carrier',
      ].join('\n'),
      input: 'Service = Freight',
      expected: 'Hiển thị danh sách biểu cước chi phí Freight tương ứng.',
      status: 'Ready',
      note: '[Auto: Yes] Kiểm tra tra cứu chi phí Rate & Cost',
      bug: '',
    },
    {
      id: 'TC-ADM-P2-01',
      fn: 'Cargo Acceptance Rule Config',
      cat: 'System Admin',
      kind: 'Positive',
      summary: 'Cấu hình quy tắc Cargo Acceptance cho dịch vụ Air',
      role: 'Manager',
      sev: 'Medium',
      pri: 'P2',
      req: 'ADM-01',
      pre: 'Đăng nhập manager, mở Cargo Acceptance Rule Config (/sale-management/cargo-acceptance)',
      steps: [
        '1. Mở | màn hình | Cargo Acceptance Rule Config',
        '2. Chọn | dropdown | Service | Air',
        '3. Bấm | nút | Search',
        '4. Kiểm tra | cột | | Rule Code; Status',
      ].join('\n'),
      input: 'Service = Air',
      expected: 'Hiển thị cấu hình quy tắc chấp nhận hàng không (Air).',
      status: 'Ready',
      note: '[Auto: Yes] Kiểm tra màn hình cấu hình Cargo Acceptance',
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
      sheet: 'TC-P2',
      data: rows,
      columns: [6, 16, 18, 16, 12, 42, 10, 10, 10, 12, 32, 52, 28, 36, 12, 38, 14].map((width) => ({ width })),
    },
  ]).toFile(out);

  console.log(`Đã xuất ${cases.length} TC P2 keyword → ${path.relative(process.cwd(), out)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
