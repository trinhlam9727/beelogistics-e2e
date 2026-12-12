import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import type { Suite } from './store';

/**
 * U.5 – Chế độ người mới (mặc định) và chế độ nâng cao. Lưu riêng từng máy ở .runner/workbench-settings.json (không lên Git).
 * Người mới: chỉ chạy suite chỉ đọc; chỉ sửa testcase trong specs/modules/ và specs/workbench/, file gốc chỉ xem.
 */

export type WorkbenchMode = 'nguoi-moi' | 'nang-cao';
// Tính theo thư mục đang chạy ở thời điểm gọi (test đơn vị đổi thư mục được)
const settingsFile = () => path.join(process.cwd(), '.runner', 'workbench-settings.json');
const logFile = () => path.join(process.cwd(), '.runner', 'mode-log.jsonl');

/** Spec chỉ mở màn hình và đọc dữ liệu (không tạo, không đổi trạng thái trên TEST) */
export const READ_ONLY_SPECS = ['tests/tc.spec.ts', 'tests/smoke/menu-all.spec.ts'];
/** Thư mục testcase người mới được sửa */
export const NOVICE_TC_DIRS = ['specs/modules/', 'specs/workbench/'];


interface Settings { mode?: WorkbenchMode; changedAt?: string; pinSalt?: string; pinHash?: string }

function readSettings(): Settings {
  try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) as Settings; } catch { return {}; }
}
function writeSettings(s: Settings) {
  fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2), 'utf8');
}
const hashPin = (pin: string, salt: string) => crypto.scryptSync(pin, salt, 32).toString('hex');

export function getMode(): WorkbenchMode {
  return readSettings().mode === 'nang-cao' ? 'nang-cao' : 'nguoi-moi';
}

/** Máy đã có mã PIN của Lead chưa */
export function hasLeadPin(): boolean {
  return Boolean(readSettings().pinHash);
}

/**
 * G-05: chuyển sang Nâng cao cần mã PIN của Lead QA (lần đầu thì đặt PIN, tối thiểu 4 ký tự).
 * Chuyển về Người mới không cần PIN. Mỗi lần đổi ghi một dòng vào .runner/mode-log.jsonl.
 */
export function setMode(mode: WorkbenchMode, pin?: string, who?: string): { ok: boolean; mode: WorkbenchMode; error?: string; pinCreated?: boolean } {
  const st = readSettings();
  let pinCreated = false;
  if (mode === 'nang-cao') {
    const p = String(pin ?? '').trim();
    if (!st.pinHash) {
      if (p.length < 4) return { ok: false, mode: getMode(), error: 'Máy này chưa có mã PIN của Lead QA. Nhập một mã PIN mới (ít nhất 4 ký tự) để đặt và chuyển sang Nâng cao.' };
      st.pinSalt = crypto.randomBytes(16).toString('hex');
      st.pinHash = hashPin(p, st.pinSalt);
      pinCreated = true;
    } else if (!p || !crypto.timingSafeEqual(Buffer.from(hashPin(p, st.pinSalt ?? '')), Buffer.from(st.pinHash))) {
      logLine({ at: new Date().toISOString(), from: getMode(), to: mode, who: who || undefined, ok: false });
      return { ok: false, mode: getMode(), error: 'Mã PIN không đúng. Chỉ Lead QA bật được chế độ Nâng cao.' };
    }
  }
  const from = getMode();
  st.mode = mode;
  st.changedAt = new Date().toISOString();
  writeSettings(st);
  fs.appendFileSync(logFile(), JSON.stringify({ at: st.changedAt, from, to: mode, who: who || undefined, pinCreated: pinCreated || undefined }) + '\n', 'utf8');
  return { ok: true, mode, pinCreated };
}

function logLine(o: object) {
  fs.mkdirSync(path.dirname(logFile()), { recursive: true });
  fs.appendFileSync(logFile(), JSON.stringify(o) + '\n', 'utf8');
}

export function modeLog(limit = 20): unknown[] {
  try {
    return fs.readFileSync(logFile(), 'utf8').trim().split('\n').filter(Boolean).slice(-limit).reverse().map((l) => JSON.parse(l));
  } catch { return []; }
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
