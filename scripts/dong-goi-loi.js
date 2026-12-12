#!/usr/bin/env node
/**
 * G-34: đóng gói @qa/core thành bản JS để cài ngoài repo (npm i <file .tgz>).
 *   npm run core:pack            → dist/qa-core-<version>.tgz
 *   node scripts/dong-goi-loi.js --giu   (giữ thư mục dựng .core-build để xem)
 *
 * Các bước:
 *  1. Chép core/ sang thư mục dựng (bỏ test, fixtures, node_modules, kết quả chạy).
 *  2. Mỗi file .ts → .js CommonJS (esbuild, đi kèm tsx), giữ nguyên chỗ để đường dẫn tương đối không đổi.
 *  3. Sinh .d.ts bằng tsc (emitDeclarationOnly) để project viết TypeScript vẫn có kiểu.
 *  4. Xoá .ts nguồn (giữ .d.ts); package.json của gói: exports "./*" → .js + .d.ts.
 *  5. npm pack ra dist/.
 * Trong repo lõi vẫn chạy thẳng .ts; mã lõi tìm file theo coreFile() nên chạy được cả hai bản.
 */
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repo = path.resolve(__dirname, '..');
const src = path.join(repo, 'core');
const out = path.join(repo, '.core-build');
const dist = path.join(repo, 'dist');
const keep = process.argv.includes('--giu');

const SKIP_DIR = new Set(['node_modules', 'fixtures', 'test-results', 'tests-pw', '.gen', 'results', 'playwright-report']);
const isTest = (f) => /\.test\.ts$/.test(f);

function copy(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIR.has(e.name)) copy(path.join(from, e.name), path.join(to, e.name)); continue; }
    if (isTest(e.name) || e.name === 'tsconfig.json') continue;
    fs.copyFileSync(path.join(from, e.name), path.join(to, e.name));
  }
}
function walk(d, acc = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, acc); else acc.push(p);
  }
  return acc;
}
function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32', ...opts });
  if (r.status !== 0) { console.error(`✖ Lỗi khi chạy: ${cmd} ${args.join(' ')}`); process.exit(r.status ?? 1); }
}

fs.rmSync(out, { recursive: true, force: true });
copy(src, out);
const tsFiles = walk(out).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'));

// 2. .ts → .js (import() động đổi thành require: CommonJS không tự thêm đuôi .js cho import())
const esbuild = require(require.resolve('esbuild', { paths: [repo, src] }));
for (const f of tsFiles) {
  const code = fs.readFileSync(f, 'utf8');
  const r = esbuild.transformSync(code, { loader: 'ts', format: 'cjs', platform: 'node', target: 'node20', supported: { 'dynamic-import': false }, sourcefile: path.relative(out, f) });
  fs.writeFileSync(f.slice(0, -3) + '.js', r.code);
}

// 3. .d.ts (lỗi kiểu không chặn: typecheck đã chạy riêng trong CI)
const tsconfig = path.join(out, 'tsconfig.build.json');
fs.writeFileSync(tsconfig, JSON.stringify({
  compilerOptions: {
    target: 'ES2022', module: 'esnext', moduleResolution: 'bundler', strict: true, esModuleInterop: true, resolveJsonModule: true,
    skipLibCheck: true, types: ['node'], typeRoots: [path.join(repo, 'node_modules', '@types')],
    declaration: true, emitDeclarationOnly: true, noEmitOnError: false, rootDir: out, outDir: out,
  },
  files: tsFiles,
}, null, 2));
const tsc = path.join(path.dirname(require.resolve('typescript/package.json', { paths: [repo] })), 'bin', 'tsc');
const d = spawnSync(process.execPath, [tsc, '-p', tsconfig], { cwd: repo, encoding: 'utf8' });
const dts = walk(out).filter((f) => f.endsWith('.d.ts')).length;
if (!dts) { console.error(d.stdout, d.stderr); console.error('✖ Không sinh được file .d.ts'); process.exit(1); }
fs.rmSync(tsconfig);

// 4. Bỏ .ts nguồn, viết lại package.json của gói
for (const f of tsFiles) fs.rmSync(f);
const pkgFile = path.join(out, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
pkg.exports = { './package.json': './package.json', './*': { types: './*.d.ts', default: './*.js' } };
pkg.files = ['**/*.js', '**/*.d.ts', '**/*.json', 'CHANGELOG.md'];
delete pkg.scripts;
delete pkg.devDependencies;
fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + '\n');
const leftTs = walk(out).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'));
if (leftTs.length) { console.error('✖ Còn file .ts trong gói:', leftTs); process.exit(1); }

// 5. npm pack
fs.mkdirSync(dist, { recursive: true });
const p = spawnSync('npm', ['pack', '--pack-destination', dist, '--json'], { cwd: out, encoding: 'utf8', shell: process.platform === 'win32' });
if (p.status !== 0) { console.error(p.stderr); process.exit(p.status ?? 1); }
const info = JSON.parse(p.stdout)[0];
if (!keep) fs.rmSync(out, { recursive: true, force: true });
console.log(`✔ Đã đóng gói @qa/core ${pkg.version} bản JS: ${path.join(dist, info.filename)} (${info.entryCount} file, ${tsFiles.length} file .js từ .ts, ${dts} file .d.ts)`);
