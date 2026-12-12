import * as fs from 'node:fs';
import * as path from 'node:path';
import { coreFile, projectRoot } from '../paths';

/**
 * Project chỉ có cấu hình (không có playwright.config.ts riêng, ví dụ project demo): dùng cấu hình mặc định của lõi.
 * Trả thêm tham số `--config` cho lệnh `playwright test`; project có cấu hình riêng thì trả [].
 * Không import config.ts để khỏi nạp môi trường khi chỉ cần đường dẫn.
 */
export function playwrightConfigArgs(dir = projectRoot()): string[] {
  for (const f of ['playwright.config.ts', 'playwright.config.js', 'playwright.config.mjs']) if (fs.existsSync(path.join(dir, f))) return [];
  return ['--config', coreFile('playwright', 'default.config.ts')];
}

/**
 * Bộ lọc file spec của suite viết theo tên .ts (tests/tc.spec.ts). Project dùng spec keyword của lõi mà lõi là gói đã dựng
 * (chỉ có .js) thì đổi sang .js để Playwright vẫn khớp đúng file. Project có thư mục tests riêng thì giữ nguyên.
 */
export function specFilterArgs(args: string[], dir = projectRoot()): string[] {
  if (fs.existsSync(path.join(dir, 'tests')) || coreFile('playwright', 'keyword', 'tests', 'tc.spec.ts').endsWith('.ts')) return args;
  return args.map((a) => (!a.startsWith('-') && /\.spec\.ts$/.test(a) ? a.slice(0, -3) + '.js' : a));
}
