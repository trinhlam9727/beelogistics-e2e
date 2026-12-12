/**
 * Kiểm tra hợp lệ rules/permissions.xlsx.
 * Chạy: npm run lint-permissions
 */
import * as fs from 'node:fs';
import { loadPermissions } from '../runner/rules/permissions';

const BUG_RE = /^BUG-[A-Z0-9-]+$/;
const VALID_ROLES = new Set(['ops', 'sales', 'pricing', 'test1', 'manager']);

async function main() {
  const file = process.argv[2] ?? 'rules/permissions.xlsx';
  if (!fs.existsSync(file)) {
    console.error(`Không thấy file permissions: ${file}`);
    process.exit(1);
  }

  const bundle = await loadPermissions(file);
  const errors: string[] = [];
  const seenIds = new Set<string>();

  for (const r of bundle.permissions) {
    if (!r.id) errors.push(`[PermissionsMatrix] Thiếu ID`);
    else if (seenIds.has(r.id)) errors.push(`[PermissionsMatrix] Trùng ID "${r.id}"`);
    else seenIds.add(r.id);

    if (!r.module) errors.push(`[PermissionsMatrix:${r.id}] Thiếu Module`);
    if (!r.screen) errors.push(`[PermissionsMatrix:${r.id}] Thiếu Screen`);
    if (!r.url.startsWith('/')) errors.push(`[PermissionsMatrix:${r.id}] Url phải bắt đầu bằng '/' ("${r.url}")`);
    if (!VALID_ROLES.has(r.role)) errors.push(`[PermissionsMatrix:${r.id}] Role không hợp lệ: "${r.role}"`);
    if (!['Yes', 'No'].includes(r.allowed ? 'Yes' : 'No') && r.allowed !== true && r.allowed !== false) {
      errors.push(`[PermissionsMatrix:${r.id}] Allowed phải là Yes hoặc No`);
    }
    if (r.bugId) {
      for (const b of r.bugId.split(',').map((x) => x.trim()).filter(Boolean)) {
        if (!BUG_RE.test(b)) errors.push(`[PermissionsMatrix:${r.id}] BugID sai định dạng "${b}"`);
      }
    }
  }

  if (errors.length > 0) {
    console.error(`Lint permissions thất bại (${errors.length} lỗi):`);
    for (const e of errors) console.error('  ✗ ' + e);
    process.exit(1);
  }

  const autoCount = bundle.permissions.filter((x) => x.auto).length;
  console.log(`Lint permissions OK (${file}): ${bundle.permissions.length} rules (${autoCount} Auto).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
