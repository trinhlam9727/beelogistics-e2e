import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Suite } from './store';

/**
 * U.5 – Chế độ người mới (mặc định) và chế độ nâng cao. Lưu riêng từng máy ở .runner/workbench-settings.json (không lên Git).
 * Người mới: chỉ chạy suite chỉ đọc; chỉ sửa testcase trong specs/modules/ và specs/workbench/, file gốc chỉ xem.
 */

export type WorkbenchMode = 'nguoi-moi' | 'nang-cao';
const FILE = path.join(process.cwd(), '.runner', 'workbench-settings.json');

/** Spec chỉ mở màn hình và đọc dữ liệu (không tạo, không đổi trạng thái trên TEST) */
export const READ_ONLY_SPECS = ['tests/tc.spec.ts', 'tests/smoke/menu-all.spec.ts'];
/** Thư mục testcase người mới được sửa */
export const NOVICE_TC_DIRS = ['specs/modules/', 'specs/workbench/'];

export function getMode(): WorkbenchMode {
  try {
    const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return j?.mode === 'nang-cao' ? 'nang-cao' : 'nguoi-moi';
  } catch {
    return 'nguoi-moi';
  }
}

export function setMode(mode: WorkbenchMode): WorkbenchMode {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ mode, changedAt: new Date().toISOString() }, null, 2), 'utf8');
  return mode;
}

/**
 * Suite chỉ đọc hay không, tính từ bộ lọc (không dựa vào khai báo tay, nên sửa bộ lọc không lách được).
 * Chỉ đọc khi mọi file spec nằm trong READ_ONLY_SPECS và project là chromium (project này bỏ qua test @state-change).
 */
/** Suite chỉ chọn theo mã TC Excel (TC-…), không tag/grep, không file khác ngoài tests/tc.spec.ts */
export function tcOnlySuite(s: Suite): boolean {
  const f = s.filter;
  const ids = f.tcIds ?? [];
  const files = (f.files ?? []).map((x) => x.replace(/\\/g, '/'));
  return ids.length > 0 && ids.every((x) => /^TC-/i.test(x)) && !f.tags?.length && !f.grep &&
    (files.length === 0 || (files.length === 1 && files[0] === 'tests/tc.spec.ts'));
}

export function suiteImpact(s: Suite): { readOnly: boolean; reason: string } {
  if (tcOnlySuite(s) && (!s.filter.project || s.filter.project === 'chromium')) return { readOnly: true, reason: 'chạy testcase Excel theo mã, bỏ qua test đổi trạng thái' };
  const files = (s.filter.files ?? []).map((f) => f.replace(/\\/g, '/').replace(/^\.\//, ''));
  const project = s.filter.project ?? '';
  if (!files.length) return { readOnly: false, reason: 'suite không giới hạn file spec nên có thể chạy cả test tạo dữ liệu' };
  const other = files.filter((f) => !READ_ONLY_SPECS.includes(f));
  if (other.length) return { readOnly: false, reason: `có test tạo dữ liệu hoặc đổi trạng thái trên TEST (${other.join(', ')})` };
  if (project && project !== 'chromium') return { readOnly: false, reason: `project ${project} gồm test đổi trạng thái` };
  return { readOnly: true, reason: 'chỉ mở màn hình và đọc dữ liệu' };
}

/** File testcase người mới được ghi */
export function noviceCanWrite(file: string): boolean {
  const f = String(file ?? '').replace(/\\/g, '/').replace(/^\.\//, '');
  return NOVICE_TC_DIRS.some((d) => f.startsWith(d)) && !f.includes('..');
}
