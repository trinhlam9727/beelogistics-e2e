/**
 * Chuyển file cục bộ của bố cục cũ (một project nằm ngay gốc repo) vào projects/<tên>/ sau khi tách lõi (file 09, S.1).
 * Các file này không có trong Git nên git pull không tự chuyển: mật khẩu (config/.env.*), phiên đăng nhập (.auth/),
 * trạng thái Workbench gồm PIN và chế độ (.runner/), kết quả chạy cũ (results/).
 *
 * Chạy ở gốc repo:
 *   npx tsx core/tools/migrate-layout.ts --to <tên project>                chuyển
 *   npx tsx core/tools/migrate-layout.ts --to <tên> --dry-run              chỉ in việc sẽ làm, không đổi gì
 *   npx tsx core/tools/migrate-layout.ts --to <tên> --backup <thư mục>     chép mọi file sẽ đụng tới ra thư mục sao lưu rồi mới chuyển
 * Chạy lại nhiều lần không sao: chỉ chuyển khi chỗ mới chưa có; chỗ mới đã có thì giữ bản ở chỗ mới và báo.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { repoRoot } from '../paths';

export interface MigrateResult {
  moved: string[];
  kept: string[];
  /** Thư mục sao lưu (khi có --backup và có gì để sao lưu) */
  backup?: string;
  dryRun?: boolean;
}

export interface MigrateOptions {
  /** true: chỉ tính việc sẽ làm, không chép, không chuyển, không xoá */
  dryRun?: boolean;
  /** Chép nguyên bản các mục cũ ra thư mục này trước khi chuyển (giữ đường dẫn tương đối tính từ gốc repo) */
  backupDir?: string;
}

/** Các mục cục bộ kiểu cũ ở gốc repo (đường dẫn tương đối) */
export function legacyLocalItems(repoRoot: string): string[] {
  const items: string[] = [];
  const cfg = path.join(repoRoot, 'config');
  if (fs.existsSync(cfg) && fs.statSync(cfg).isDirectory()) {
    for (const f of fs.readdirSync(cfg)) if (/^\.env\./.test(f) && f !== '.env.example') items.push(path.join('config', f));
  }
  for (const d of ['.auth', '.runner', 'results']) if (fs.existsSync(path.join(repoRoot, d))) items.push(d);
  return items;
}

export function migrateLayout(repoRoot: string, project: string, opts: MigrateOptions = {}): MigrateResult {
  const dest = path.join(repoRoot, 'projects', project);
  if (!fs.existsSync(dest)) throw new Error(`Không có thư mục projects/${project}`);
  const dry = !!opts.dryRun;
  const out: MigrateResult = { moved: [], kept: [], ...(dry ? { dryRun: true } : {}) };
  const items = legacyLocalItems(repoRoot);
  if (opts.backupDir && !dry) {
    // Chỉ sao lưu mục sẽ thật sự chuyển: mục bị giữ lại (chỗ mới đã có) thì không đụng, khỏi sinh thư mục sao lưu mỗi lần mở Workbench
    const plan = migrateLayout(repoRoot, project, { dryRun: true });
    for (const rel of plan.moved) fs.cpSync(path.join(repoRoot, rel), path.join(opts.backupDir, rel), { recursive: true, errorOnExist: false, force: true });
    if (plan.moved.length) out.backup = opts.backupDir;
  }
  const move = (rel: string, relTo = rel) => {
    const from = path.join(repoRoot, rel);
    const to = path.join(dest, relTo);
    if (!fs.existsSync(from)) return;
    if (fs.existsSync(to)) {
      // Thư mục: chuyển từng mục con chưa có ở chỗ mới
      if (fs.statSync(from).isDirectory() && fs.statSync(to).isDirectory()) {
        for (const c of fs.readdirSync(from)) move(path.join(rel, c), path.join(relTo, c));
        if (!dry) try { fs.rmdirSync(from); } catch { /* còn mục trùng tên: giữ lại */ }
        return;
      }
      out.kept.push(rel);
      return;
    }
    if (!dry) {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.renameSync(from, to);
    }
    out.moved.push(rel);
  };
  for (const rel of items) move(rel);
  const cfg = path.join(repoRoot, 'config');
  if (!dry) try { if (fs.existsSync(cfg) && !fs.readdirSync(cfg).length) fs.rmdirSync(cfg); } catch { /* không sao */ }
  return out;
}

export interface Leftovers { repo: string; project: string; willMove: string[]; shadowed: string[] }

/**
 * Kiểm tra máy (G-29): Workbench đang chạy trong projects/<tên>/ thì xem gốc repo còn file kiểu cũ không.
 * willMove: mục sẽ tự chuyển khi mở lại Workbench; shadowed: mục bị bỏ quên vì projects/<tên> đã có bản riêng.
 * Trả null khi thư mục không nằm trong projects/ của một repo (ví dụ lõi cài ngoài repo).
 */
export function legacyLeftovers(projectDir: string): Leftovers | null {
  const parent = path.dirname(projectDir);
  if (path.basename(parent) !== 'projects') return null;
  const repo = path.dirname(parent);
  const project = path.basename(projectDir);
  if (!legacyLocalItems(repo).length) return { repo, project, willMove: [], shadowed: [] };
  const plan = migrateLayout(repo, project, { dryRun: true });
  return { repo, project, willMove: plan.moved, shadowed: plan.kept };
}

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const val = (k: string) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
  const project = val('--to') ?? '';
  if (!project) {
    console.error('Cách dùng: npx tsx core/tools/migrate-layout.ts --to <tên project> [--dry-run] [--backup <thư mục> | --backup-auto]');
    process.exit(2);
  }
  const root = repoRoot();
  const dryRun = argv.includes('--dry-run');
  let backupDir = val('--backup');
  // --backup-auto: thư mục sao lưu cạnh repo (ngoài repo để git không bao giờ thấy file mật khẩu)
  if (!backupDir && argv.includes('--backup-auto')) backupDir = path.join(path.dirname(root), `${path.basename(root)}-sao-luu-${stamp()}`);
  const r = migrateLayout(root, project, { dryRun, backupDir });
  const verb = dryRun ? 'Sẽ chuyển' : 'Đã chuyển';
  for (const m of r.moved) console.log(`${verb} ${m} → projects/${project}/${m}`);
  for (const k of r.kept) console.log(`Giữ nguyên ${k}: projects/${project} đã có bản riêng (xóa bản cũ khi đã chắc)`);
  if (r.backup) console.log(`Đã sao lưu bản cũ vào ${r.backup}`);
  if (dryRun) console.log(r.moved.length || r.kept.length ? 'Chạy thử: chưa đổi gì trên máy.' : 'Chạy thử: không có file kiểu cũ nào cần chuyển.');
}
