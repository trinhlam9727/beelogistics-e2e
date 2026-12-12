import { createHash } from 'crypto';
import dotenv from 'dotenv';
import fs from 'fs';

const MARK = 'QA_ENV_FILE_KEYS';
const tag = (v: string) => createHash('sha256').update(v).digest('hex').slice(0, 12);

/**
 * Q-GATE: nạp config/.env.<môi trường> sao cho FILE TRÊN ĐĨA LUÔN MỚI NHẤT.
 * Lỗi cũ: Workbench nạp file lúc khởi động vào process.env; QA sửa mật khẩu ở khung Tài khoản rồi bấm Đăng nhập
 * (hoặc Chạy suite) thì tiến trình con kế thừa process.env cũ, dotenv không ghi đè → vẫn dùng mật khẩu cũ tới khi mở lại Workbench.
 * Cách sửa: ghi vào QA_ENV_FILE_KEYS tên các biến lấy từ file kèm dấu băm của giá trị (không ghi giá trị). Lần nạp sau
 * (ở Workbench hay tiến trình con), biến còn đúng giá trị đã lấy từ file thì đọc lại từ file (xóa nếu file không còn);
 * biến đặt từ ngoài (Secrets trên CI, `set X=…`, hay đổi sau khi nạp) vẫn được giữ.
 */
export function loadEnvFile(file: string, env: NodeJS.ProcessEnv = process.env): void {
  const marks = new Map<string, string>();
  for (const part of (env[MARK] ?? '').split(',')) { const [k, h] = part.split(':'); if (k && h) marks.set(k, h); }
  const fromFile = (k: string) => env[k] !== undefined && marks.get(k) === tag(env[k]!);
  const parsed = fs.existsSync(file) ? dotenv.parse(fs.readFileSync(file)) : {};
  for (const k of marks.keys()) if (!(k in parsed) && fromFile(k)) delete env[k];
  const out: string[] = [];
  for (const [k, v] of Object.entries(parsed)) {
    if (env[k] === undefined || fromFile(k)) { env[k] = v; out.push(`${k}:${tag(v)}`); }
  }
  if (out.length) env[MARK] = out.join(','); else delete env[MARK];
}
