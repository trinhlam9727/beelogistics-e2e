/**
 * Test chuyển máy sang bản tách lõi (TC-MIG-01..07). Giả lập đúng tình huống máy Trinh:
 * máy ở bản PR 39 (bố cục cũ), 3 file chưa commit (labels.json, modules.json sửa; Excel Inquiry mới),
 * file bí mật .env.test/.auth/.runner ở gốc repo; main trên "GitHub" đã tách lõi và có thay đổi mới ở labels.json.
 * Chạy: node --test scripts/chuyen-may-tach-loi.test.js
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { main } = require('./chuyen-may-tach-loi');

process.env.QA_MAY = 'may-trinh';
const HOOK = fs.readFileSync(path.join(__dirname, '..', '.githooks', 'pre-push'), 'utf8');
const g = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const w = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const r = (f) => fs.readFileSync(f, 'utf8');
const quiet = async (fn) => { const o = console.log; console.log = () => {}; try { return await fn(); } finally { console.log = o; } };

function labels(extra = {}) {
  const screens = {};
  for (let i = 1; i <= 30; i++) screens[`/screen/${i}`] = { elements: [{ label: `Field ${i}`, role: 'textbox' }] };
  return JSON.stringify({ screens: { ...screens, ...extra } }, null, 2) + '\n';
}
const XLSX = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 1, 2, 3, 255, 254, 10, 13, 0]);

/** origin (bare) + máy cũ (clone ở bố cục cũ) + main trên origin đã tách lõi */
function world({ mainTouchesLabelLine } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'mig-'));
  const origin = path.join(base, 'origin.git');
  const dev = path.join(base, 'dev');
  const pc = path.join(base, 'beelogistics-e2e');
  g(base, 'init', '-q', '--bare', '-b', 'main', origin);
  g(base, 'clone', '-q', origin, dev);
  for (const d of [dev]) { g(d, 'config', 'user.email', 'd@x'); g(d, 'config', 'user.name', 'd'); }
  // Bố cục cũ (PR 39)
  w(path.join(dev, '.gitignore'), 'node_modules/\n.env.*\n!config/.env.example\n.auth/\n/results/\n/.runner/\n.runner/\n');
  w(path.join(dev, '.githooks', 'pre-push'), HOOK);
  fs.chmodSync(path.join(dev, '.githooks', 'pre-push'), 0o755);
  w(path.join(dev, 'package.json'), '{"name":"x"}\n');
  w(path.join(dev, 'package-lock.json'), '{"v":1}\n');
  w(path.join(dev, 'config', 'labels.json'), labels());
  w(path.join(dev, 'config', 'modules.json'), '{\n  "modules": [\n    "Partner"\n  ]\n}\n');
  w(path.join(dev, 'config', 'harvest.json'), '{\n  "screens": []\n}\n');
  w(path.join(dev, 'config', '.env.example'), 'BASE_URL=\n');
  w(path.join(dev, 'specs', 'modules', 'sales', 'Quotation.xlsx'), 'quotation-v1');
  w(path.join(dev, 'workbench', 'ui.ts'), 'old ui\n');
  g(dev, 'add', '-A'); g(dev, 'commit', '-qm', 'PR 39'); g(dev, 'push', '-q', 'origin', 'main');
  // Máy Trinh clone ở bản cũ
  g(base, 'clone', '-q', origin, pc);
  g(pc, 'config', 'user.email', 't@x'); g(pc, 'config', 'user.name', 't'); g(pc, 'config', 'core.hooksPath', '.githooks');
  // main tách lõi (PR 41+)
  fs.mkdirSync(path.join(dev, 'projects', 'fms'), { recursive: true });
  for (const f of ['config', 'specs']) g(dev, 'mv', f, `projects/fms/${f}`);
  g(dev, 'mv', 'workbench', 'core');
  w(path.join(dev, 'projects', 'fms', 'project.json'), '{"name":"fms"}\n');
  if (mainTouchesLabelLine) {
    const f = path.join(dev, 'projects', 'fms', 'config', 'modules.json');
    w(f, r(f).replace('"Partner"', '"Partner",\n    "Tariff"'));
  } else {
    const f = path.join(dev, 'projects', 'fms', 'config', 'labels.json');
    w(f, r(f).replace('"Field 1"', '"Field 1 (main)"'));
  }
  g(dev, 'add', '-A'); g(dev, 'commit', '-qm', 'S.1 tách lõi'); g(dev, 'push', '-q', 'origin', 'main');
  const mainSha = g(dev, 'rev-parse', 'HEAD');
  // 3 thay đổi chưa commit + file bí mật trên máy Trinh
  w(path.join(pc, 'config', 'labels.json'), labels({ '/sales/inquiry': { elements: [{ label: 'Inquiry No', role: 'textbox' }] } }));
  w(path.join(pc, 'config', 'modules.json'), '{\n  "modules": [\n    "Partner",\n    "Inquiry"\n  ]\n}\n');
  w(path.join(pc, 'specs', 'modules', 'sales', 'Inquiry.xlsx'), XLSX);
  w(path.join(pc, 'config', '.env.test'), 'BASE_URL=https://test\nOPS_PASS=bimat\n');
  w(path.join(pc, '.auth', 'ops.json'), '{"cookies":[]}');
  w(path.join(pc, '.runner', 'workbench-settings.json'), '{"pin":"hash"}');
  w(path.join(pc, 'package-lock.json'), '{"v":2}\n'); // npm install tự sửa
  return { base, origin, pc, mainSha, oldSha: g(pc, 'rev-parse', 'HEAD') };
}

const snapshot = (pc) => ({ status: g(pc, 'status', '--porcelain', '--untracked-files=all', '--ignored'), head: g(pc, 'rev-parse', 'HEAD'), branch: g(pc, 'rev-parse', '--abbrev-ref', 'HEAD'), labels: r(path.join(pc, 'config', 'labels.json')) });
const backups = (base) => fs.readdirSync(base).filter((d) => d.includes('-sao-luu-'));

test('TC-MIG-01 chỉ kiểm (mặc định): không đổi gì trên máy, báo đúng 3 file và chỗ mới', async () => {
  const W = world();
  const before = snapshot(W.pc);
  const lines = [];
  const o = console.log; console.log = (s) => lines.push(String(s));
  let code; try { code = await main(['--repo', W.pc]); } finally { console.log = o; }
  assert.equal(code, 0);
  assert.deepEqual(snapshot(W.pc), before, 'trạng thái git và file không đổi');
  assert.deepEqual(backups(W.base), [], 'không tạo thư mục sao lưu');
  const txt = lines.join('\n');
  assert.match(txt, /chưa đồng bộ: 3 file/);
  assert.match(txt, /config\/labels\.json \(sửa\)\s+→\s+projects\/fms\/config\/labels\.json/);
  assert.match(txt, /specs\/modules\/sales\/Inquiry\.xlsx \(mới\)\s+→\s+projects\/fms\/specs\/modules\/sales\/Inquiry\.xlsx/);
  assert.match(txt, /config\/\.env\.test, \.auth, \.runner/);
  assert.match(txt, /chậm hơn main trên GitHub 1 commit/);
});

test('TC-MIG-02 chạy thật: sao lưu, đẩy nhánh wb/ (qua hook), sang bố cục mới, 3 file còn nguyên ở projects/fms, main không bị đụng', async () => {
  const W = world();
  const code = await quiet(() => main(['--chay', '--yes', '--khong-npm', '--repo', W.pc]));
  assert.equal(code, 0);
  const pc = W.pc;
  const branch = g(pc, 'rev-parse', '--abbrev-ref', 'HEAD');
  assert.match(branch, /^wb\/may-trinh-tach-loi-\d{8}-\d{6}$/);
  // 3 file đúng chỗ mới, đúng nội dung; thay đổi mới của main vẫn còn
  const lab = JSON.parse(r(path.join(pc, 'projects/fms/config/labels.json')));
  assert.ok(lab.screens['/sales/inquiry'], 'màn Inquiry đã thu còn');
  assert.equal(lab.screens['/screen/1'].elements[0].label, 'Field 1 (main)', 'thay đổi của main còn');
  assert.match(r(path.join(pc, 'projects/fms/config/modules.json')), /"Inquiry"/);
  assert.deepEqual(fs.readFileSync(path.join(pc, 'projects/fms/specs/modules/sales/Inquiry.xlsx')), XLSX, 'Excel giữ nguyên từng byte');
  assert.ok(!fs.existsSync(path.join(pc, 'config/labels.json')) && !fs.existsSync(path.join(pc, 'specs')), 'không còn dữ liệu ở chỗ cũ');
  assert.equal(g(pc, 'status', '--porcelain'), '', 'mọi thay đổi đã commit');
  // file bí mật chuyển vào project, không vào git
  assert.match(r(path.join(pc, 'projects/fms/config/.env.test')), /OPS_PASS=bimat/);
  assert.ok(fs.existsSync(path.join(pc, 'projects/fms/.auth/ops.json')) && fs.existsSync(path.join(pc, 'projects/fms/.runner/workbench-settings.json')));
  assert.equal(g(pc, 'ls-files', '--', '*.env.test'), '');
  // sao lưu ngoài repo
  const [bk] = backups(W.base);
  assert.ok(bk, 'có thư mục sao lưu');
  const files = path.join(W.base, bk, 'files');
  assert.match(r(path.join(files, 'config/.env.test')), /bimat/);
  assert.ok(fs.existsSync(path.join(files, 'specs/modules/sales/Inquiry.xlsx')) && fs.existsSync(path.join(files, 'config/labels.json')));
  assert.equal(r(path.join(files, 'package-lock.json')), '{"v":2}\n');
  const info = JSON.parse(r(path.join(W.base, bk, 'trang-thai.json')));
  assert.equal(info.head, W.oldSha);
  // GitHub: main không đổi; có 2 nhánh wb/
  assert.equal(g(W.origin, 'rev-parse', 'main'), W.mainSha, 'main trên GitHub không bị đẩy');
  const remote = g(W.origin, 'branch', '--list', 'wb/*').split('\n').map((s) => s.trim()).sort();
  assert.equal(remote.length, 2);
  assert.match(remote[0], /^wb\/may-trinh-tach-loi-/); assert.match(remote[1], /^wb\/may-trinh-truoc-tach-loi-/);
  assert.equal(g(pc, 'rev-parse', 'main'), W.mainSha, 'main trên máy theo kịp GitHub');
  assert.throws(() => g(pc, 'push', 'origin', 'HEAD:main'), /CHẶN/, 'hook pre-push vẫn bật trên máy sau khi chuyển');
});

test('TC-MIG-03 trùng với main: dừng, máy về nhánh có thay đổi của người dùng, không mất gì', async () => {
  const W = world({ mainTouchesLabelLine: true });
  const code = await quiet(() => main(['--chay', '--yes', '--khong-npm', '--khong-day', '--repo', W.pc]));
  assert.equal(code, 4);
  const pc = W.pc;
  assert.match(g(pc, 'rev-parse', '--abbrev-ref', 'HEAD'), /^wb\/may-trinh-truoc-tach-loi-/);
  assert.equal(g(pc, 'status', '--porcelain'), '', 'không kẹt giữa chừng gộp');
  assert.match(r(path.join(pc, 'config/modules.json')), /"Inquiry"/);
  assert.ok(r(path.join(pc, 'config/labels.json')).includes('/sales/inquiry'));
  assert.deepEqual(fs.readFileSync(path.join(pc, 'specs/modules/sales/Inquiry.xlsx')), XLSX);
  assert.ok(fs.existsSync(path.join(pc, 'config/.env.test')), 'file bí mật chưa bị chuyển');
  assert.equal(backups(W.base).length, 1);
  assert.equal(g(W.origin, 'branch', '--list', 'wb/*'), '', '--khong-day: không đẩy gì');
});

test('TC-MIG-04 quay lại: máy về đúng commit, nhánh và 3 file đang sửa như lúc sao lưu', async () => {
  const W = world();
  const before = snapshot(W.pc);
  await quiet(() => main(['--chay', '--yes', '--khong-npm', '--khong-day', '--repo', W.pc]));
  assert.equal(backups(W.base).length, 1);
  // không ghi thư mục: tự lấy bản sao lưu mới nhất cạnh repo (lựa chọn QL trên .bat)
  const code = await quiet(() => main(['--quay-lai', '--yes', '--khong-npm', '--repo', W.pc]));
  assert.equal(code, 0);
  const after = snapshot(W.pc);
  assert.equal(after.head, before.head); assert.equal(after.branch, before.branch); assert.equal(after.labels, before.labels);
  assert.deepEqual(fs.readFileSync(path.join(W.pc, 'specs/modules/sales/Inquiry.xlsx')), XLSX);
  assert.match(r(path.join(W.pc, 'config/.env.test')), /bimat/);
});

test('TC-MIG-05 máy đã ở bố cục mới (máy Trinh 12/12): chỉ chuyển file cục bộ sót lại, không đụng git và 3 file đang sửa', async () => {
  const W = world();
  const pc = W.pc;
  // giả lập: đã pull bản mới, sau đó sửa 3 file ở chỗ mới; .env.test vẫn sót ở chỗ cũ
  for (const f of ['config/labels.json', 'config/modules.json', 'package-lock.json']) g(pc, 'checkout', '--', f);
  fs.rmSync(path.join(pc, 'specs/modules/sales/Inquiry.xlsx'), { force: true });
  g(pc, 'pull', '-q', '--ff-only');
  w(path.join(pc, 'projects/fms/config/harvest.json'), '{\n  "screens": ["/sales/inquiry"]\n}\n');
  w(path.join(pc, 'projects/fms/config/modules.json'), '{"modules":["Partner","Inquiry"]}\n');
  w(path.join(pc, 'projects/fms/specs/modules/sales/Inquiry.xlsx'), XLSX);
  const st0 = g(pc, 'status', '--porcelain', '--untracked-files=all');
  const head0 = g(pc, 'rev-parse', 'HEAD');
  const code = await quiet(() => main(['--chay', '--yes', '--khong-npm', '--repo', pc]));
  assert.equal(code, 0);
  assert.equal(g(pc, 'rev-parse', 'HEAD'), head0, 'không commit, không pull');
  assert.equal(g(pc, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main');
  assert.equal(g(pc, 'status', '--porcelain', '--untracked-files=all'), st0, '3 file đang sửa giữ nguyên');
  assert.match(r(path.join(pc, 'projects/fms/config/.env.test')), /bimat/);
  assert.ok(!fs.existsSync(path.join(pc, '.auth')) && !fs.existsSync(path.join(pc, 'config/.env.test')));
  assert.equal(g(W.origin, 'branch', '--list', 'wb/*'), '', 'không đẩy gì');
  assert.equal(backups(W.base).length, 1);
});

test('TC-MIG-06 Lead chuyển nhánh wb/ bố cục cũ đã đẩy lên GitHub sang projects/fms', async () => {
  const W = world();
  const pc = W.pc;
  g(pc, 'checkout', '-q', '-b', 'wb/may-trinh-20261212');
  g(pc, 'add', 'config/labels.json', 'config/modules.json', 'specs/modules/sales/Inquiry.xlsx');
  g(pc, 'commit', '-qm', 'nhãn');
  g(pc, 'push', '-q', 'origin', 'wb/may-trinh-20261212');
  const lead = path.join(W.base, 'lead');
  g(W.base, 'clone', '-q', W.origin, lead); g(lead, 'config', 'user.email', 'l@x'); g(lead, 'config', 'user.name', 'l');
  const code = await quiet(() => main(['--chuyen-nhanh', 'wb/may-trinh-20261212', '--repo', lead]));
  assert.equal(code, 0);
  assert.equal(g(lead, 'rev-parse', '--abbrev-ref', 'HEAD'), 'wb/may-trinh-20261212-projects-fms');
  const changed = g(lead, 'diff', '--name-only', 'origin/main', 'HEAD').split('\n').sort();
  assert.deepEqual(changed, ['projects/fms/config/labels.json', 'projects/fms/config/modules.json', 'projects/fms/specs/modules/sales/Inquiry.xlsx']);
});

test('TC-MIG-07 có file code bị sửa: chỉ kiểm báo chặn, chạy thật cũng không đổi gì', async () => {
  const W = world();
  w(path.join(W.pc, 'workbench/ui.ts'), 'sửa tay\n');
  const before = snapshot(W.pc);
  assert.equal(await quiet(() => main(['--repo', W.pc])), 3);
  assert.equal(await quiet(() => main(['--chay', '--yes', '--khong-npm', '--repo', W.pc])), 3);
  assert.deepEqual(snapshot(W.pc), before);
  assert.deepEqual(backups(W.base), []);
});
