import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { projectRoot } from '../paths';

/**
 * U.15.4 (M6) – lịch sử thay đổi của các trang cấu hình: "chỗ check lại" ai đổi gì, lúc nào.
 * Lưu trên máy ở .runner/audit.jsonl (không lên Git). Mỗi dòng một việc.
 * Không bao giờ ghi mật khẩu, PIN hay tên đăng nhập: chỉ ghi câu mô tả do Workbench soạn, và câu đó đi qua `scrub`.
 */

/** Trang cấu hình có khung lịch sử (mục 1.1–1.6 của menu) */
export type AuditPage = 'project' | 'modules' | 'labels' | 'env' | 'mode' | 'sync';
export const AUDIT_PAGES: AuditPage[] = ['project', 'modules', 'labels', 'env', 'mode', 'sync'];

export interface AuditEntry { at: string; page: AuditPage; who: string; action: string; detail?: string; host?: string }

const file = () => path.join(projectRoot(), '.runner', 'audit.jsonl');

/** Bỏ mọi thứ trông như giá trị bí mật (KEY=giá trị, pin/mật khẩu kèm giá trị) khỏi câu ghi lịch sử */
export function scrub(text: string): string {
  return String(text ?? '')
    .replace(/\b([A-Z][A-Z0-9_]*(?:PASS|PASSWORD|PIN|TOKEN|SECRET|USER)[A-Z0-9_]*)\s*[=:]\s*\S+/g, '$1=***')
    .replace(/\b(pin|mật khẩu|password|pass)\s*[=:]\s*\S+/gi, '$1=***')
    .replace(/[\r\n]+/g, ' ')
    .slice(0, 300);
}

/** Ghi một việc vào lịch sử. Không làm hỏng thao tác chính nếu ghi lỗi (ổ đầy, quyền). */
export function audit(page: AuditPage, who: string | undefined, action: string, detail?: string): void {
  try {
    const e: AuditEntry = { at: new Date().toISOString(), page, who: scrub(String(who ?? '').trim()).slice(0, 40) || 'không ghi tên', action: scrub(action), ...(detail ? { detail: scrub(detail) } : {}), host: os.hostname() };
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.appendFileSync(file(), JSON.stringify(e) + '\n', 'utf8');
  } catch { /* lịch sử là phụ, không chặn thao tác */ }
}

/** Đọc lịch sử, mới nhất trước. Lọc theo trang nếu có. */
export function readAudit(page?: string, limit = 5): AuditEntry[] {
  let lines: string[] = [];
  try { lines = fs.readFileSync(file(), 'utf8').split('\n').filter(Boolean); } catch { return []; }
  const out: AuditEntry[] = [];
  for (let i = lines.length - 1; i >= 0 && out.length < limit; i--) {
    try {
      const e = JSON.parse(lines[i]) as AuditEntry;
      if (!page || e.page === page) out.push(e);
    } catch { /* dòng hỏng thì bỏ qua */ }
  }
  return out;
}
