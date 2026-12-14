/**
 * U.15.6 – test giao diện Workbench bằng trình duyệt thật (TC-WB-UI-10..16; UI01, UI02 ở workbench.test.ts).
 * Mỗi test dựng một bản sao project FMS trong thư mục tạm (cấu hình, testcase, suite), mở Workbench qua máy chủ http cục bộ
 * gọi handleWorkbench, rồi bấm như người dùng. Không vào môi trường test, không cần tài khoản thật.
 * Đặt WB_SHOTS=<thư mục> để lưu ảnh màn hình 1280 và 1400 của cả hai chế độ (dùng cho tài liệu 08 và 10).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as http from 'node:http';
import type { Browser, Page } from '@playwright/test';

const REPO = path.resolve(__dirname, '..', '..');
// G-39: dữ liệu lấy từ bản chụp đóng băng, không từ projects/fms thật (QA thêm màn/testcase thì test không đỏ)
const PROJ = path.join(__dirname, 'fixtures', 'fms-snapshot');

function chromiumExe(): string | null {
  const exe = process.env.WB_TEST_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : '');
  if (exe) return exe;
  try { return fs.existsSync(require('playwright').chromium.executablePath()) ? '' : null; } catch { return null; }
}

/** Bản sao project FMS gọn: project.json, config, specs, qa, flows. Mật khẩu giả để kiểm lịch sử không lộ giá trị. */
function makeProject(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wbui-'));
  const proj = path.join(dir, 'projects', 'fms');
  fs.mkdirSync(proj, { recursive: true });
  fs.copyFileSync(path.join(PROJ, 'project.json'), path.join(proj, 'project.json'));
  for (const d of ['config', 'specs', 'qa', 'flows']) {
    if (fs.existsSync(path.join(PROJ, d))) fs.cpSync(path.join(PROJ, d), path.join(proj, d), { recursive: true, filter: (src) => !/\.env\.|labels\.harvested/.test(path.basename(src)) || /\.example$/.test(src) });
  }
  // Project thứ hai cùng thư mục projects/ để trang 1.1 có hai dòng
  fs.mkdirSync(path.join(dir, 'projects', 'demo', 'config'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'projects', 'demo', 'project.json'), JSON.stringify({ name: 'demo', title: 'Dự án mẫu', roles: [] }));
  return proj;
}

interface Ctx { url: string; dir: string; browser: Browser }
async function withWorkbench(t: { skip: (m: string) => void }, fn: (c: Ctx) => Promise<void>) {
  const exe = chromiumExe();
  if (exe === null) { t.skip('máy không có Chromium cho Playwright'); return; }
  const dir = makeProject();
  const prev = { QA_PROJECT_DIR: process.env.QA_PROJECT_DIR, TEST_ENV: process.env.TEST_ENV, cwd: process.cwd() };
  process.env.QA_PROJECT_DIR = dir; process.env.TEST_ENV = 'test'; process.chdir(dir);
  const { handleWorkbench } = await import('./api');
  const srv = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    try { if (!(await handleWorkbench(req, res, url))) { res.writeHead(404); res.end(); } } catch (e) { res.writeHead(500); res.end(String(e)); }
  });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  try {
    await fn({ url: `http://127.0.0.1:${(srv.address() as { port: number }).port}/workbench`, dir, browser });
  } finally {
    await browser.close(); srv.close();
    process.chdir(prev.cwd);
    for (const k of ['QA_PROJECT_DIR', 'TEST_ENV'] as const) { if (prev[k] === undefined) delete process.env[k]; else process.env[k] = prev[k]; }
    rmTemp(path.dirname(path.dirname(dir)));
  }
}

/** Xóa thư mục tạm của test. Windows: tiến trình con mà trang vừa mở gọi (git, kiểm trình duyệt) còn đứng trong thư mục
 *  vài trăm ms sau khi đóng trình duyệt, xóa ngay sẽ EPERM/EBUSY (CI windows run 49019970506) → thử lại tới ~10 giây. */
function rmTemp(dir: string) {
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 40, retryDelay: 250 });
}

async function open(c: Ctx, width = 1280): Promise<Page> {
  const page = await c.browser.newPage({ viewport: { width, height: 900 } });
  page.on('dialog', (d) => d.dismiss());
  await page.goto(c.url);
  await page.locator('#h-units tr').first().waitFor();
  return page;
}
/** Chờ toast "ok" MỚI (Design System 8.10): đếm số toast đã hiện trên trang, không nhầm toast của thao tác trước */
const seenToasts = new WeakMap<Page, number>();
async function okToast(page: Page) {
  const seen = seenToasts.get(page) ?? 0;
  await page.waitForFunction((n) => Number(document.body.dataset.toasts || 0) > n, seen);
  const r = await page.evaluate(() => ({ n: Number(document.body.dataset.toasts), kind: document.body.dataset.lastToast }));
  seenToasts.set(page, r.n);
  assert.equal(r.kind, 'ok', 'thông báo là thành công');
}
async function advanced(dir: string) {
  const { setLeadPin, setMode } = await import('./mode');
  void dir;
  setLeadPin('2468', undefined, 'Trinh');
  assert.equal(setMode('nang-cao', '2468', 'Trinh').ok, true);
}
/** Các trang của menu, theo thứ tự hiện trên menu */
const MENU = ['home', 'project', 'modules', 'labels', 'env', 'pin', 'sync', 'health', 'tc', 'suite', 'plan', 'run', 'results'];
const ADV_MENU = ['lint', 'tech'];
const visibleSections = (page: Page) => page.$$eval('main > section', (s) => s.filter((x) => (x as HTMLElement).offsetParent !== null || getComputedStyle(x).display !== 'none').map((x) => x.id));

test('TC-WB-UI-10 mở Workbench vào Tổng quan; menu trái có nhóm 1–4, nhóm 5 Nâng cao ẩn với Người mới; chân menu ghi project, môi trường, chế độ', async (t) => withWorkbench(t, async (c) => {
  const page = await open(c);
  assert.deepEqual(await visibleSections(page), ['v-home']);
  const groups = await page.locator('#menu .grp:visible').allTextContents();
  assert.deepEqual(groups.map((x) => x.trim().toLowerCase()), ['1. thiết lập hệ thống', '2. testcase', '3. suite & plan', '4. chạy & kết quả']);
  assert.equal(await page.locator('#t-lint').isVisible(), false, 'mục 5.1 chỉ hiện ở Nâng cao');
  await page.waitForFunction(() => document.getElementById('f-env')!.textContent !== '');
  assert.equal(await page.locator('#f-env').textContent(), 'TEST');
  assert.equal(await page.locator('#f-mode').textContent(), 'Người mới');
  assert.match((await page.locator('#f-project').textContent()) ?? '', /FMS|Oxen/i);
  await page.close();
}));

test('TC-WB-UI-11 mỗi mục menu mở đúng một trang riêng, có đầu trang đúng mã mục (không trộn nhóm cấu hình)', async (t) => withWorkbench(t, async (c) => {
  await advanced(c.dir);
  const page = await open(c);
  for (const name of [...MENU, ...ADV_MENU]) {
    await page.click('#t-' + name);
    assert.deepEqual(await visibleSections(page), ['v-' + name], 'mục ' + name);
    assert.ok(((await page.locator('#t-' + name).getAttribute('class')) ?? '').split(' ').includes('on'), 'mục đang mở được tô');
    const code = (await page.locator('#v-' + name + ' .phead .pc').textContent())!.trim();
    const menuCode = (await page.locator('#t-' + name + ' .code').textContent())!.trim();
    assert.equal(code, name === 'home' ? 'Tổng quan' : menuCode, 'đầu trang ' + name + ' cùng mã với menu');
  }
  // Link sâu: /workbench#health mở thẳng Kiểm tra máy (bộ cài dùng link này)
  const p2 = await c.browser.newPage(); await p2.goto(c.url + '#health'); await p2.waitForTimeout(300);
  assert.deepEqual(await visibleSections(p2), ['v-health']);
  await page.close(); await p2.close();
}));

test('TC-WB-UI-12 (N5) chế độ Người mới không hiện chữ kỹ thuật trên mọi trang: lint, HEAD, specs/, .env, BASE_URL, NNN', async (t) => withWorkbench(t, async (c) => {
  // G-43: thư mục project là repo git thật, đang ở nhánh gửi duyệt và có file sửa: trang 1.6 / 1.7 phải nói bằng lời thường
  const { execFileSync } = await import('node:child_process');
  const g = (...a: string[]) => execFileSync('git', a, { cwd: c.dir, stdio: 'ignore' });
  g('init', '-q'); g('checkout', '-q', '-b', 'wb/thu-g43'); g('add', '-A'); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'x');
  fs.writeFileSync(path.join(c.dir, 'config', 'thu-g43.txt'), 'x');
  const page = await open(c);
  const BAD = [/\blint\b/i, /\bHEAD\b/, /specs\//, /\.env\b/, /BASE_URL/, /NNN/, /ALLOW_IRREVERSIBLE/, /\bwb\//, /\bnhánh\b/i, /\bbranch\b/i, /\bcommit\b/i, /\bpush\b/i];
  const found: string[] = [];
  for (const name of MENU) {
    await page.click('#t-' + name);
    // Chờ trang nạp xong rồi mới quét (G-43: trước đây quét lúc bảng Kiểm tra máy chưa hiện)
    if (name === 'health') await page.waitForFunction(() => document.querySelectorAll('#h-body tr').length > 3 && !/Đang kiểm tra/.test(document.getElementById('h-msg')!.textContent ?? ''), null, { timeout: 30_000 });
    else if (name === 'sync') await page.waitForFunction(() => !/Đang kiểm tra/.test(document.getElementById('y-status')!.textContent ?? '') && (document.getElementById('y-status')!.textContent ?? '').trim() !== '', null, { timeout: 30_000 });
    else await page.waitForTimeout(400);
    if (name === 'health') assert.match(await page.locator('#h-body').innerText(), /Máy đang ở bản gửi duyệt, 1 file đã sửa chưa gửi lên/, 'dòng Bản trên máy nói bằng lời thường');
    const text = await page.evaluate(() => document.body.innerText);
    for (const re of BAD) { const m = re.exec(text); if (m) found.push(`${name}: "${text.slice(Math.max(0, m.index - 40), m.index + 30).replace(/\s+/g, ' ')}"`); }
  }
  assert.deepEqual(found, [], 'chữ kỹ thuật lộ ra ở chế độ Người mới');
  await page.close();
}));

test('TC-WB-UI-13 lịch sử thay đổi: đổi tên người dùng, môi trường, tài khoản đều ghi ai/lúc nào/đổi gì; không bao giờ ghi mật khẩu hay PIN', async (t) => withWorkbench(t, async (c) => {
  const page = await open(c);
  // Tên người dùng ở chân menu
  await page.click('#f-userlink'); await page.fill('#f-username', 'Lan'); await page.click('#f-useredit button');
  await page.waitForFunction(() => document.getElementById('f-user')!.textContent === 'Lan');
  // Tài khoản: điền mật khẩu giả cho một vai
  await page.click('#t-env');
  await page.locator('#e-fields input[type=password]').first().waitFor();
  await page.locator('#e-fields input[type=password]').first().fill('MatKhau-Gia-123');
  await page.click('#e-save');
  await okToast(page);
  // Đổi môi trường sang UAT rồi về TEST
  await page.selectOption('#e-env', 'uat'); await okToast(page);
  await page.waitForFunction(() => document.getElementById('f-env')!.textContent === 'UAT');
  await page.selectOption('#e-env', 'test'); await page.waitForFunction(() => document.getElementById('f-env')!.textContent === 'TEST');
  await page.waitForFunction(() => document.querySelectorAll('.hist[data-page="env"] .hist-body tr').length >= 3);
  const rows = await page.locator('.hist[data-page="env"] .hist-body tr').allTextContents();
  assert.equal(rows.length, 3);
  assert.match(rows[0], /Lan.*Đổi môi trường từ UAT sang TEST/);
  assert.match(rows[1], /Đổi môi trường từ TEST sang UAT/);
  assert.match(rows[2], /Cập nhật tài khoản: .*mật khẩu/);
  // Ô tìm trên bảng lịch sử
  await page.fill('.hist[data-page="env"] input.tsearch', 'UAT sang');
  assert.equal(await page.locator('.hist[data-page="env"] .hist-body tr:visible').count(), 1);
  const raw = fs.readFileSync(path.join(c.dir, '.runner', 'audit.jsonl'), 'utf8');
  assert.ok(!raw.includes('MatKhau-Gia-123'), 'lịch sử không chứa mật khẩu');
  for (const line of raw.trim().split('\n')) assert.ok(JSON.parse(line).who && JSON.parse(line).at, 'mỗi dòng có ai và lúc nào');
  await page.close();
}));

test('TC-WB-UI-14 trang 1.2 Module: Lead thêm, đổi tên, đổi thứ tự, xóa module trống trên giao diện; cấu hình module vẫn hợp lệ sau mỗi bước; Người mới không sửa được', async (t) => withWorkbench(t, async (c) => {
  const { lintModules, loadModulesCfg } = await import('./modules');
  const lintErrors = () => lintModules().filter((f) => f.level === 'error').map((f) => f.message);
  const before = loadModulesCfg().modules.map((m) => m.id);
  assert.deepEqual(lintErrors(), []);
  // Người mới: không có nút sửa, API từ chối
  let page = await open(c);
  await page.click('#t-modules'); await page.locator('#md-body tr').first().waitFor();
  assert.equal(await page.locator('#md-addmod').isVisible(), false);
  const denied = await page.evaluate(async () => (await fetch('/api/qa/modules', { method: 'POST', headers: { 'x-workbench': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'add', name: 'Thử' }) })).status);
  assert.equal(denied, 403);
  await page.close();

  await advanced(c.dir);
  page = await open(c);
  await page.click('#t-modules'); await page.locator('#md-body tr').first().waitFor();
  // Thêm module có một submodule
  await page.click('#md-addmod'); await page.fill('#md-name', 'Kho bãi'); await page.fill('#md-sub', 'Nhập kho'); await page.click('#md-save');
  await okToast(page);
  assert.deepEqual(lintErrors(), [], 'sau khi thêm');
  const added = loadModulesCfg().modules.at(-1)!;
  assert.equal(added.name, 'Kho bãi'); assert.equal(added.submodules?.[0].name, 'Nhập kho');
  // Đổi tên hiển thị: mã và file giữ nguyên
  const row = page.locator('#md-body tr.mod', { hasText: 'Kho bãi' });
  await row.getByRole('button', { name: 'Đổi tên' }).click(); await page.fill('#md-name', 'Kho hàng'); await page.click('#md-save');
  await okToast(page);
  const renamed = loadModulesCfg().modules.at(-1)!;
  assert.equal(renamed.name, 'Kho hàng'); assert.equal(renamed.id, added.id); assert.equal(renamed.submodules?.[0].file, added.submodules?.[0].file);
  assert.deepEqual(lintErrors(), [], 'sau khi đổi tên');
  // Lên một bậc
  await page.locator('#md-body tr.mod', { hasText: 'Kho hàng' }).getByTitle('Lên một bậc').click();
  await okToast(page);
  const order = loadModulesCfg().modules.map((m) => m.id);
  assert.equal(order.indexOf(added.id), order.length - 2);
  assert.deepEqual(lintErrors(), [], 'sau khi đổi thứ tự');
  // Không có nút Xóa ở submodule duy nhất và ở module còn submodule; API vẫn chặn nếu gọi thẳng, cấu hình không đổi
  assert.equal(await page.locator('#md-body tr', { hasText: '› Nhập kho' }).getByRole('button', { name: 'Xóa' }).count(), 0);
  assert.equal(await page.locator('#md-body tr.mod', { hasText: 'Kho hàng' }).getByRole('button', { name: 'Xóa' }).count(), 0);
  const blocked = await page.evaluate(async (key) => (await (await fetch('/api/qa/modules', { method: 'POST', headers: { 'x-workbench': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'remove', key }) })).json()).error, added.id + '.' + added.submodules![0].id);
  assert.match(blocked, /ít nhất một submodule/);
  // Module chưa có testcase không xóa được khi còn submodule; thêm module không submodule rồi xóa
  await page.click('#md-addmod'); await page.fill('#md-name', 'Tạm'); await page.click('#md-save'); await okToast(page);
  await page.locator('#md-body tr.mod', { hasText: 'Tạm' }).getByRole('button', { name: 'Xóa' }).click();
  await page.waitForFunction(() => !/Tạm/.test(document.getElementById('md-body')!.textContent!));
  assert.deepEqual(lintErrors(), [], 'sau khi xóa');
  // Mọi module cũ còn nguyên
  for (const id of before) assert.ok(loadModulesCfg().modules.some((m) => m.id === id), 'module cũ ' + id);
  // Lịch sử trang 1.2 có đủ việc, mới nhất trước
  await page.waitForFunction(() => document.querySelectorAll('.hist[data-page="modules"] .hist-body tr').length >= 4);
  const hist = await page.locator('.hist[data-page="modules"] .hist-body tr').allTextContents();
  // Trang 1.3: thêm màn cũng ghi lịch sử (ai, màn nào, đường dẫn)
  const lab = await page.evaluate(async () => {
    const H = { 'x-workbench': '1', 'Content-Type': 'application/json' };
    await fetch('/api/qa/units/SALES.QUO/screen', { method: 'POST', headers: H, body: JSON.stringify({ name: 'Quotation List', url: '/sales/quotation/list', kind: 'search', who: 'Trinh' }) });
    return (await (await fetch('/api/qa/audit?page=labels')).json()).entries;
  });
  assert.equal(lab[0].who, 'Trinh'); assert.equal(lab[0].action, 'Thêm màn Quotation List'); assert.match(lab[0].detail, /\/sales\/quotation\/list/);
  assert.match(hist[0], /Đã xóa "Tạm"/); assert.match(hist.join('\n'), /Đã đổi tên "Kho bãi" thành "Kho hàng"/);
  await page.close();
}));

test('TC-WB-UI-15 Màn & nhãn tách 3 tab con; chưa chọn màn thì tab Nhãn có nút về danh sách; trang 1.1 liệt kê project trên máy', async (t) => withWorkbench(t, async (c) => {
  const page = await open(c);
  await page.click('#t-labels'); await page.locator('#l-screens tr').first().waitFor();
  assert.equal(await page.locator('#l-tab-list').isVisible(), true);
  await page.click('#l-tabs button[data-lt="labels"]');
  assert.equal(await page.locator('#l-tab-list').isVisible(), false);
  assert.equal(await page.locator('#l-nolabel').isVisible(), true);
  await page.click('#l-golist');
  assert.equal(await page.locator('#l-tab-list').isVisible(), true);
  await page.click('#l-tabs button[data-lt="hist"]');
  assert.equal(await page.locator('#l-tab-hist').isVisible(), true);
  await page.click('#t-project'); await page.locator('#pj-body tr').nth(1).waitFor();
  const rows = await page.locator('#pj-body tr').allTextContents();
  assert.equal(rows.length, 2);
  assert.ok(rows.some((r) => /Đang mở/.test(r)) && rows.some((r) => /Dự án mẫu.*Cấu hình lỗi/.test(r)), 'project.json thiếu vai: S.5 báo Cấu hình lỗi thay vì Có trên máy');
  await page.close();
}));

// ---------- Design System v2.0.0 (12-design-system.md): kiểm tự động mục 13 ----------
const UI_SOURCES = ['ui.ts', 'ui-home.js', 'ui-setup.js', 'ui-run.js', 'ui-tc.js'];
const stripComments = (src: string) => src.split('\n').map((l) => l.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/ [^'"`]*$/, '')).join('\n');

test('TC-WB-UI-17 (DS 2, 10) không có mã màu cứng ngoài styles.css :root; không dùng confirm/alert/prompt của trình duyệt; ngày giờ không dùng toLocale', () => {
  const found: string[] = [];
  for (const f of UI_SOURCES) {
    const src = stripComments(fs.readFileSync(path.join(__dirname, f), 'utf8'));
    src.split('\n').forEach((line, i) => {
      for (const re of [/#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?(?![\w-])(?=[\s;,)'"])/g, /\brgba?\(/g, /\bhsla?\(/g]) {
        for (const m of line.matchAll(re)) found.push(`${f}:${i + 1} màu cứng ${m[0]}`);
      }
      if (/(?<![\w.$])(confirm|alert|prompt)\(/.test(line)) found.push(`${f}:${i + 1} hộp thoại trình duyệt`);
      if (/toLocale(Date|Time)?String/.test(line)) found.push(`${f}:${i + 1} toLocale`);
    });
  }
  // styles.css: mọi giá trị màu nằm trong khối :root, phần còn lại chỉ dùng var(--...)
  const css = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8');
  const rootEnd = css.indexOf('}', css.indexOf(':root'));
  css.slice(rootEnd + 1).split('\n').forEach((line, i) => {
    if (/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/.test(line.replace(/\/\*.*?\*\//g, ''))) found.push(`styles.css (sau :root) dòng +${i + 1}: ${line.trim()}`);
  });
  assert.deepEqual(found, []);
});

test('TC-WB-UI-18 (DS 11) phím Tab: mọi nút, ô nhập, liên kết nhận focus đều có viền focus nhìn thấy', async (t) => withWorkbench(t, async (c) => {
  const page = await open(c);
  const bad: string[] = [];
  for (const name of ['home', 'modules', 'labels', 'env', 'health', 'suite', 'run']) {
    await page.click('#t-' + name); await page.waitForTimeout(400);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      const r = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || e === document.body) return null;
        const cs = getComputedStyle(e);
        return { tag: e.tagName + (e.id ? '#' + e.id : '') + ' ' + (e.textContent ?? '').trim().slice(0, 20), ok: (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px') || cs.boxShadow !== 'none' };
      });
      if (r && !r.ok) bad.push(name + ': ' + r.tag);
    }
  }
  assert.deepEqual([...new Set(bad)], [], 'phần tử nhận focus mà không có viền focus');
  await page.close();
}));

test('TC-WB-UI-19 (DS 8.6) hộp xác nhận chuẩn: bấm Chạy suite → modal (focus trong modal, Tab không thoát ra), Esc đóng, không chạy gì, focus về nút Chạy', async (t) => withWorkbench(t, async (c) => {
  const page = await open(c);
  await page.click('#t-suite');
  const row = page.locator('#s-body tr[style*="pointer"]').first();
  await row.waitFor(); await row.click();
  await page.locator('#s-run').waitFor({ state: 'visible' });
  await page.focus('#s-run'); await page.keyboard.press('Enter');
  const dlg = page.locator('.modal[role=dialog]');
  await dlg.waitFor();
  assert.equal(await dlg.getAttribute('aria-modal'), 'true');
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => !!document.activeElement?.closest('.modal')), 'focus không rời modal');
  }
  await page.keyboard.press('Escape');
  await dlg.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement?.id), 's-run', 'focus trở về nút đã mở modal');
  const st = await page.evaluate(async () => (await fetch('/api/qa/run/status')).json());
  assert.notEqual((st as { status?: string }).status, 'running', 'Esc là Hủy: không chạy suite');
  await page.close();
}));

test('TC-WB-UI-20 (DS 13) 5 mức màn hình 1440, 1280, 992, 768, 375: không trang nào bị tràn ngang; dưới 768 menu trái thành thanh trên', async (t) => withWorkbench(t, async (c) => {
  const over: string[] = [];
  for (const w of [1440, 1280, 992, 768, 375]) {
    const page = await open(c, w);
    for (const name of MENU) {
      await page.click('#t-' + name); await page.waitForTimeout(name === 'health' ? 1200 : 350);
      const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      if (r.sw > r.cw + 1) over.push(`${w}px ${name}: rộng ${r.sw} > ${r.cw}`);
    }
    if (w < 768) {
      const pos = await page.evaluate(() => getComputedStyle(document.getElementById('menu')!.closest('nav, aside') ?? document.getElementById('menu')!).position);
      assert.notEqual(pos, 'fixed', 'màn hẹp: menu không đè nội dung');
    }
    await page.close();
  }
  assert.deepEqual(over, []);
}));

test('TC-WB-UI-21 (DS 11) mọi trang: tiêu đề cột có scope=col; nút chỉ có biểu tượng có aria-label; trạng thái có chữ, không chỉ màu; ô ngày giờ đúng dd/MM/yyyy HH:mm', async (t) => withWorkbench(t, async (c) => {
  await advanced(c.dir);
  const page = await open(c);
  const bad: string[] = [];
  for (const name of [...MENU, ...ADV_MENU]) {
    await page.click('#t-' + name); await page.waitForTimeout(name === 'health' ? 1200 : 400);
    const r = await page.evaluate((sec) => {
      const root = document.getElementById(sec)!; const out: string[] = [];
      root.querySelectorAll('th').forEach((th) => { if (th.getAttribute('scope') !== 'col' && th.closest('thead')) out.push('th thiếu scope: ' + th.textContent); });
      root.querySelectorAll('button').forEach((b) => { if (!/[\p{L}\p{N}]/u.test(b.textContent ?? '') && !b.getAttribute('aria-label')) out.push('nút biểu tượng thiếu aria-label: ' + b.outerHTML.slice(0, 80)); });
      root.querySelectorAll('.st, .badge').forEach((s) => { if ((s as HTMLElement).offsetParent && !/[\p{L}\p{N}]/u.test(s.textContent ?? '')) out.push('trạng thái chỉ có màu: ' + s.outerHTML.slice(0, 80)); });
      const txt = root.innerText;
      for (const m of txt.matchAll(/\b\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?\b/g)) out.push('ngày sai định dạng: ' + txt.slice(Math.max(0, m.index! - 50), m.index! + 12).replace(/\s+/g, ' '));
      return out;
    }, 'v-' + name);
    for (const x of r) bad.push(name + ': ' + x);
  }
  assert.deepEqual([...new Set(bad)], []);
  await page.close();
}));

test('TC-WB-UI-26 (G-46, DS 11) mọi trang và các form mở bằng nút: mọi ô nhập, ô chọn, ô chữ dài đều có tên truy cập (label gắn với ô, aria-label hoặc aria-labelledby)', async (t) => withWorkbench(t, async (c) => {
  await advanced(c.dir);
  const page = await open(c);
  const bad = new Set<string>();
  const scan = async (where: string) => {
    const r = await page.evaluate(() => {
      const out: string[] = [];
      document.querySelectorAll('input, select, textarea').forEach((n) => {
        const e = n as HTMLInputElement;
        if (e.type === 'hidden') return;
        const lb = e.getAttribute('aria-labelledby');
        const named = (e.labels && [...e.labels].some((l) => (l.textContent ?? '').trim())) || (e.getAttribute('aria-label') ?? '').trim() ||
          (lb && lb.split(/\s+/).some((id) => (document.getElementById(id)?.textContent ?? '').trim()));
        if (!named) out.push((e.id ? '#' + e.id : e.outerHTML.slice(0, 90)));
      });
      return out;
    });
    for (const x of r) bad.add(x + ' (' + where + ')');
  };
  for (const name of [...MENU, ...ADV_MENU]) {
    await page.click('#t-' + name); await page.waitForTimeout(name === 'health' ? 1200 : 400);
    await scan(name);
  }
  // Các form chỉ hiện khi bấm nút
  const opens: [string, string][] = [['project', '#pj-new'], ['labels', '#l-add'], ['suite', '#s-new-top'], ['plan', '#p-new-top']];
  for (const [name, btn] of opens) {
    await page.click('#t-' + name); await page.waitForTimeout(400);
    if (await page.locator(btn).isVisible()) { await page.click(btn); await page.waitForTimeout(500); }
    await scan(name + ' sau khi bấm ' + btn);
  }
  // Câu của bước testcase: đổi bước 1 qua mọi loại câu, mỗi loại quét một lần (ô trong câu sinh động theo loại)
  await page.click('#t-tc'); await page.waitForTimeout(400);
  await page.waitForFunction(() => (document.getElementById('u-fn') as HTMLSelectElement).value !== '', null, { timeout: 30_000 });
  await page.click('#u-new-top');
  await page.locator('#t-form').waitFor({ state: 'visible' });
  await scan('tc sau khi bấm #u-new-top');
  const kinds = await page.locator('#t-steps .step select.kind').first().evaluate((k) => [...(k as HTMLSelectElement).options].map((o) => o.value));
  assert.ok(kinds.length >= 20, 'có đủ loại câu: ' + kinds.length);
  for (const k of kinds) {
    await page.locator('#t-steps .step select.kind').first().selectOption(k);
    await scan('tc bước loại ' + k);
  }
  // Mỗi ô chỉ cần báo một lần
  const byId = new Map<string, string>(); for (const x of bad) { const k = x.split(' (')[0]; if (!byId.has(k)) byId.set(k, x); }
  assert.deepEqual([...byId.values()], []);
  await page.close();
}));

test('TC-WB-UI-22 (S.5, tiêu chí d) trang 1.1: Lead tạo project mới trên giao diện, bấm Mở → hộp xác nhận → Workbench chuyển project không cài lại; lịch sử ghi; quay lại project cũ; mở Workbench lần sau vào project chọn gần nhất; project cấu hình lỗi không mở được', { timeout: 240_000 }, async (t) => withWorkbench(t, async (c) => {
  await advanced(c.dir);
  const page = await open(c);
  await page.click('#t-project'); await page.locator('#pj-body tr').first().waitFor();
  // Project "demo" của bản sao có project.json thiếu vai: nút Mở bị khóa, có lý do
  const demoRow = page.locator('#pj-body tr', { hasText: 'Dự án mẫu' });
  assert.match((await demoRow.textContent()) ?? '', /Cấu hình còn lỗi/);
  assert.equal(await demoRow.getByRole('button', { name: 'Mở project này' }).isDisabled(), true);
  // Tạo project mới qua form
  await page.click('#pj-new');
  await page.fill('#pj-title', 'Kế toán thử');
  assert.equal(await page.inputValue('#pj-name'), 'ke-toan-thu', 'mã tự gợi ý từ tên, bỏ dấu');
  await page.fill('#pj-url', 'https://ketoan.test');
  await page.click('#pj-save'); await okToast(page);
  const row = page.locator('#pj-body tr', { hasText: 'Kế toán thử' });
  await row.waitFor();
  assert.ok(fs.existsSync(path.join(path.dirname(c.dir), 'ke-toan-thu', 'project.json')));
  // Mở project: hộp xác nhận, Hủy thì không đổi
  await row.getByRole('button', { name: 'Mở project này' }).click();
  await page.locator('.modal[role=dialog]').waitFor(); await page.keyboard.press('Escape');
  assert.equal(await page.locator('#f-project').textContent(), 'FMS (Oxen One)', 'Hủy thì vẫn ở project cũ');
  await row.getByRole('button', { name: 'Mở project này' }).click();
  await page.locator('.modal[role=dialog]').getByRole('button', { name: 'Mở project' }).click();
  await page.waitForFunction(() => document.getElementById('f-project')!.textContent === 'Kế toán thử', null, { timeout: 30_000 });
  await page.locator('#toasts .toast.ok', { hasText: 'Đã mở project Kế toán thử' }).waitFor();
  assert.equal(await page.locator('#f-mode').textContent(), 'Người mới', 'project mới có chế độ riêng');
  assert.deepEqual(await visibleSections(page), ['v-home']);
  // Trang 1.1 của project mới: dòng hiện tại + lịch sử có lần mở
  await page.click('#t-project');
  await page.waitForFunction(() => document.querySelectorAll('.hist[data-page="project"] .hist-body tr').length >= 1);
  assert.match((await page.locator('.hist[data-page="project"] .hist-body tr').first().textContent()) ?? '', /Mở project Kế toán thử \(trước đó: FMS \(Oxen One\)\)/);
  assert.match((await page.locator('#pj-body tr.sel').textContent()) ?? '', /Kế toán thử.*Đang mở/);
  // Trang Kiểm tra máy đọc tài khoản theo project mới (biến KE_TOAN_THU_USER)
  await page.click('#t-env'); await page.locator('#e-fields').waitFor();
  assert.match(await page.locator('#e-fields').innerText(), /Người dùng/);
  // Mở Workbench lần sau (khởi động lại máy chủ ở thư mục project cũ, không chỉ định project) → vào project chọn gần nhất
  const { spawn, spawnSync } = await import('node:child_process');
  const tsx = require.resolve('tsx/cli', { paths: [__dirname] });
  const port = 31000 + Math.floor(Math.random() * 2000);
  const env: NodeJS.ProcessEnv = { ...process.env, PORT: String(port) }; delete env.QA_PROJECT_DIR; delete env.TEST_ENV; delete env.NODE_TEST_CONTEXT;
  const srv = spawn(process.execPath, [tsx, path.join(__dirname, '..', 'server.ts')], { cwd: c.dir, env, stdio: 'ignore' });
  try {
    let ctx: { project?: { title: string } } = {};
    for (let i = 0; i < 100 && !ctx.project; i++) {
      await new Promise((r) => setTimeout(r, 200));
      ctx = await fetch(`http://127.0.0.1:${port}/api/qa/context`).then((r) => r.json()).catch(() => ({}));
    }
    assert.equal(ctx.project?.title, 'Kế toán thử', 'mở lại Workbench vào project chọn gần nhất');
  } finally {
    // Windows: tsx chạy server.ts trong tiến trình con; kill() chỉ dừng tiến trình cha → dừng cả cây (như tests-journey/world.ts)
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(srv.pid), '/T', '/F'], { windowsHide: true }); else srv.kill();
  }
  // Quay lại project cũ: chế độ Nâng cao và PIN của project cũ còn nguyên
  await page.click('#t-project');
  await page.locator('#pj-body tr', { hasText: 'FMS (Oxen One)' }).getByRole('button', { name: 'Mở project này' }).click();
  await page.locator('.modal[role=dialog]').getByRole('button', { name: 'Mở project' }).click();
  await page.waitForFunction(() => document.getElementById('f-project')!.textContent === 'FMS (Oxen One)', null, { timeout: 30_000 });
  assert.equal(await page.locator('#f-mode').textContent(), 'Nâng cao');
  await page.close();
}));

test('TC-WB-UI-23 (lỗi Q-GATE) mở lại trang Kiểm tra máy khi lượt kiểm tra trước chưa xong: bảng chỉ vẽ một lần, không lặp dòng', async (t) => withWorkbench(t, async (c) => {
  const page = await open(c);
  // Máy chậm: mỗi lần hỏi tình trạng máy mất 0,8 giây
  await page.route('**/api/qa/health', async (route) => { await new Promise((r) => setTimeout(r, 800)); await route.continue(); });
  await page.click('#t-health'); await page.click('#t-home'); await page.click('#t-health');
  await page.waitForFunction(() => !/Đang kiểm tra/.test(document.getElementById('h-msg')!.textContent ?? '') && document.querySelectorAll('#h-body tr').length > 0, null, { timeout: 30_000 });
  await page.waitForTimeout(1200);
  const labels = await page.$$eval('#h-body tr', (rows) => rows.map((r) => (r.children[1] as HTMLElement).innerText));
  assert.ok(labels.length > 3);
  assert.equal(new Set(labels).size, labels.length, 'mỗi mục một dòng: ' + labels.join(' | '));
  await page.close();
}));

test('TC-WB-UI-24 (lỗi Q-GATE) bấm "+ Testcase mới" rồi gõ Tóm tắt ngay khi form hiện: chữ không bị xóa dù máy chủ trả mã chậm', async (t) => withWorkbench(t, async (c) => {
  const page = await open(c);
  await page.route('**/next-id', async (route) => { await new Promise((r) => setTimeout(r, 900)); await route.continue(); });
  await page.click('#t-tc');
  await page.waitForFunction(() => (document.getElementById('u-fn') as HTMLSelectElement).value !== '', null, { timeout: 30_000 });
  await page.click('#u-new-top');
  await page.locator('#t-Summary').waitFor({ state: 'visible' });
  await page.fill('#t-Summary', 'Tìm khách theo mã');
  await page.waitForTimeout(1500);
  assert.equal(await page.inputValue('#t-Summary'), 'Tìm khách theo mã');
  assert.match(await page.inputValue('#t-id'), /tự sinh khi lưu/, 'mã tự sinh đã điền trước khi form hiện');
  // Dòng bước có mốc ổn định cho test hành trình
  assert.equal(await page.locator('[data-testid="tc-step-1"]').count(), 1);
  assert.equal(await page.locator('[data-testid="tc-step-kind-1"]').getAttribute('aria-label'), 'Loại bước 1');
  // Ô tài khoản trang 1.4 gắn với nhãn
  await page.click('#t-env'); await page.locator('#e-fields input').first().waitFor();
  const unlabeled = await page.$$eval('#e-fields input', (xs) => xs.filter((x) => !document.querySelector(`label[for="${x.id}"]`)).length);
  assert.equal(unlabeled, 0, 'mọi ô tài khoản có nhãn for/id');
  await page.close();
}));

test('TC-WB-UI-25 (lỗi Q-GATE J4) quay lại trang 1.4 rồi gõ mật khẩu ngay trong lúc form đang tải lại: không mất ký tự nào, ô không bị thay, Lưu được', async (t) => withWorkbench(t, async (c) => {
  const page = await open(c);
  await page.click('#t-env');
  const pass = page.locator('#e-fields input[type=password]').first();
  await pass.waitFor();
  const key = await pass.getAttribute('data-key');
  await page.click('#t-home');
  // Lần mở lại trang: máy chủ trả danh sách ô chậm, người dùng gõ từng phím ngay (trước khi form tải xong)
  await page.route('**/api/qa/env', async (route) => { if (route.request().method() === 'GET') await new Promise((r) => setTimeout(r, 400)); await route.continue(); });
  await page.click('#t-env');
  await page.evaluate((k) => { (window as any).__wbInp = document.getElementById('e-f-' + k); }, key);
  await page.locator('#e-f-' + key).click();
  await page.keyboard.type('MatKhauMoi-456', { delay: 60 });
  await page.waitForTimeout(800);
  assert.equal(await page.inputValue('#e-f-' + key), 'MatKhauMoi-456', 'gõ trong lúc form tải lại: đủ ký tự');
  assert.equal(await page.evaluate((k) => (window as any).__wbInp === document.getElementById('e-f-' + k), key), true, 'ô đang gõ không bị thay bằng ô mới');
  const before = Number(await page.evaluate(() => document.body.dataset.toasts || 0));
  await page.click('#e-save');
  await page.waitForFunction((n) => Number(document.body.dataset.toasts || 0) > n, before);
  assert.match(await page.locator('#toasts .toast.ok').last().innerText(), /Đã lưu 1 ô/);
  assert.equal(await page.inputValue('#e-f-' + key), '', 'lưu xong ô mật khẩu trống lại');
  await page.close();
}));

test('TC-WB-UI-27 (lỗi lộ ra ở UI-26) quay lại trang 2.1 rồi bấm ngay "+ Testcase mới" khi danh sách testcase còn đang tải: form vừa mở không bị đóng', async (t) => withWorkbench(t, async (c) => {
  const page = await open(c);
  await page.click('#t-tc');
  await page.waitForFunction(() => (document.getElementById('u-fn') as HTMLSelectElement).value !== '', null, { timeout: 30_000 });
  await page.click('#t-home');
  // Danh sách testcase trả chậm: lượt tải trang 2.1 kết thúc sau khi form đã mở
  await page.route('**/api/qa/tc/cases**', async (route) => { await new Promise((r) => setTimeout(r, 1200)); await route.continue(); });
  await page.click('#t-tc');
  await page.click('#u-new-top');
  await page.locator('#t-form').waitFor({ state: 'visible' });
  await page.waitForTimeout(2500);
  assert.equal(await page.locator('#t-form').isVisible(), true, 'form testcase vẫn mở sau khi trang tải xong');
  await page.close();
}));

test('TC-WB-UI-28 (G-48) nút biểu tượng và tiêu đề cột có thuộc tính truy cập NGAY khi tạo (không chờ lượt vẽ sau): el(), iconButton(), nút ↑/↓ trang 1.2, nút bước testcase', async (t) => withWorkbench(t, async (c) => {
  await advanced(c.dir);
  const page = await open(c);
  // Mọi kiểm tra chạy trong cùng một lượt JS: MutationObserver/requestAnimationFrame chưa kịp chạy
  const r = await page.evaluate(() => {
    const w = window as unknown as Record<string, (...a: unknown[]) => HTMLElement>;
    const out: Record<string, string | null> = {};
    out.up = w.el('button', '↑').getAttribute('aria-label');
    out.close = w.el('button', '✕').getAttribute('aria-label');
    out.unknown = w.el('button', '◆').getAttribute('aria-label');
    out.text = w.el('button', 'Lưu').getAttribute('aria-label');
    out.th = w.el('th', 'Cột').getAttribute('scope');
    const ib = w.iconButton('⧉', 'Nhân đôi bước', 's');
    out.ib = ib.getAttribute('aria-label') + '|' + ib.title;
    const td = w.actionsCell('M1', 'Module 1', 1, 3, true, true);
    out.cell = [...td.querySelectorAll('button')].filter((b) => !/[\p{L}\p{N}]/u.test(b.textContent ?? '')).map((b) => b.textContent + '=' + b.getAttribute('aria-label')).join(',');
    return out;
  });
  assert.deepEqual(r, {
    up: 'Lên một bậc', close: 'Xóa dòng này', unknown: 'Thao tác', text: null, th: 'col',
    ib: 'Nhân đôi bước|Nhân đôi bước', cell: '↑=Lên một bậc,↓=Xuống một bậc',
  });
  // Nút bước testcase: vẽ xong là có tên ngay
  await page.click('#t-tc');
  await page.waitForFunction(() => (document.getElementById('u-fn') as HTMLSelectElement).value !== '', null, { timeout: 30_000 });
  await page.click('#u-new-top');
  await page.locator('#t-form').waitFor({ state: 'visible' });
  const step = await page.evaluate(() => {
    (window as unknown as { renderSteps: () => void }).renderSteps();
    return [...document.querySelectorAll('#t-steps .step .tools button')].map((b) => b.getAttribute('aria-label')).slice(0, 4).join(',');
  });
  assert.equal(step, 'Lên,Xuống,Nhân đôi bước,Xóa bước');
  await page.close();
}));

test('TC-WB-UI-16 ảnh màn hình 1440, 1280, 992, 768, Người mới và Nâng cao (chỉ chạy khi đặt WB_SHOTS)', async (t) => {
  const out = process.env.WB_SHOTS;
  if (!out) { t.skip('không đặt WB_SHOTS'); return; }
  await withWorkbench(t, async (c) => {
    fs.mkdirSync(out, { recursive: true });
    for (const mode of ['nguoi-moi', 'nang-cao']) {
      if (mode === 'nang-cao') await advanced(c.dir);
      for (const w of [1440, 1280, 992, 768]) {
        const page = await open(c, w);
        for (const name of ['home', 'modules', 'labels', 'env', 'health', 'suite', 'run']) {
          await page.click('#t-' + name); await page.waitForTimeout(name === 'health' ? 1500 : 700);
          await page.screenshot({ path: path.join(out, `${mode}-${w}-${name}.png`) });
        }
        await page.close();
      }
    }
  });
});
