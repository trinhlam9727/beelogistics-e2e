/**
 * GĐ4.4: Sinh rules/permissions.xlsx (Ma trận phân quyền vai trò x Màn hình x Thao tác)
 * Chạy: npm run permissions:export && npm run lint-permissions
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import writeXlsxFile, { type Row } from 'write-excel-file/node';

const HEADERS = [
  'ID', 'Module', 'Screen', 'Url', 'ActionLabel', 'Role', 'Allowed', 'RuleRef', 'BugID', 'Note', 'Auto',
];

const head = (cols: string[]): Row =>
  cols.map((value) => ({ value, fontWeight: 'bold' as const, backgroundColor: '#1F4E78', textColor: '#FFFFFF' }));

async function main() {
  const out = path.resolve('rules/permissions.xlsx');
  fs.mkdirSync(path.dirname(out), { recursive: true });

  const rules = [
    {
      id: 'PERM-001',
      mod: 'Quotation',
      screen: 'Quotation Create',
      url: '/rate-cost-management/quotation-management/create',
      action: 'Submit Quotation Margin',
      role: 'pricing',
      allowed: 'No',
      ref: 'DEC-0512-MARGIN',
      bug: 'BUG-QUO-02',
      note: '[Auto: Yes] Pricing không được tự duyệt margin của chính mình',
      auto: 'Yes',
    },
    {
      id: 'PERM-002',
      mod: 'Quotation',
      screen: 'Approval Management',
      url: '/rate-cost-management/approval-management',
      action: 'Approve Margin',
      role: 'manager',
      allowed: 'Yes',
      ref: 'DEC-0512-MARGIN',
      bug: '',
      note: '[Auto: Yes] Manager có quyền duyệt Margin vượt hạn mức',
      auto: 'Yes',
    },
    {
      id: 'PERM-003',
      mod: 'Billing',
      screen: 'AR Invoice Create',
      url: '/accounting/ar-invoice/create',
      action: 'Issue AR Invoice',
      role: 'sales',
      allowed: 'No',
      ref: 'RBAC-BILLING',
      bug: 'BUG-INV-01',
      note: '[Auto: Yes] Sales không được phát hành AR Invoice trực tiếp',
      auto: 'Yes',
    },
    {
      id: 'PERM-004',
      mod: 'Billing',
      screen: 'AR Invoice Create',
      url: '/accounting/ar-invoice/create',
      action: 'Issue AR Invoice',
      role: 'ops',
      allowed: 'Yes',
      ref: 'RBAC-BILLING',
      bug: '',
      note: '[Auto: Yes] Ops/Billing được tạo và issue AR Invoice',
      auto: 'Yes',
    },
    {
      id: 'PERM-005',
      mod: 'Document',
      screen: 'Pending Document Approval',
      url: '/document/pending-approve-management',
      action: 'Approve Document',
      role: 'pricing',
      allowed: 'No',
      ref: 'RBAC-DOC',
      bug: '',
      note: '[Auto: Yes] Pricing không có quyền duyệt Document nghiệp vụ',
      auto: 'Yes',
    },
    {
      id: 'PERM-006',
      mod: 'Document',
      screen: 'Pending Document Approval',
      url: '/document/pending-approve-management',
      action: 'Approve Document',
      role: 'manager',
      allowed: 'Yes',
      ref: 'RBAC-DOC',
      bug: '',
      note: '[Auto: Yes] Manager duyệt được Pending Document',
      auto: 'Yes',
    },
    {
      id: 'PERM-007',
      mod: 'Tariff',
      screen: 'Tariff Create',
      url: '/rate-cost-management/tariff-management/create-tariff',
      action: 'Create Tariff',
      role: 'pricing',
      allowed: 'Yes',
      ref: 'RBAC-TARIFF',
      bug: '',
      note: '[Auto: Yes] Pricing quản lý và tạo Tariff',
      auto: 'Yes',
    },
    {
      id: 'PERM-008',
      mod: 'Tariff',
      screen: 'Tariff Create',
      url: '/rate-cost-management/tariff-management/create-tariff',
      action: 'Create Tariff',
      role: 'sales',
      allowed: 'No',
      ref: 'RBAC-TARIFF',
      bug: '',
      note: '[Auto: Yes] Sales không có quyền quản lý Tariff',
      auto: 'Yes',
    },
  ];

  const rows: Row[] = [
    head(HEADERS),
    ...rules.map((r) => [
      { value: r.id },
      { value: r.mod },
      { value: r.screen },
      { value: r.url },
      { value: r.action },
      { value: r.role },
      { value: r.allowed },
      { value: r.ref },
      { value: r.bug },
      { value: r.note },
      { value: r.auto },
    ]),
  ];

  await writeXlsxFile([
    {
      sheet: 'PermissionsMatrix',
      data: rows,
      columns: [12, 14, 28, 42, 28, 12, 10, 16, 14, 42, 10].map((width) => ({ width })),
    },
  ]).toFile(out);

  console.log(`Đã xuất ${rules.length} quy tắc phân quyền → ${path.relative(process.cwd(), out)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
