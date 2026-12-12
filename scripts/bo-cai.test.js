/**
 * Test bộ cài dùng chung (G-29, G-30): kiểm tĩnh nội dung các file .bat (không chạy được cmd.exe trên CI Linux)
 * và kiểm thật bộ phát hiện "máy đang bận" (Workbench mở / lượt chạy đang giữ khoá).
 * Chạy: node --test scripts/bo-cai.test.js
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { checkBusy } = require('./kiem-may-ban');

const ROOT = path.resolve(__dirname, '..');
const BATS = ['cai-dat.bat', 'mo-workbench.bat', 'chuyen-may-tach-loi.bat'];
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
/** Dòng lệnh thật (bỏ rem, ::, dòng trống) */
const lines = (txt) => txt.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^(rem\b|::)/i.test(l));

test('TC-BAT-01 mọi bước npm/tsx/playwright/migrate trong .bat đều kiểm lỗi ngay dòng sau và dừng', () => {
  for (const f of BATS) {
    const L = lines(read(f));
    L.forEach((l, i) => {
      if (/^call\s+(npm|"?node_modules|"?\.\.\\\.\.\\node_modules)/i.test(l) && !/core\\server\.ts/.test(l)) {
        assert.match(L[i + 1] ?? '', /^if (not )?errorlevel 1/i, `${f}: sau "${l}" phải kiểm errorlevel`);
      }
    });
  }
});

test('TC-BAT-02 không dùng npx trong .bat (npx có thể hỏi "Need to install ... Ok to proceed?" và cài sai bản)', () => {
  for (const f of BATS) assert.doesNotMatch(read(f), /\bnpx\b/i, f);
  const ps = read('scripts/run-nightly.ps1');
  for (const m of ps.match(/^\s*npx .*$/gm) ?? []) assert.match(m, /npx --no-install /, `run-nightly: ${m.trim()}`);
});

test('TC-BAT-03 cai-dat.bat: kiểm máy bận TRƯỚC npm ci; kiểm thư viện đủ SAU npm ci; chuyển file cũ trước khi tạo .env mới; không ghi đè .env có sẵn', () => {
  const L = lines(read('cai-dat.bat'));
  const idx = (re) => L.findIndex((l) => re.test(l));
  const busy = idx(/kiem-may-ban\.js/);
  const ci = idx(/^call npm ci$/);
  assert.ok(busy > 0 && busy < ci, 'kiểm bận trước npm ci');
  for (const need of ['@playwright\\test\\package.json', '.bin\\playwright.cmd', '.bin\\tsx.cmd', '@qa\\core\\package.json']) {
    const i = L.findIndex((l) => l.includes(need) && /^if not exist/i.test(l));
    assert.ok(i > ci, `kiểm có ${need} sau npm ci`);
  }
  const mig = idx(/migrate-layout\.ts --to %PROJ% --backup-auto/);
  const copy = idx(/^copy \/y .*\.env\.example/);
  const keep = idx(/^if exist "%ENVF%" goto :env_ok/);
  assert.ok(mig > ci && keep > mig && copy > keep, 'thứ tự: npm ci → chuyển file cũ (có sao lưu) → chỉ tạo .env khi chưa có');
});

test('TC-BAT-04 .bat không dùng biến vừa set bên trong khối ( ) (lỗi %VAR% không cập nhật) và mọi goto có nhãn', () => {
  for (const f of BATS) {
    const txt = read(f);
    const labels = new Set((txt.match(/^:(\w+)/gm) ?? []).map((s) => s.slice(1).toLowerCase()));
    for (const m of txt.matchAll(/goto :?(\w+)/gi)) if (m[1].toLowerCase() !== 'eof') assert.ok(labels.has(m[1].toLowerCase()), `${f}: thiếu nhãn :${m[1]}`);
    let depth = 0; const setIn = new Set();
    for (const raw of txt.split(/\r?\n/)) {
      const l = raw.trim();
      if (/^rem\b/i.test(l)) continue;
      if (depth > 0) {
        const s = l.match(/^set\s+"?(\w+)=/i); if (s) setIn.add(s[1].toUpperCase());
        for (const v of setIn) assert.ok(!l.includes(`%${v}%`), `${f}: dùng %${v}% trong cùng khối vừa set`);
        assert.ok(!/%errorlevel%/i.test(l), `${f}: %ERRORLEVEL% trong khối ( )`);
      }
      depth += (l.match(/\($/) ? 1 : 0) - (/^\)/.test(l) ? 1 : 0);
      if (depth === 0) setIn.clear();
    }
    assert.equal(depth, 0, `${f}: ngoặc ( ) không khớp`);
  }
});

test('TC-BAT-05 bộ cài dùng chung: nhận tên project, không gắn cứng đường dẫn projects\\fms ngoài giá trị mặc định', () => {
  for (const f of ['cai-dat.bat', 'mo-workbench.bat']) {
    const t = read(f);
    assert.match(t, /set "PROJ=%~1"/, f);
    assert.match(t, /if "%PROJ%"=="" set "PROJ=fms"/, f);
    assert.doesNotMatch(t, /projects\\fms/i, `${f}: không gắn cứng projects\\fms`);
  }
  const ps = read('scripts/run-nightly.ps1');
  assert.match(ps, /\[string\]\$Project = "fms"/);
  assert.doesNotMatch(ps, /projects\/fms/);
});

test('TC-BAT-06 kiem-may-ban: báo bận khi cổng Workbench đang mở hoặc có khoá lượt chạy của tiến trình còn sống', async () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'busy-'));
  const srv = net.createServer().listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  const port = srv.address().port;
  try {
    let r = await checkBusy(repo, port);
    assert.equal(r.length, 1); assert.match(r[0], /Workbench đang mở/);
    await new Promise((res) => srv.close(res));
    assert.deepEqual(await checkBusy(repo, port), [], 'đóng Workbench thì rảnh');
    const lock = path.join(repo, 'projects', 'fms', '.runner');
    fs.mkdirSync(lock, { recursive: true });
    fs.writeFileSync(path.join(lock, 'run.lock'), JSON.stringify({ pid: process.pid, holder: 'Suite ALL-PARTNER', startedAt: '' }));
    r = await checkBusy(repo, port);
    assert.equal(r.length, 1); assert.match(r[0], /Đang có lượt chạy test \(Suite ALL-PARTNER\)/);
    fs.writeFileSync(path.join(lock, 'run.lock'), JSON.stringify({ pid: 999999, holder: 'cũ', startedAt: '' }));
    assert.deepEqual(await checkBusy(repo, port), [], 'khoá của tiến trình đã tắt thì bỏ qua');
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
});

test('TC-BAT-07 G-35 xuống dòng cố định: mã lưu LF, .bat/.ps1 ra CRLF trên máy, không file chữ nào lưu CRLF trong repo; cai-dat.bat tắt core.fileMode', () => {
  const { execFileSync } = require('node:child_process');
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' });
  const eol = (f) => git('check-attr', 'eol', '--', f).trim().split(': ').pop();
  assert.equal(eol('core/bin/qa.js'), 'lf');
  assert.equal(eol('core/server.ts'), 'lf');
  assert.equal(eol('.githooks/pre-push'), 'lf');
  assert.equal(eol('cai-dat.bat'), 'crlf');
  assert.equal(eol('scripts/run-nightly.ps1'), 'crlf');
  assert.equal(git('check-attr', 'binary', '--', 'x.xlsx').trim().split(': ').pop(), 'set');
  // File chữ đã commit mà còn CRLF trong repo thì Windows sẽ thấy "đã sửa" dù không ai sửa
  const crlf = git('ls-files', '--eol').split('\n').filter((l) => l.startsWith('i/crlf')).map((l) => l.split('\t').pop());
  assert.deepEqual(crlf, [], `file còn CRLF trong repo (chạy git add --renormalize .): ${crlf.join(', ')}`);
  assert.match(read('cai-dat.bat'), /git config core\.fileMode false/);
});

test('TC-BAT-08 Q-GATE: cai-dat.bat và mo-workbench.bat có chế độ /ci không hỏi (không pause, không Notepad, không mở trình duyệt); mo-workbench /ci bật Workbench thật rồi tắt', async () => {
  for (const f of ['cai-dat.bat', 'mo-workbench.bat']) {
    const t = read(f);
    assert.match(t, /if \/i "%~1"=="\/ci" set "QA_CI=1"/, f);
    assert.match(t, /if \/i "%~2"=="\/ci" set "QA_CI=1"/, f);
    for (const l of lines(t)) if (/\bpause\b/i.test(l) && !/pause >nul/i.test(l)) assert.match(l, /^if not defined QA_CI pause$/i, `${f}: "${l}" phải bỏ qua khi /ci`);
  }
  const cai = lines(read('cai-dat.bat'));
  const np = cai.findIndex((l) => /^notepad /i.test(l));
  assert.ok(cai.slice(0, np).reverse().find((l) => /QA_CI/.test(l)) === 'if defined QA_CI goto :done', 'bỏ Notepad khi /ci');
  const mo = lines(read('mo-workbench.bat'));
  assert.ok(mo.indexOf('if defined QA_CI goto :ci_check') < mo.findIndex((l) => /^start "" powershell/.test(l)), 'không mở trình duyệt khi /ci');
  const { kiemWorkbench } = require('./kiem-workbench');
  const port = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  // fms: không có web mẫu localApp (demo bật cổng 4310, đụng TC-DEMO-02 chạy song song)
  const r = await kiemWorkbench('fms', port);
  assert.ok(r.ok, r.log);
  assert.equal((await kiemWorkbench('khong-co-project', port)).ok, false);
});
