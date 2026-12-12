/**
 * Chuyển file cục bộ của bố cục cũ (một project nằm ngay gốc repo) vào projects/<tên>/ sau khi tách lõi (file 09, S.1).
 * Các file này không có trong Git nên git pull không tự chuyển: mật khẩu (config/.env.*), phiên đăng nhập (.auth/),
 * trạng thái Workbench gồm PIN và chế độ (.runner/), kết quả chạy cũ (results/).
 *
 * Chạy ở gốc repo: npx tsx core/tools/migrate-layout.ts --to <tên project>
 * Chạy lại nhiều lần không sao: chỉ chuyển khi chỗ mới chưa có; chỗ mới đã có thì giữ bản ở chỗ mới và báo.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { repoRoot } from '../paths';

export interface MigrateResult { moved: string[]; kept: string[] }

export function migrateLayout(repoRoot: string, project: string): MigrateResult {
  const dest = path.join(repoRoot, 'projects', project);
  if (!fs.existsSync(dest)) throw new Error(`Không có thư mục projects/${project}`);
  const out: MigrateResult = { moved: [], kept: [] };
  const move = (rel: string, relTo = rel) => {
    const from = path.join(repoRoot, rel);
    const to = path.join(dest, relTo);
    if (!fs.existsSync(from)) return;
    if (fs.existsSync(to)) {
      // Thư mục: chuyển từng mục con chưa có ở chỗ mới
      if (fs.statSync(from).isDirectory() && fs.statSync(to).isDirectory()) {
        for (const c of fs.readdirSync(from)) move(path.join(rel, c), path.join(relTo, c));
        try { fs.rmdirSync(from); } catch { /* còn mục trùng tên: giữ lại */ }
        return;
      }
      out.kept.push(rel);
      return;
    }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(from, to);
    out.moved.push(rel);
  };
  const cfg = path.join(repoRoot, 'config');
  if (fs.existsSync(cfg)) {
    for (const f of fs.readdirSync(cfg)) {
      if (/^\.env\./.test(f) && f !== '.env.example') move(path.join('config', f));
    }
    try { if (!fs.readdirSync(cfg).length) fs.rmdirSync(cfg); } catch { /* không sao */ }
  }
  for (const d of ['.auth', '.runner', 'results']) move(d);
  return out;
}

if (require.main === module) {
  const i = process.argv.indexOf('--to');
  const project = i > 0 ? process.argv[i + 1] : '';
  if (!project) {
    console.error('Cách dùng: npx tsx core/tools/migrate-layout.ts --to <tên project>');
    process.exit(2);
  }
  const r = migrateLayout(repoRoot(), project);
  for (const m of r.moved) console.log(`Đã chuyển ${m} → projects/${project}/${m}`);
  for (const k of r.kept) console.log(`Giữ nguyên ${k}: projects/${project} đã có bản riêng (xóa bản cũ khi đã chắc)`);
}
