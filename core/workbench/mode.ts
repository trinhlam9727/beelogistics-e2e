import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import * as os from 'node:os';
import type { Suite } from './store';
import { projectRoot } from '../paths';

/**
 * U.5 – Chế độ người mới (mặc định) và chế độ nâng cao. Lưu riêng từng máy ở .runner/workbench-settings.json (không lên Git).
 * Người mới: chỉ chạy suite chỉ đọc; chỉ sửa testcase trong specs/modules/ và specs/workbench/, file gốc chỉ xem.
 */

export type WorkbenchMode = 'nguoi-moi' | 'nang-cao';
// Tính theo thư mục đang chạy ở thời điểm gọi (test đơn vị đổi thư mục được)
const settingsFile = () => path.join(projectRoot(), '.runner', 'workbench-settings.json');
const logFile = () => path.join(projectRoot(), '.runner', 'mode-log.jsonl');

/** Spec chỉ mở màn hình và đọc dữ liệu (không tạo, không đổi trạng thái trên TEST) */
export const READ_ONLY_SPECS = ['tests/tc.spec.ts', 'tests/smoke/menu-all.spec.ts'];
/** Thư mục testcase người mới được sửa */
export const NOVICE_TC_DIRS = ['specs/modules/', 'specs/workbench/'];


interface Settings { mode?: WorkbenchMode; changedAt?: string; pinSalt?: string; pinHash?: string; userName?: string; env?: string }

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

const pinOk = (st: Settings, p: string) =>
  Boolean(p && st.pinHash && crypto.timingSafeEqual(Buffer.from(hashPin(p, st.pinSalt ?? '')), Buffer.from(st.pinHash)));

/**
 * G-05/G-09: chuyển sang Nâng cao cần mã PIN của Lead QA. Nút chuyển chế độ KHÔNG tạo PIN: máy chưa có PIN thì báo
 * Lead đặt ở trang 1.5 Chế độ & PIN (setLeadPin). Chuyển về Người mới không cần PIN.
 * Mỗi lần đổi, kể cả nhập sai PIN, ghi một dòng vào .runner/mode-log.jsonl (giờ, người, tên máy).
 */
export function setMode(mode: WorkbenchMode, pin?: string, who?: string): { ok: boolean; mode: WorkbenchMode; error?: string } {
  const st = readSettings();
  const from = getMode();
  if (mode === 'nang-cao') {
    if (!st.pinHash) {
      logLine({ at: new Date().toISOString(), from, to: mode, who: who || undefined, host: os.hostname(), ok: false, reason: 'chưa có PIN' });
      return { ok: false, mode: from, error: 'Máy này chưa đặt mã PIN của Lead QA nên chưa bật được Nâng cao. Lead QA đặt PIN ở trang 1.5 Chế độ & PIN.' };
    }
    if (!pinOk(st, String(pin ?? '').trim())) {
      logLine({ at: new Date().toISOString(), from, to: mode, who: who || undefined, host: os.hostname(), ok: false, reason: 'sai PIN' });
      return { ok: false, mode: from, error: 'Mã PIN không đúng. Chỉ Lead QA bật được chế độ Nâng cao.' };
    }
  }
  st.mode = mode;
  st.changedAt = new Date().toISOString();
  writeSettings(st);
  logLine({ at: st.changedAt, from, to: mode, who: who || undefined, host: os.hostname() });
  return { ok: true, mode };
}

/**
 * G-09: Lead QA đặt hoặc đổi mã PIN ở tab Kiểm tra máy (thường làm cùng lúc điền tài khoản cho máy mới).
 * Đổi PIN cần PIN cũ. PIN ít nhất 4 ký tự, lưu dạng băm scrypt có muối, không lưu chữ.
 */
export function setLeadPin(newPin: string, oldPin: string | undefined, who?: string): { ok: boolean; error?: string; created?: boolean } {
  const st = readSettings();
  const p = String(newPin ?? '').trim();
  if (p.length < 4) return { ok: false, error: 'Mã PIN cần ít nhất 4 ký tự' };
  const created = !st.pinHash;
  if (!created && !pinOk(st, String(oldPin ?? '').trim())) {
    logLine({ at: new Date().toISOString(), event: 'doi-pin', who: who || undefined, host: os.hostname(), ok: false, reason: 'sai PIN cũ' });
    return { ok: false, error: 'Mã PIN hiện tại không đúng, chưa đổi PIN' };
  }
  st.pinSalt = crypto.randomBytes(16).toString('hex');
  st.pinHash = hashPin(p, st.pinSalt);
  writeSettings(st);
  logLine({ at: new Date().toISOString(), event: created ? 'dat-pin' : 'doi-pin', who: who || undefined, host: os.hostname() });
  return { ok: true, created };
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

/** U.15.2: kiểm PIN Lead cho thao tác nguy hiểm (xoá/sửa màn đang có testcase dùng). Máy chưa có PIN thì không cho */
export function verifyLeadPin(pin: string | undefined): boolean {
  return pinOk(readSettings(), String(pin ?? '').trim());
}

/** U.15.4 (M8): tên người dùng máy này, hiện ở chân menu và ghi vào lịch sử thay đổi */
export function getUserName(): string {
  return String(readSettings().userName ?? '').trim();
}
export function setUserName(name: string): { ok: boolean; error?: string } {
  const n = String(name ?? '').trim();
  if (n.length > 40 || /[\r\n<>]/.test(n)) return { ok: false, error: 'Tên tối đa 40 ký tự, không xuống dòng' };
  const st = readSettings();
  st.userName = n;
  writeSettings(st);
  return { ok: true };
}

/**
 * U.15.4 (trang 1.4): môi trường đang dùng của Workbench. Lưu ở cài đặt máy; lúc khởi động và lúc đổi thì gán
 * process.env.TEST_ENV để lượt chạy, kiểm tra máy và form tài khoản cùng dùng một môi trường.
 */
export function getEnvName(): string {
  return String(readSettings().env ?? process.env.TEST_ENV ?? 'test').toLowerCase();
}
export function setEnvName(env: string, allowed: string[]): { ok: boolean; error?: string } {
  const e = String(env ?? '').toLowerCase();
  if (!allowed.includes(e)) return { ok: false, error: `Môi trường "${env}" không có trong project` };
  const st = readSettings();
  st.env = e;
  writeSettings(st);
  process.env.TEST_ENV = e;
  return { ok: true };
}
/** Gán TEST_ENV theo cài đặt máy khi Workbench khởi động (không ghi đè nếu người dùng đặt TEST_ENV khi chạy lệnh) */
export function applySavedEnv(): void {
  const e = readSettings().env;
  if (e && !process.env.TEST_ENV) process.env.TEST_ENV = e;
}
