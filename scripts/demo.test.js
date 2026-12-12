/**
 * Project demo chỉ bằng cấu hình (S.6.1–S.6.2) và tiêu chí (a) của tách lõi:
 * tạo project mới chỉ bằng file cấu hình, chạy được testcase mà không sửa lõi.
 * Chạy: node --test scripts/demo.test.js (cần Chromium cho Playwright; không có thì bỏ qua có lý do)
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const DEMO = path.join(ROOT, 'projects', 'demo');
const QA = path.join(ROOT, 'core', 'bin', 'qa.js');
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();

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

/** Chạy `qa test` trong thư mục project, trả {code, out} */
function runQaTest(dir, env = {}) {
  const r = spawnSync(process.execPath, [QA, 'test', '--project=chromium'], {
    cwd: dir, encoding: 'utf8', timeout: 240_000,
    env: { ...process.env, CI: '', TEST_ENV: 'test', DEMO_USER: 'lan', DEMO_PASS: 'demo', ...env },
  });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

test('TC-DEMO-01 projects/demo chỉ có file cấu hình, web mẫu và Excel: không có file .ts/.js mã test; project.json hợp lệ', () => {
  const files = fs.readdirSync(DEMO, { recursive: true }).map((f) => String(f).replace(/\\/g, '/'));
  assert.deepEqual(files.filter((f) => /\.(ts|mts|cts)$/.test(f)), [], 'không có file .ts');
  // .js chỉ được nằm trong web mẫu app/ (mã của trang web, không phải mã test)
  assert.deepEqual(files.filter((f) => /\.m?js$/.test(f) && !f.startsWith('app/')), []);
  for (const need of ['project.json', 'config/modules.json', 'config/labels.json', 'config/harvest.json', 'specs/modules/Customer.xlsx', 'app/login.html']) {
    assert.ok(fs.existsSync(path.join(DEMO, need)), `thiếu ${need}`);
  }
  const p = JSON.parse(fs.readFileSync(path.join(DEMO, 'project.json'), 'utf8'));
  assert.equal(p.localApp.dir, 'app');
  assert.match(p.environments.test.baseUrl, /^http:\/\/127\.0\.0\.1:\d+$/);
});

test('TC-DEMO-02 chạy testcase demo bằng "qa test": tự bật web mẫu, đăng nhập theo project.json, 2 testcase xanh', { skip: noBrowserSkip() }, () => {
  const r = runQaTest(DEMO);
  try {
    assert.equal(r.code, 0, r.out.slice(-3000));
    assert.match(r.out, /3 passed/, 'đăng nhập + TC-CUSTOMER-001 + TC-CUSTOMER-002');
    const latest = JSON.parse(fs.readFileSync(path.join(DEMO, 'results', 'latest-results.json'), 'utf8'));
    assert.equal(latest.summary.failed, 0);
    assert.ok(latest.tests.some((t) => /TC-CUSTOMER-001/.test(t.id ?? t.title ?? '')), 'kết quả có TC-CUSTOMER-001');
  } finally {
    for (const d of ['results', '.auth', 'test-results', 'playwright-report', '.runner']) fs.rmSync(path.join(DEMO, d), { recursive: true, force: true });
  }
});

test('TC-DEMO-03 tiêu chí (a): project thứ ba "demo2" tạo chỉ bằng chép cấu hình, đổi tên và cổng, chạy xanh, lõi không đổi', { skip: noBrowserSkip() }, () => {
  const coreBefore = git('status', '--porcelain', '--', 'core');
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'demo2-'));
  const dir = path.join(base, 'projects', 'demo2');
  try {
    fs.cpSync(DEMO, dir, { recursive: true, filter: (f) => !/[\\/](results|\.auth|\.runner|test-results|playwright-report)([\\/]|$)/.test(f) && !/\.env\.test$/.test(f) });
    const pj = path.join(dir, 'project.json');
    const p = JSON.parse(fs.readFileSync(pj, 'utf8'));
    Object.assign(p, { name: 'demo2', title: 'Demo 2' });
    p.localApp.port = 4320;
    p.environments.test.baseUrl = 'http://127.0.0.1:4320';
    p.roles[0].userVar = 'SHOP2_USER'; p.roles[0].passVar = 'SHOP2_PASS';
    fs.writeFileSync(pj, JSON.stringify(p, null, 2));
    const r = runQaTest(dir, { SHOP2_USER: 'mai', SHOP2_PASS: 'x', DEMO_USER: '', DEMO_PASS: '' });
    assert.equal(r.code, 0, r.out.slice(-3000));
    assert.match(r.out, /Demo 2: môi trường TEST \(http:\/\/127\.0\.0\.1:4320\)/);
    assert.match(r.out, /3 passed/);
    assert.ok(fs.existsSync(path.join(dir, 'results', 'latest-results.json')), 'kết quả ghi trong project demo2');
    assert.equal(git('status', '--porcelain', '--', 'core'), coreBefore, 'git diff core/ không đổi');
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
});
