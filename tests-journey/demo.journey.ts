/**
 * Q-GATE hành trình 1 (project demo): một QA mới cài máy, đăng nhập, thêm màn, thu nhãn, viết testcase,
 * tạo và chạy suite, gửi lên cho Lead duyệt, Lead gộp, máy lấy bản mới về main mà không mất file của máy.
 * Mỗi bước bấm nút trên giao diện Workbench thật; kiểm thêm file/git đúng như người dùng sẽ thấy.
 */
import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { confirmModal, createWorld, freePort, git, okToast, type World } from './world';

let w: World;
let page: Page;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  const appPort = await freePort();
  w = await createWorld({
    from: 'demo', name: 'demo',
    patchProject: (p) => { p.localApp.port = appPort; p.environments.test.baseUrl = `http://127.0.0.1:${appPort}`; },
  });
  await w.start();
  page = await browser.newPage();
  page.on('dialog', (d) => d.accept());
});

test.afterAll(async () => {
  await page?.close();
  await w?.stop();
  if (process.env.QGATE_KEEP) console.log(`Giữ máy giả: ${w.base}`); else w?.cleanup();
});

test.afterEach(async ({}, info) => {
  if (info.status !== info.expectedStatus) {
    await page.screenshot({ path: info.outputPath('trang.png'), fullPage: true }).catch(() => {});
    info.attachments.push({ name: 'workbench-log', contentType: 'text/plain', body: Buffer.from(w.log.join('').slice(-8000)) });
  }
});

const row = (label: RegExp) => page.locator('#h-body tr', { hasText: label });
// Ô trong khung Tài khoản (trang 1.4 Môi trường & tài khoản), nhãn gắn với ô bằng for/id (PR 57)
const envInput = (key: string) => page.locator(`#e-f-${key}`);
/** Lưu tài khoản ở trang 1.4 rồi quay về 1.7 Kiểm tra máy */
async function saveAccounts(fill: Record<string, string>) {
  await page.click('#t-env');
  for (const [k, v] of Object.entries(fill)) await envInput(k).fill(v);
  await page.click('#e-save');
  await okToast(page, /Đã lưu/);
  await page.click('#t-health');
  await expect(page.locator('#h-body tr').first()).toBeVisible();
}

test('J1 mở Workbench: trang Tổng quan hiện module Customer', async () => {
  await page.goto(`${w.url}/workbench`);
  await expect(page.locator('#v-home')).toBeVisible();
  await expect(page.locator('#v-home')).toContainText('Customer');
});

test('J2 Kiểm tra máy: điền tài khoản ở trang 1.4 Môi trường & tài khoản, bấm Lưu, mục cấu hình môi trường hết đỏ', async () => {
  // Không điền địa chỉ: project.json đã có địa chỉ web mẫu, máy không phải đặt BASE_URL
  await saveAccounts({ DEMO_USER: 'lan', DEMO_PASS: 'wrong' });
  await page.click('#h-run');
  await expect(row(/Cấu hình môi trường TEST/)).not.toContainText('🔴');
});

test('J3 đăng nhập sai mật khẩu: dòng vai đỏ, câu báo còn hiện sau khi Kiểm tra lại (G-41), không lưu phiên', async () => {
  await row(/Tài khoản Người dùng/).getByRole('button', { name: /Đăng nhập/ }).click();
  await expect(page.locator('#h-loginmsg')).toContainText(/Người dùng: .*(không thành công|Invalid|sai)/i, { timeout: 90_000 });
  await page.click('#h-run');
  await expect(row(/Tài khoản Người dùng/)).toContainText('🔴');
  await expect(page.locator('#h-loginmsg')).toContainText(/không thành công|Invalid|sai/i);
  expect(fs.existsSync(path.join(w.project, '.auth', 'test-user.json'))).toBe(false);
});

test('J4 sửa mật khẩu rồi đăng nhập lại: lưu phiên, dòng vai xanh, vẫn có nút Đăng nhập lại (G-40)', async () => {
  await saveAccounts({ DEMO_PASS: 'demo' });
  await row(/Tài khoản Người dùng/).getByRole('button', { name: /Đăng nhập/ }).click();
  await expect(page.locator('#h-loginmsg')).toContainText(/Đã đăng nhập vai Người dùng/, { timeout: 90_000 });
  expect(fs.existsSync(path.join(w.project, '.auth', 'test-user.json'))).toBe(true);
  await page.click('#h-run');
  await expect(row(/Tài khoản Người dùng/)).toContainText('🟢');
  await expect(row(/Tài khoản Người dùng/).getByRole('button', { name: 'Đăng nhập lại' })).toBeVisible();
});

test('J4b (G-47) máy chủ trả chậm; mở 1.7, bấm ngay "Kiểm tra lại", rời trang rồi mở lại khi lượt trước chưa xong: mỗi mục đúng 1 dòng', async () => {
  await page.route('**/api/qa/health', async (r) => { await new Promise((x) => setTimeout(x, 1500)); await r.continue(); });
  await page.click('#t-home');
  await page.click('#t-health');
  // Người dùng bấm nút ngay lúc lượt tự kiểm còn chạy (force: bấm chuột thật kể cả khi nút đang khóa)
  await page.click('#h-run', { force: true });
  const busyText = await page.locator('#h-run').textContent();
  await page.click('#t-home');
  await page.click('#t-health');
  await expect(page.locator('#h-run')).toBeEnabled({ timeout: 30_000 });
  await expect(page.locator('#h-run')).toHaveText('Kiểm tra lại');
  await page.waitForTimeout(3500); // mọi lượt còn treo đều đã trả về
  const labels = await page.locator('#h-body tr td:nth-child(2)').allTextContents();
  expect(labels.filter((l) => /^Tài khoản Người dùng/.test(l))).toHaveLength(1);
  expect(labels.length).toBe(new Set(labels).size);
  await expect(row(/Tài khoản Người dùng/).getByRole('button', { name: 'Đăng nhập lại' })).toHaveCount(1);
  // Trong lúc kiểm, nút bị khóa và ghi "Đang kiểm…"
  expect(busyText).toBe('Đang kiểm…');
  await page.unroute('**/api/qa/health');
});

test('J5 Lead đặt PIN ở trang 1.5 Chế độ & PIN rồi bật chế độ Nâng cao bằng PIN', async () => {
  await page.click('#t-pin');
  await page.fill('#pin-new', '2468');
  await page.fill('#pin-new2', '2468');
  await page.fill('#pin-who', 'Lead QA');
  await page.click('#pin-save');
  await okToast(page, 'Đã đặt PIN');
  await page.selectOption('#mode', 'nang-cao');
  await expect(page.locator('#m-card')).toBeVisible();
  await page.fill('#m-pin', '2468');
  await page.fill('#m-who', 'Lead QA');
  await page.click('#m-ok');
  await expect(page.locator('body')).toHaveClass(/m-nang-cao/);
});

const screenRow = (name: string) => page.locator('#l-screens tr', { hasText: name });

test('J6 Màn & nhãn: thêm màn với đường dẫn gõ sai, rồi bấm Sửa đổi đường dẫn đúng', async () => {
  await page.click('#t-labels');
  await page.selectOption('#l-mod', 'CUSTOMER');
  await expect(screenRow('Customer List')).toBeVisible();
  await page.click('#l-add');
  await page.fill('#l-name', 'New Customer Form');
  await page.fill('#l-url', '/customers/neww');
  await page.click('#l-save');
  await okToast(page, 'Đã thêm màn New Customer Form');
  await expect(screenRow('New Customer Form')).toContainText('/customers/neww');
  await screenRow('New Customer Form').getByRole('button', { name: 'Sửa' }).click();
  await expect(page.locator('#l-url')).toHaveValue('/customers/neww');
  await page.fill('#l-url', '/customers/new');
  await page.click('#l-save');
  await okToast(page, 'Đã lưu màn New Customer Form');
  await expect(screenRow('New Customer Form')).toContainText('/customers/new');
  await expect(screenRow('New Customer Form')).not.toContainText('neww');
});

test('J7 thu nhãn đúng 1 màn đã chọn: màn đó có nhãn, màn khác không bị thu lại', async () => {
  const before = fs.statSync(path.join(w.project, 'config', 'labels.json')).mtimeMs;
  const listLabels = JSON.parse(fs.readFileSync(path.join(w.project, 'config', 'labels.json'), 'utf8'));
  // Bỏ tick hết, chỉ tick màn mới
  for (const cb of await page.locator('#l-screens .l-pick').all()) if (await cb.isEnabled()) await cb.uncheck();
  await screenRow('New Customer Form').locator('.l-pick').check();
  await expect(page.locator('#l-harvest')).toHaveText('Thu nhãn 1 màn đã chọn');
  await page.click('#l-harvest');
  await expect(page.locator('#l-prog')).toContainText('Thu nhãn Customer xong', { timeout: 120_000 });
  await expect(page.locator('#l-prog')).toContainText(/🟢 New Customer Form: \d+ nhãn/);
  await expect(page.locator('#l-prog')).not.toContainText('Customer List');
  await expect(screenRow('New Customer Form')).toContainText(/Đã thu|có nhãn/i);
  const after = JSON.parse(fs.readFileSync(path.join(w.project, 'config', 'labels.json'), 'utf8'));
  expect(fs.statSync(path.join(w.project, 'config', 'labels.json')).mtimeMs).toBeGreaterThan(before);
  // Nhãn của màn cũ giữ nguyên
  const pick = (c: any, n: string) => JSON.stringify((c.screens ?? c)[n] ?? null);
  expect(pick(after, 'Customer List')).toBe(pick(listLabels, 'Customer List'));
  expect(pick(after, 'New Customer Form')).not.toBe('null');
});


const step = (n: number) => page.locator('#t-steps .step').nth(n - 1);
let newTc = '';

test('J8 viết 1 testcase bằng câu: mở màn, kiểm tra thấy chữ; Kiểm tra các bước không lỗi; Lưu vào Excel', async () => {
  await page.click('#t-tc');
  await page.selectOption('#u-mod', 'CUSTOMER');
  await expect(page.locator('#u-fn')).toContainText('Search customer');
  await page.click('#u-new-top');
  await expect(page.locator('#t-form')).toBeVisible();
  await expect(step(1)).toBeVisible();
  await step(1).locator('.body select').selectOption('Customer List');
  await page.click('#t-addstep');
  await step(2).locator('select.kind').selectOption('kt-chu');
  await step(2).locator('.body input').first().fill('Customers');
  await page.fill('#t-Summary', 'Q-GATE: danh sách khách hàng mở được');
  await expect(page.locator('#t-Summary')).toHaveValue('Q-GATE: danh sách khách hàng mở được');
  await page.click('#t-check');
  await expect(page.locator('#t-out')).not.toContainText(/lỗi|không hợp lệ/i);
  await page.click('#t-save');
  await okToast(page, /Đã lưu TC-CUSTOMER-/);
  newTc = (await page.locator('#t-id').inputValue()).trim();
  expect(newTc).toMatch(/^TC-CUSTOMER-/);
});


let suiteId = '';

test('J9 tạo suite cho module Customer (mọi testcase khớp bộ lọc), Lưu', async () => {
  await page.click('#t-suite');
  await page.click('#s-new-top');
  await expect(page.locator('#s-form')).toBeVisible();
  const opt = page.locator('#s-unit option', { hasText: 'Customer' }).first();
  await page.selectOption('#s-unit', (await opt.getAttribute('value'))!);
  await page.fill('#s-name', 'Customer – Q-GATE');
  await page.check('#s-pick-all');
  await expect(page.locator('#s-count')).toContainText('3');
  await page.click('#s-save');
  suiteId = /Đã lưu suite (\S+)/.exec(await okToast(page, 'Đã lưu suite'))![1];
});

test('J10 bấm Chạy suite: trang Chạy & kết quả báo Đạt 3/3, bảng kết quả có testcase vừa viết', async () => {
  await page.click('#s-run');
  await confirmModal(page, '▶ Chạy');
  await expect(page.locator('#v-run')).toBeVisible();
  await expect(page.locator('#r-status')).toContainText(/Suite .* · (Đạt|Có testcase fail|Lỗi khi chạy)/, { timeout: 170_000 });
  await expect(page.locator('#r-status')).toContainText('Đạt');
  await expect(page.locator('#r-ptext')).toContainText('Đạt 3');
  await expect(page.locator('#r-ptext')).toContainText('Fail 0');
  // PR 57: kết quả các lần chạy ở trang riêng 4.2
  await page.click('#t-results');
  await page.click('#r-reload');
  await expect(page.locator('#r-body')).toContainText(suiteId);
  await page.locator('#r-body tr', { hasText: suiteId }).first().click();
  await expect(page.locator('#r-sum')).toContainText('Fail 0');
  await expect(page.locator('#r-tests')).toContainText(newTc);
});


let wbBranch = '';
const machineFiles = () => ['config/.env.test', '.auth/test-user.json'].filter((f) => fs.existsSync(path.join(w.project, f)));

test('J10b G-39: sau khi QA thêm màn, testcase, suite bằng giao diện, các bước kiểm của CI (lint-modules, lint-qa) trên dữ liệu máy vẫn xanh', async () => {
  for (const tool of ['lint-modules', 'lint-qa']) {
    const r = w.check(tool);
    expect(r.code, `${tool}:\n${r.out}`).toBe(0);
  }
});

test('J11 Đồng bộ lên: thay đổi testcase/màn/nhãn/suite lên nhánh wb/ riêng trên remote, main không đổi, file của máy không lên', async () => {
  const mainBefore = git(w.remote, 'rev-parse', 'main');
  await page.click('#t-sync');
  await expect(page.locator('#y-status')).toContainText(/file testcase\/suite\/plan chưa đồng bộ/);
  await page.fill('#y-msg', 'Q-GATE: thêm màn New Customer Form, TC mới, suite Customer');
  await page.fill('#y-who', 'Lan');
  await page.click('#y-up');
  await expect(page.locator('#y-msgbox')).toContainText('Xong.', { timeout: 120_000 });
  wbBranch = git(w.repo, 'rev-parse', '--abbrev-ref', 'HEAD');
  expect(wbBranch).toMatch(/^wb\//);
  expect(git(w.remote, 'rev-parse', 'main')).toBe(mainBefore);
  const files = git(w.remote, 'diff', '--name-only', `main...${wbBranch}`).split('\n');
  for (const f of ['specs/modules/Customer.xlsx', 'config/labels.json', 'qa/suites.json']) expect(files).toContain(`projects/demo/${f}`);
  expect(files.filter((f) => /\.env\.|\.auth\/|\.runner\//.test(f))).toEqual([]);
  await expect(page.locator('#y-status')).toContainText('Không có thay đổi testcase/suite/plan nào chưa đồng bộ');
});

test('J12 Lead QA duyệt và gộp nhánh wb/ vào main (giả lập bấm Merge trên GitHub)', async () => {
  const before = git(w.remote, 'rev-parse', 'main');
  w.leadMerge(wbBranch);
  expect(git(w.remote, 'rev-parse', 'main')).not.toBe(before);
  expect(git(w.remote, 'merge-base', '--is-ancestor', wbBranch, 'main') === '').toBe(true);
});

test('J13 Lấy bản mới nhất: máy về main đúng bằng main trên remote, không mất file của máy (tài khoản, phiên, PIN)', async () => {
  const keep = machineFiles();
  expect(keep.length).toBe(2);
  await page.click('#y-refresh');
  await page.click('#y-down');
  // Chờ câu kết quả thật (không chỉ "hết chữ Đang lấy"): nếu hỏng, lỗi hiện đúng câu máy báo
  await expect(page.locator('#y-msgbox')).toContainText(/Đã lấy bản mới nhất|Lỗi|trùng|chưa được Lead QA gộp/, { timeout: 120_000 });
  await expect(page.locator('#y-msgbox')).toContainText('đã đưa máy về bản chính');
  expect(git(w.repo, 'rev-parse', '--abbrev-ref', 'HEAD')).toBe('main');
  expect(git(w.repo, 'rev-parse', 'HEAD')).toBe(git(w.remote, 'rev-parse', 'main'));
  expect(machineFiles()).toEqual(keep);
  expect(fs.readFileSync(path.join(w.project, 'config', '.env.test'), 'utf8')).toContain('DEMO_PASS=demo');
  // Nhãn thu ở J7 (file sinh ra trên máy, không đồng bộ) vẫn còn và không làm máy "bẩn"
  expect(fs.readFileSync(path.join(w.project, 'config', 'labels.harvested.json'), 'utf8')).toContain('New Customer Form');
  expect(git(w.repo, 'status', '--porcelain')).toBe('');
  await page.click('#y-refresh');
  await expect(page.locator('#y-status')).toContainText('Đã khớp bản mới nhất của main');
  // PIN vẫn còn: bật lại Nâng cao bằng PIN cũ được
  await page.click('#t-pin');
  await expect(page.locator('#pin-save')).toHaveText('Đổi PIN');
  // Testcase vừa viết vẫn có trên máy sau khi về main
  await page.click('#t-tc');
  await page.selectOption('#u-mod', 'CUSTOMER');
  await expect(page.locator('#u-fn')).toContainText('(3)');
});

test('J14 đổi project (S.5): Lead tạo project mới ở trang 1.1, bấm Mở → xác nhận → Workbench sang project mới không cài lại, rồi mở lại project demo, dữ liệu demo còn nguyên', async () => {
  const demoTitle = JSON.parse(fs.readFileSync(path.join(w.project, 'project.json'), 'utf8')).title as string;
  await page.click('#t-project');
  await expect(page.locator('#pj-body tr.sel')).toContainText(demoTitle);
  // Tạo project mới bằng form (chỉ có ở Nâng cao, J5 đã bật)
  await page.click('#pj-new');
  await page.fill('#pj-title', 'Kế toán thử');
  await expect(page.locator('#pj-name')).toHaveValue('ke-toan-thu');
  await page.fill('#pj-url', 'https://ketoan.test');
  await page.click('#pj-save');
  await okToast(page, /Kế toán thử/);
  expect(fs.existsSync(path.join(path.dirname(w.project), 'ke-toan-thu', 'project.json'))).toBe(true);
  // Mở project mới: hộp xác nhận → trang Tổng quan của project mới, chân trang đổi tên
  const newRow = page.locator('#pj-body tr', { hasText: 'Kế toán thử' });
  await newRow.getByRole('button', { name: 'Mở project này' }).click();
  await confirmModal(page, 'Mở project');
  await expect(page.locator('#f-project')).toHaveText('Kế toán thử', { timeout: 30_000 });
  await okToast(page, 'Đã mở project Kế toán thử');
  await expect(page.locator('#v-home')).toBeVisible();
  await expect(page.locator('#v-home')).not.toContainText('Customer');
  // Máy nhớ project vừa chọn (lần mở Workbench sau vào đúng project này)
  const remembered = JSON.parse(fs.readFileSync(path.join(path.dirname(w.project), '.runner', 'workbench-project.json'), 'utf8'));
  expect(JSON.stringify(remembered)).toContain('ke-toan-thu');
  // Quay lại project demo: module Customer và 3 testcase đã viết còn nguyên
  await page.click('#t-project');
  await page.locator('#pj-body tr', { hasText: demoTitle }).getByRole('button', { name: 'Mở project này' }).click();
  await confirmModal(page, 'Mở project');
  await expect(page.locator('#f-project')).toHaveText(demoTitle, { timeout: 30_000 });
  await expect(page.locator('#v-home')).toContainText('Customer');
  await page.click('#t-project');
  await expect(page.locator('.hist[data-page="project"] .hist-body tr').first()).toContainText(`Mở project ${demoTitle} (trước đó: Kế toán thử)`);
});
