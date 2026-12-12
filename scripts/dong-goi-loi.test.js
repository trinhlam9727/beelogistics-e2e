/**
 * G-34 (tiêu chí (e) của tách lõi): gói @qa/core dựng bản JS, cài được vào thư mục trống ngoài repo
 * và chạy được testcase của một project chỉ có cấu hình (chép projects/demo) qua Playwright.
 * Chạy: node --test scripts/dong-goi-loi.test.js (bước cài cần npm; bước chạy cần Chromium, không có thì bỏ qua có lý do)
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'core', 'package.json'), 'utf8')).version;
const tgz = path.join(DIST, `qa-core-${version}.tgz`);
const shell = process.platform === 'win32';

function chromiumMissing() {
  try { return !fs.existsSync(require(require.resolve('playwright', { paths: [ROOT] })).chromium.executablePath()); } catch { return true; }
}
/** Lý do bỏ qua test cần trình duyệt. Trên CI (CI=true) không bao giờ bỏ qua: thiếu Chromium thì test phải đỏ. */
function noBrowserSkip() {
  if (process.env.CI) {
    if (chromiumMissing()) throw new Error('CI thiếu Chromium cho Playwright: test cần trình duyệt không được bỏ qua trên CI (chạy playwright install chromium)');
    return false;
  }
  return chromiumMissing() && 'máy không có Chromium cho Playwright';
}

test('TC-PACK-01 npm run core:pack dựng gói JS: không còn .ts nguồn, mỗi .js có .d.ts, exports trỏ .js + .d.ts', () => {
  const r = spawnSync(process.execPath, [path.join(__dirname, 'dong-goi-loi.js')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(fs.existsSync(tgz), `không có ${tgz}`);
  // Windows: gọi tar với tên file trong thư mục của gói (tar của Git hiểu "C:\\…" là máy ở xa) và tách dòng cả \r\n
  const tar = (...a) => spawnSync('tar', a, { cwd: path.dirname(tgz), encoding: 'utf8' });
  const list = tar('-tzf', path.basename(tgz)).stdout.split(/\r?\n/).filter(Boolean).map((f) => f.replace(/^package\//, ''));
  assert.deepEqual(list.filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts')), [], 'không còn .ts nguồn');
  assert.deepEqual(list.filter((f) => /\.test\.|fixtures\/|tests-pw\//.test(f)), [], 'không đóng gói test');
  for (const need of ['bin/qa.js', 'server.js', 'server.d.ts', 'playwright/config.js', 'playwright/default.config.js', 'playwright/keyword/tests/tc.spec.js', 'playwright/setup/auth.setup.js', 'tools/local-app.js', 'workbench/ui-tc.js']) {
    assert.ok(list.includes(need), `gói thiếu ${need}`);
  }
  const pkg = JSON.parse(tar('-xzOf', path.basename(tgz), 'package/package.json').stdout);
  assert.deepEqual(pkg.exports['./*'], { types: './*.d.ts', default: './*.js' });
  assert.equal(pkg.version, version);
});

test('TC-PACK-02 cài gói vào thư mục trống (ngoài repo) cùng project demo chép sang, "qa test" chạy TC-CUSTOMER-001 xanh', { skip: noBrowserSkip() }, () => {
  if (!fs.existsSync(tgz)) spawnSync(process.execPath, [path.join(__dirname, 'dong-goi-loi.js')], { cwd: ROOT });
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-pack-'));
  try {
    const dir = path.join(base, 'shop');
    fs.cpSync(path.join(ROOT, 'projects', 'demo'), dir, {
      recursive: true,
      filter: (s) => !/[\\/](results|test-results|playwright-report|\.auth|\.runner)$|\.env\.test$/.test(s),
    });
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'shop', private: true }));
    // Cổng riêng: node --test chạy các file test song song, TC-DEMO-02/03 dùng 4310/4320
    const pj = JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8'));
    pj.localApp.port = 4330;
    pj.environments.test.baseUrl = 'http://127.0.0.1:4330';
    fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(pj, null, 2));
    const pw = require(require.resolve('@playwright/test/package.json', { paths: [ROOT] })).version;
    const i = spawnSync('npm', ['i', '--prefer-offline', '--no-audit', '--no-fund', tgz, `@playwright/test@${pw}`], { cwd: dir, encoding: 'utf8', shell, timeout: 300_000 });
    assert.equal(i.status, 0, i.stdout + i.stderr);
    const core = path.join(dir, 'node_modules', '@qa', 'core');
    assert.ok(fs.existsSync(path.join(core, 'server.js')) && !fs.existsSync(path.join(core, 'server.ts')), 'gói cài là bản JS');
    const r = spawnSync(process.execPath, [path.join(core, 'bin', 'qa.js'), 'test', '--project=chromium', '--grep', 'TC-CUSTOMER-001'], {
      cwd: dir, encoding: 'utf8', timeout: 240_000,
      env: { ...process.env, CI: '', QA_PROJECT_DIR: '', TEST_ENV: 'test', DEMO_USER: 'lan', DEMO_PASS: 'demo', BASE_URL: '' },
    });
    const out = (r.stdout || '') + (r.stderr || '');
    assert.equal(r.status, 0, out.slice(-3000));
    assert.match(out, /2 passed/, 'đăng nhập + TC-CUSTOMER-001');
    assert.match(out, /node_modules[\\/]@qa[\\/]core[\\/]playwright[\\/]keyword\.js/, 'chạy bằng mã .js của gói');
    const latest = JSON.parse(fs.readFileSync(path.join(dir, 'results', 'latest-results.json'), 'utf8'));
    assert.equal(latest.summary.failed, 0);
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
});
