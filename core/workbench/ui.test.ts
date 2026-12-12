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
const PROJ = path.join(REPO, 'projects', 'fms');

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
    fs.rmSync(path.dirname(path.dirname(dir)), { recursive: true, force: true });
  }
}

async function open(c: Ctx, width = 1280): Promise<Page> {
  const page = await c.browser.newPage({ viewport: { width, height: 900 } });
  page.on('dialog', (d) => d.dismiss());
  await page.goto(c.url);
  await page.locator('#h-units tr').first().waitFor();
  return page;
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
  const page = await open(c);
  const BAD = [/\blint\b/i, /\bHEAD\b/, /specs\//, /\.env\b/, /BASE_URL/, /NNN/, /ALLOW_IRREVERSIBLE/, /\bwb\//];
  const found: string[] = [];
  for (const name of MENU) {
    await page.click('#t-' + name);
    await page.waitForTimeout(name === 'health' || name === 'sync' ? 1500 : 400);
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
  await page.locator('#e-msg .msg.ok').waitFor();
  // Đổi môi trường sang UAT rồi về TEST
  await page.selectOption('#e-env', 'uat'); await page.locator('#e-envmsg .msg.ok').waitFor();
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
  await page.locator('#md-msg .msg.ok').waitFor();
  assert.deepEqual(lintErrors(), [], 'sau khi thêm');
  const added = loadModulesCfg().modules.at(-1)!;
  assert.equal(added.name, 'Kho bãi'); assert.equal(added.submodules?.[0].name, 'Nhập kho');
  // Đổi tên hiển thị: mã và file giữ nguyên
  const row = page.locator('#md-body tr.mod', { hasText: 'Kho bãi' });
  await row.getByRole('button', { name: 'Đổi tên' }).click(); await page.fill('#md-name', 'Kho hàng'); await page.click('#md-save');
  await page.locator('#md-msg .msg.ok').waitFor();
  const renamed = loadModulesCfg().modules.at(-1)!;
  assert.equal(renamed.name, 'Kho hàng'); assert.equal(renamed.id, added.id); assert.equal(renamed.submodules?.[0].file, added.submodules?.[0].file);
  assert.deepEqual(lintErrors(), [], 'sau khi đổi tên');
  // Lên một bậc
  await page.locator('#md-body tr.mod', { hasText: 'Kho hàng' }).getByTitle('Lên một bậc').click();
  await page.locator('#md-msg .msg.ok').waitFor();
  const order = loadModulesCfg().modules.map((m) => m.id);
  assert.equal(order.indexOf(added.id), order.length - 2);
  assert.deepEqual(lintErrors(), [], 'sau khi đổi thứ tự');
  // Không có nút Xóa ở submodule duy nhất và ở module còn submodule; API vẫn chặn nếu gọi thẳng, cấu hình không đổi
  assert.equal(await page.locator('#md-body tr', { hasText: '› Nhập kho' }).getByRole('button', { name: 'Xóa' }).count(), 0);
  assert.equal(await page.locator('#md-body tr.mod', { hasText: 'Kho hàng' }).getByRole('button', { name: 'Xóa' }).count(), 0);
  const blocked = await page.evaluate(async (key) => (await (await fetch('/api/qa/modules', { method: 'POST', headers: { 'x-workbench': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'remove', key }) })).json()).error, added.id + '.' + added.submodules![0].id);
  assert.match(blocked, /ít nhất một submodule/);
  // Module chưa có testcase không xóa được khi còn submodule; thêm module không submodule rồi xóa
  await page.click('#md-addmod'); await page.fill('#md-name', 'Tạm'); await page.click('#md-save'); await page.locator('#md-msg .msg.ok').waitFor();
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
  assert.ok(rows.some((r) => /Đang mở/.test(r)) && rows.some((r) => /Dự án mẫu.*Có trên máy/.test(r)));
  await page.close();
}));

test('TC-WB-UI-16 ảnh màn hình 1280 và 1400, Người mới và Nâng cao (chỉ chạy khi đặt WB_SHOTS)', async (t) => {
  const out = process.env.WB_SHOTS;
  if (!out) { t.skip('không đặt WB_SHOTS'); return; }
  await withWorkbench(t, async (c) => {
    fs.mkdirSync(out, { recursive: true });
    for (const mode of ['nguoi-moi', 'nang-cao']) {
      if (mode === 'nang-cao') await advanced(c.dir);
      for (const w of [1280, 1400]) {
        const page = await open(c, w);
        for (const name of ['home', 'modules', 'labels', 'env', 'pin', 'sync']) {
          await page.click('#t-' + name); await page.waitForTimeout(700);
          await page.screenshot({ path: path.join(out, `${mode}-${w}-${name}.png`) });
        }
        await page.close();
      }
    }
  });
});
