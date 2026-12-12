/**
 * Sinh rules/state-machine.xlsx từ test-data/status-matrix.ts và bảng Cascade GĐ2.4.
 * Chạy: npm run rules:export
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import writeXlsxFile, { type Row } from 'write-excel-file/node';
import { INQUIRY_QUOTATION_MAPPING, ST_CASES } from '../test-data/status-matrix';

const head = (cols: string[]): Row =>
  cols.map((value) => ({ value, fontWeight: 'bold' as const, backgroundColor: '#1F4E78', textColor: '#FFFFFF' }));

function inferRuleType(id: string, expected: string): 'valid' | 'forbidden' | 'cascade' {
  if (/bị chặn|không sửa|tắt|chặn/i.test(expected) || ['ST-CSL-03', 'ST-CSL-06', 'ST-CSL-07', 'ST-CSL-08', 'ST-SHP-04', 'ST-SHP-06'].includes(id)) {
    return 'forbidden';
  }
  if (/milestone|Job|Stage|detach|ATD/i.test(expected)) return 'cascade';
  return 'valid';
}

async function main() {
  const out = path.resolve('rules/state-machine.xlsx');
  fs.mkdirSync(path.dirname(out), { recursive: true });

  const stRows: Row[] = [
    head(['ID', 'Entity', 'From', 'Action', 'Expected', 'Outcome0412', 'BugID', 'RuleType', 'Auto']),
    ...ST_CASES.map((c) => {
      const auto = c.outcome0412 === 'PASS' || c.outcome0412 === 'FAIL' ? 'Yes' : 'No';
      return [
        { value: c.id },
        { value: c.entity },
        { value: c.from },
        { value: c.action },
        { value: c.expected },
        { value: c.outcome0412 },
        { value: c.bugId ?? '' },
        { value: inferRuleType(c.id, c.expected) },
        { value: auto },
      ];
    }),
  ];

  // Bảng 2.4 từ docs/automation-plan/02-chi-tiet-giai-doan.md
  const cscSourceRows = [
    {
      id: 'TC-CSC-001',
      object: 'Order',
      from: 'Ready (có BC Draft)',
      action: 'Cancel Order',
      expectedTo: 'CANCELLED',
      cascadeExpected: 'BC -> CANCELLED',
      source: 'Xuân 23/11',
      ruleRef: 'BR-ORD-04',
      bugId: '',
      auto: 'No',
    },
    {
      id: 'TC-CSC-002',
      object: 'BC',
      from: 'CONFIRMED',
      action: 'Cancel BC',
      expectedTo: 'CANCELLED',
      cascadeExpected: 'Order -> REJECTED',
      source: 'Xuân 23/11',
      ruleRef: 'BR-BKG-06',
      bugId: '',
      auto: 'No',
    },
    {
      id: 'TC-CSC-003',
      object: 'BC (Split A, B)',
      from: 'CONFIRMED',
      action: 'Cancel BC B',
      expectedTo: 'CANCELLED',
      cascadeExpected: 'BC A và Order giữ nguyên',
      source: 'Trinh 05/12',
      ruleRef: 'BR-BKG-06',
      bugId: '',
      auto: 'No',
    },
    {
      id: 'TC-CSC-004',
      object: 'BC (Split cuối)',
      from: 'CONFIRMED',
      action: 'Cancel BC cuối cùng',
      expectedTo: 'CANCELLED',
      cascadeExpected: 'Order -> DRAFT / REJECTED',
      source: 'Trinh 05/12',
      ruleRef: 'BR-BKG-06',
      bugId: '',
      auto: 'No',
    },
    {
      id: 'TC-CSC-005',
      object: 'Order 002 (Merge C + D -> E)',
      from: 'READY',
      action: 'Cancel Order 002',
      expectedTo: 'CANCELLED',
      cascadeExpected: 'BC E -> CANCELLED, Order 003 -> DRAFT',
      source: 'Trinh 05/12',
      ruleRef: 'BR-BKG-07',
      bugId: '',
      auto: 'No',
    },
    {
      id: 'TC-CSC-006',
      object: 'Consol Batch (Split/Merge)',
      from: 'OPEN',
      action: 'Cancel Consol Batch',
      expectedTo: 'CANCELLED',
      cascadeExpected: 'Không lan sang Order, BC, batch khác',
      source: 'Trinh 04/12',
      ruleRef: 'BR-CSL-07',
      bugId: 'BUG-CSL-01',
      auto: 'Yes',
    },
  ];

  const cscRows: Row[] = [
    head(['ID', 'Object', 'From', 'Action', 'ExpectedTo', 'CascadeExpected', 'Source', 'RuleRef', 'BugID', 'Auto']),
    ...cscSourceRows.map((r) => [
      { value: r.id },
      { value: r.object },
      { value: r.from },
      { value: r.action },
      { value: r.expectedTo },
      { value: r.cascadeExpected },
      { value: r.source },
      { value: r.ruleRef },
      { value: r.bugId },
      { value: r.auto },
    ]),
  ];

  const iqRows: Row[] = [
    head(['ID', 'Seq', 'Event', 'QuotationStageStatus', 'ExpectedInquiry', 'AppTodayInquiry', 'Settled', 'BugID', 'BaID', 'Auto']),
    ...INQUIRY_QUOTATION_MAPPING.map((r) => {
      const auto = r.settled ? 'Yes' : 'No';
      return [
        { value: `TC-IQ-${String(r.seq).padStart(2, '0')}` },
        { value: r.seq },
        { value: r.event },
        { value: r.quotationStageStatus },
        { value: r.expectedInquiry },
        { value: r.appTodayInquiry },
        { value: r.settled ? 'Yes' : 'No' },
        { value: (r.bugIds ?? []).join(', ') },
        { value: (r.baIds ?? []).join(', ') },
        { value: auto },
      ];
    }),
  ];

  await writeXlsxFile([
    { sheet: 'StatusTransitions', data: stRows, columns: [14, 14, 18, 36, 44, 14, 14, 12, 8].map((width) => ({ width })) },
    { sheet: 'OrderBCCascade', data: cscRows, columns: [14, 24, 20, 24, 16, 36, 16, 14, 14, 8].map((width) => ({ width })) },
    { sheet: 'InquiryQuotation', data: iqRows, columns: [12, 8, 38, 34, 40, 32, 10, 20, 14, 8].map((width) => ({ width })) },
  ]).toFile(out);

  console.log(
    `Đã xuất ${stRows.length - 1} StatusTransitions, ${cscRows.length - 1} OrderBCCascade, ${iqRows.length - 1} InquiryQuotation → ${path.relative(process.cwd(), out)}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
