import * as fs from 'node:fs';
import * as path from 'node:path';
import { projectRoot } from '../paths';

/**
 * Khóa chạy trong một thư mục repo (U.5, 08/12).
 * Hai lượt Playwright chạy cùng lúc trong một thư mục sẽ xóa test-results của nhau (lỗi ENOENT trace).
 * Lượt nào bắt đầu trước giữ file .runner/run.lock; lượt sau dừng ngay, kèm lời nhắn dễ hiểu.
 * Khóa của tiến trình đã tắt (máy treo, đóng cửa sổ) hoặc cũ hơn 12 giờ được coi là bỏ quên và lấy lại.
 */

/** Khóa nằm trong thư mục project: mỗi project một khóa riêng (S.5.2) */
export const lockFile = () => path.join(projectRoot(), '.runner', 'run.lock');
const STALE_MS = 12 * 60 * 60 * 1000;

export interface RunLock { pid: number; holder: string; startedAt: string }

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Khóa đang có hiệu lực, hoặc null nếu không có / đã bỏ quên */
export function readRunLock(): RunLock | null {
  try {
    const l = JSON.parse(fs.readFileSync(lockFile(), 'utf8')) as RunLock;
    if (!l || typeof l.pid !== 'number') return null;
    if (!alive(l.pid)) return null;
    if (Date.now() - Date.parse(l.startedAt) > STALE_MS) return null;
    return l;
  } catch {
    return null;
  }
}

export function describeLock(l: RunLock): string {
  const t = new Date(l.startedAt);
  const hhmm = Number.isNaN(t.getTime()) ? l.startedAt : `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  return `${l.holder} (bắt đầu ${hhmm}, tiến trình ${l.pid})`;
}

/**
 * Lấy khóa cho tiến trình này. Trả lỗi nếu lượt khác đang giữ.
 * allowPid: tiến trình cha được phép (Workbench giữ khóa cho cả plan, Playwright con chạy dưới khóa đó).
 */
export function acquireRunLock(holder: string, allowPid?: number): { ok: true } | { ok: false; error: string } {
  const cur = readRunLock();
  if (cur && cur.pid !== process.pid && cur.pid !== allowPid) {
    return {
      ok: false,
      error: `Đang có lượt chạy khác trong thư mục này: ${describeLock(cur)}. Đợi lượt đó xong hoặc bấm Dừng rồi chạy lại. Hai lượt chạy cùng lúc sẽ xóa kết quả của nhau.`,
    };
  }
  if (cur && cur.pid === allowPid) return { ok: true };
  fs.mkdirSync(path.dirname(lockFile()), { recursive: true });
  const mine: RunLock = { pid: process.pid, holder, startedAt: new Date().toISOString() };
  if (cur?.pid === process.pid) {
    fs.writeFileSync(lockFile(), JSON.stringify(mine), 'utf8');
    return { ok: true };
  }
  // Khóa cũ (nếu có) đã bỏ quên: xóa rồi tạo mới bằng 'wx' để hai lượt bấm cùng lúc chỉ một lượt thắng
  try { fs.unlinkSync(lockFile()); } catch { /* không có */ }
  try {
    fs.writeFileSync(lockFile(), JSON.stringify(mine), { encoding: 'utf8', flag: 'wx' });
  } catch {
    const other = readRunLock();
    return { ok: false, error: `Đang có lượt chạy khác trong thư mục này${other ? ': ' + describeLock(other) : ''}. Đợi lượt đó xong rồi chạy lại.` };
  }
  return { ok: true };
}

/** Bỏ khóa nếu tiến trình này đang giữ */
export function releaseRunLock(): void {
  try {
    const l = JSON.parse(fs.readFileSync(lockFile(), 'utf8')) as RunLock;
    if (l.pid === process.pid) fs.unlinkSync(lockFile());
  } catch {
    /* không có khóa */
  }
}
