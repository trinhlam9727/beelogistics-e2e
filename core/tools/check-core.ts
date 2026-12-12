/**
 * check-core (S.4): giữ lõi sạch, chạy trong CI (job typecheck) và bằng `npm run check-core`.
 *
 * 1. Lõi không chứa chữ riêng của project nào. Danh sách từ cấm lấy từ CHÍNH các project (lõi không tự biết từ nào):
 *    - `coreForbiddenWords` trong projects/<tên>/project.json
 *    - tên máy chủ trong `environments[*].baseUrl`
 *    - biến tài khoản của các vai (`userVar`, `passVar`, `nameVar`)
 *    So nguyên từ, không phân biệt hoa thường. Bỏ qua test lõi và dữ liệu test (sẽ chuyển sang project demo ở S.6).
 * 2. Lõi không import gì từ project: không `projects/`, không alias của project (`@pages`, `@utils`, `@fixtures`, `@data`, `@api`).
 * 3. Sửa mã lõi thì phải tăng `version` trong core/package.json và có mục `## <version>` trong core/CHANGELOG.md.
 *    So với nhánh gốc (biến CHECK_CORE_BASE, mặc định origin/main); không có nhánh gốc thì chỉ kiểm CHANGELOG.
 *
 * Thoát mã 1 khi có lỗi, in từng lỗi bằng câu thường kèm file:dòng.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';

const CORE = path.resolve(__dirname, '..');
const REPO = path.resolve(CORE, '..');
const SKIP_DIRS = new Set(['node_modules', 'test-results', 'fixtures']);
const SKIP_FILES = new Set(['workbench.test.ts', 'ui.test.ts', 'data-guard.test.ts', 'projects.test.ts', 'CHANGELOG.md']);
const EXT = /\.(ts|js|json|html|css|md|bat|ps1)$/;
const PROJECT_ALIASES = ['@pages', '@utils', '@fixtures', '@data', '@api'];

export interface Finding { file: string; line: number; message: string }

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(path.join(dir, e.name), out); }
    else if (EXT.test(e.name) && !SKIP_FILES.has(e.name)) out.push(path.join(dir, e.name));
  }
  return out;
}

/** Từ cấm gom từ mọi project.json trong `projectsDir` */
export function forbiddenWords(projectsDir = path.join(REPO, 'projects')): Map<string, string> {
  const words = new Map<string, string>(); // từ (thường) → project
  if (!fs.existsSync(projectsDir)) return words;
  for (const name of fs.readdirSync(projectsDir)) {
    const f = path.join(projectsDir, name, 'project.json');
    if (!fs.existsSync(f)) continue;
    const p = JSON.parse(fs.readFileSync(f, 'utf8'));
    const add = (w?: string) => { if (w && w.trim().length >= 3) words.set(w.trim().toLowerCase(), name); };
    for (const w of p.coreForbiddenWords ?? []) add(w);
    for (const e of Object.values<{ baseUrl?: string }>(p.environments ?? {})) {
      if (!e.baseUrl) continue;
      try {
        const host = new URL(e.baseUrl).hostname;
        if (!/^(localhost|127\.|0\.0\.0\.0)/.test(host)) { add(host); for (const part of host.split('.').slice(0, -1)) if (part.length >= 5) add(part); }
      } catch { /* baseUrl sai đã có validateProject báo */ }
    }
    for (const r of p.roles ?? []) { add(r.userVar); add(r.passVar); add(r.nameVar); }
  }
  return words;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function checkWords(coreDir = CORE, words = forbiddenWords(), repo = REPO): Finding[] {
  const out: Finding[] = [];
  if (!words.size) return out;
  const re = new RegExp(`(?<![\\w-])(${[...words.keys()].sort((a, b) => b.length - a.length).map(esc).join('|')})(?![\\w-])`, 'gi');
  for (const f of walk(coreDir)) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      for (const m of line.matchAll(re)) out.push({ file: path.relative(repo, f).replace(/\\/g, "/"), line: i + 1, message: `có chữ "${m[0]}" của project ${words.get(m[0].toLowerCase())}: đưa vào project.json hoặc thư mục project` });
    });
  }
  return out;
}

export function checkImports(coreDir = CORE): Finding[] {
  const out: Finding[] = [];
  const re = new RegExp(`(?:from\\s+|require\\(|import\\()\\s*['"]([^'"]+)['"]`, 'g');
  for (const f of walk(coreDir).filter((x) => /\.(ts|js)$/.test(x))) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      for (const m of line.matchAll(re)) {
        const spec = m[1];
        const abs = spec.startsWith('.') ? path.resolve(path.dirname(f), spec) : '';
        if ((abs && !abs.startsWith(coreDir + path.sep)) || /(^|\/)projects\//.test(spec) || PROJECT_ALIASES.some((a) => spec === a || spec.startsWith(a + '/'))) {
          out.push({ file: path.relative(REPO, f).replace(/\\/g, "/"), line: i + 1, message: `lõi import "${spec}" nằm ngoài core/: lõi không được phụ thuộc project` });
        }
      }
    });
  }
  return out;
}

const gitIn = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

export function checkVersion(coreDir = CORE, base = process.env.CHECK_CORE_BASE || 'origin/main', repo = REPO): Finding[] {
  const out: Finding[] = [];
  const git = (...a: string[]) => gitIn(repo, ...a);
  const pkgFile = path.join(coreDir, 'package.json');
  const version: string = JSON.parse(fs.readFileSync(pkgFile, 'utf8')).version;
  const log = fs.existsSync(path.join(coreDir, 'CHANGELOG.md')) ? fs.readFileSync(path.join(coreDir, 'CHANGELOG.md'), 'utf8') : '';
  if (!new RegExp(`^## ${esc(version)}\\b`, 'm').test(log)) out.push({ file: 'core/CHANGELOG.md', line: 1, message: `chưa có mục "## ${version}" cho phiên bản hiện tại trong core/package.json` });
  let changed: string[] = [];
  let baseVersion = '';
  try {
    const mb = git('merge-base', base, 'HEAD');
    changed = git('diff', '--name-only', mb, '--', path.relative(repo, coreDir)).split('\n').filter(Boolean)
      .concat(git('diff', '--name-only', '--', path.relative(repo, coreDir)).split('\n').filter(Boolean));
    baseVersion = JSON.parse(git('show', `${mb}:${path.relative(repo, pkgFile).replace(/\\/g, '/')}`)).version;
  } catch { return out; } // không có nhánh gốc (máy chưa fetch) hoặc nhánh gốc chưa có lõi
  const codeChanged = changed.filter((f) => !/CHANGELOG\.md$|package\.json$/.test(f));
  if (codeChanged.length && baseVersion === version) out.push({ file: 'core/package.json', line: 3, message: `mã lõi đổi (${codeChanged.length} file, ví dụ ${codeChanged[0]}) nhưng version vẫn là ${version}: tăng version và ghi CHANGELOG` });
  return out;
}

if (require.main === module) {
  const words = forbiddenWords();
  const all = [...checkWords(CORE, words), ...checkImports(), ...checkVersion()];
  for (const f of all) console.log(`✗ ${f.file}:${f.line} ${f.message}`);
  if (all.length) { console.log(`check-core: ${all.length} lỗi`); process.exit(1); }
  console.log(`check-core OK: lõi không chứa ${words.size} từ riêng của project, không import từ project, version ${JSON.parse(fs.readFileSync(path.join(CORE, 'package.json'), 'utf8')).version} có CHANGELOG.`);
}
