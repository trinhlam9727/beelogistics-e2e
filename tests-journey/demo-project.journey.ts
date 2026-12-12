/**
 * Q-GATE hành trình 3 (S.6.3–S.6.4, tiêu chí (a) đầy đủ của file 09): một project mới chạy được CHỈ bằng cấu hình,
 * làm hoàn toàn trên giao diện Workbench, không sửa mã lõi.
 *   D1–D3 (S.6.3): project demo: đăng nhập, Lead bật Nâng cao, bấm "Thu nhãn" cho mọi màn của module Customer
 *                  → Tổng quan báo module Customer 🟢 Sẵn sàng; nhãn thu được khớp config/labels.json của repo.
 *   D4–D10 (S.6.4): Lead bấm "Tạo project mới" (demo2) → Mở → tài khoản → đăng nhập → thêm màn → thu nhãn
 *                  → viết testcase bằng câu → gom suite → Chạy → xem kết quả, testcase fail có ảnh chụp
 *                  → thư mục core/ của repo không đổi.
 */
import { test, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { confirmModal, createWorld, freePort, git, okToast, REPO, type World } from './world';

let w: World;
let page: Page;
let appUrl = '';
const coreState = () => execFileSync('git', ['status', '--porcelain', '--', 'core'], { cwd: REPO, encoding: 'utf8' });
let coreBefore = '';

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  coreBefore = coreState();
  const appPort = await freePort();
  appUrl = `http://127.0.0.1:${appPort}`;
  w = await createWorld({
    from: 'demo', name: 'demo',
    patchProject: (p) => { p.localApp.port = appPort; p.environments.test.baseUrl = appUrl; },
  });
  await w.start();
  page = await browser.newPage();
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

const screenRow = (name: string) => page.locator('#l-screens tr', { hasText: name });
const roleRow = () => page.locator('#h-body tr', { hasText: /Tài khoản Người dùng/ });

/** Trang 1.4: điền tài khoản, Lưu; trang 1.7: bấm Đăng nhập ở dòng vai, chờ báo đã đăng nhập */
async function accountAndLogin(fill: Record<string, string>) {
  await page.click('#t-env');
  for (const [k, v] of Object.entries(fill)) await page.locator(`#e-f-${k}`).fill(v);
  await page.click('#e-save');
  await okToast(page, /Đã lưu/);
  await page.click('#t-health');
  await expect(page.locator('#h-body tr').first()).toBeVisible();
  await roleRow().getByRole('button', { name: /Đăng nhập/ }).click();
  await expect(page.locator('#h-loginmsg')).toContainText(/Đã đăng nhập vai Người dùng/, { timeout: 90_000 });
}

/** Trang 1.5: Lead đặt PIN (PIN theo từng project) rồi bật Nâng cao */
async function leadAdvanced() {
  await page.click('#t-pin');
  await page.fill('#pin-new', '2468');
  await page.fill('#pin-new2', '2468');
  await page.fill('#pin-who', 'Lead QA');
  await page.click('#pin-save');
  await okToast(page, 'Đã đặt PIN');
  await page.selectOption('#mode', 'nang-cao');
  await page.fill('#m-pin', '2468');
  await page.fill('#m-who', 'Lead QA');
  await page.click('#m-ok');
  await expect(page.locator('body')).toHaveClass(/m-nang-cao/);
}

/** Trang Màn & nhãn: tick đúng các màn, bấm Thu nhãn, chờ xong */
async function harvest(module: string, unitLabel: string, screens: string[]) {
  await page.click('#t-labels');
  await page.selectOption('#l-mod', module);
  for (const s of screens) await expect(screenRow(s)).toBeVisible();
  for (const cb of await page.locator('#l-screens .l-pick').all()) if (await cb.isEnabled()) await cb.uncheck();
  for (const s of screens) await screenRow(s).locator('.l-pick').check();
  await expect(page.locator('#l-harvest')).toHaveText(`Thu nhãn ${screens.length} màn đã chọn`);
  await page.click('#l-harvest');
  await expect(page.locator('#l-prog')).toContainText(`Thu nhãn ${unitLabel} xong`, { timeout: 120_000 });
  for (const s of screens) await expect(page.locator('#l-prog')).toContainText(new RegExp(`🟢 ${s}: \\d+ nhãn`));
}

const elementsOf = (labels: any, screen: string): string[] =>
  ((labels.screens?.[screen]?.elements ?? []) as { name: string; component: string }[]).map((e) => `${e.component}: ${e.name}`).sort();

test('D1 (S.6.3) project demo: điền tài khoản, đăng nhập bằng nút, Lead bật Nâng cao', async () => {
  await page.goto(`${w.url}/workbench`);
  await expect(page.locator('#v-home')).toContainText('Customer');
  await accountAndLogin({ DEMO_USER: 'lan', DEMO_PASS: 'demo' });
  await leadAdvanced();
});

test('D2 (S.6.3) bấm "Thu nhãn" cho mọi màn của module Customer: mỗi màn có nhãn', async () => {
  // Bỏ nhãn đang có để chắc nhãn là do nút Thu nhãn sinh ra (như project mới chưa từng thu)
  const lf = path.join(w.project, 'config', 'labels.json');
  const fresh = JSON.parse(fs.readFileSync(lf, 'utf8'));
  for (const k of Object.keys(fresh.screens ?? {})) delete fresh.screens[k];
  fs.writeFileSync(lf, JSON.stringify(fresh, null, 2) + '\n');
  await page.goto(`${w.url}/workbench`);
  await harvest('CUSTOMER', 'Customer', ['Customer List', 'Customer Create']);
});

test('D3 (S.6.3) nhãn thu bằng nút khớp config/labels.json của repo; trang Testcase báo module Customer đủ nhãn', async () => {
  const got = JSON.parse(fs.readFileSync(path.join(w.project, 'config', 'labels.json'), 'utf8'));
  const repo = JSON.parse(fs.readFileSync(path.join(REPO, 'projects', 'demo', 'config', 'labels.json'), 'utf8'));
  for (const s of ['Customer List', 'Customer Create']) {
    expect(elementsOf(got, s).length).toBeGreaterThan(0);
    expect(elementsOf(got, s), `${s}: nhãn trong repo phải là nhãn do nút Thu nhãn sinh ra`).toEqual(elementsOf(repo, s));
  }
  await page.click('#t-home');
  await expect(page.locator('#v-home tr', { hasText: 'Customer' }).first()).toContainText('2/2 màn có nhãn');
  await page.click('#t-tc');
  await page.selectOption('#u-mod', 'CUSTOMER');
  await expect(page.locator('#u-ready')).toContainText('🟢 2/2 màn có nhãn');
});

test('D3b (S.6.3) gom suite module Customer, bấm Chạy, Đạt hết → Tổng quan: module Customer 🟢 Sẵn sàng', async () => {
  await page.click('#t-suite');
  await page.click('#s-new-top');
  const opt = page.locator('#s-unit option', { hasText: 'Customer' }).first();
  await page.selectOption('#s-unit', (await opt.getAttribute('value'))!);
  await page.fill('#s-name', 'Customer – S.6.3');
  await page.check('#s-pick-all');
  await page.click('#s-save');
  await okToast(page, 'Đã lưu suite');
  await page.click('#s-run');
  await confirmModal(page, '▶ Chạy');
  await expect(page.locator('#r-status')).toContainText(/Suite .* · (Đạt|Có testcase fail|Lỗi khi chạy)/, { timeout: 170_000 });
  await expect(page.locator('#r-ptext')).toContainText('Fail 0');
  await page.click('#t-home');
  await expect(page.locator('#v-home tr', { hasText: 'Customer' }).first().locator('span.st')).toHaveText('Sẵn sàng');
});

test('D4 (S.6.4) Lead bấm "Tạo project mới" (demo2, địa chỉ web mẫu), bấm Mở → Workbench sang demo2', async () => {
  await page.click('#t-project');
  await page.click('#pj-new');
  await page.fill('#pj-title', 'Demo 2');
  await page.fill('#pj-name', 'demo2');
  await page.fill('#pj-url', appUrl);
  await page.click('#pj-save');
  await okToast(page, /Demo 2/);
  expect(fs.existsSync(path.join(path.dirname(w.project), 'demo2', 'project.json'))).toBe(true);
  await page.locator('#pj-body tr', { hasText: 'Demo 2' }).getByRole('button', { name: 'Mở project này' }).click();
  await confirmModal(page, 'Mở project');
  await expect(page.locator('#f-project')).toHaveText('Demo 2', { timeout: 30_000 });
});

test('D5 (S.6.4) demo2: tài khoản ở 1.4, đăng nhập bằng nút (trang đăng nhập theo khung mặc định), Lead bật Nâng cao', async () => {
  await accountAndLogin({ DEMO2_USER: 'lan', DEMO2_PASS: 'demo' });
  expect(fs.existsSync(path.join(path.dirname(w.project), 'demo2', '.auth', 'test-user.json'))).toBe(true);
  await leadAdvanced();
});

test('D6 (S.6.4) demo2: thêm màn "Customer List" ở Màn & nhãn rồi bấm Thu nhãn', async () => {
  await page.click('#t-labels');
  await page.selectOption('#l-mod', 'MODULE1');
  await page.click('#l-add');
  await page.fill('#l-name', 'Customer List');
  await page.fill('#l-url', '/customers');
  await page.click('#l-save');
  await okToast(page, 'Đã thêm màn Customer List');
  await harvest('MODULE1', 'Module đầu tiên', ['Customer List']);
});

const step = (n: number) => page.locator('#t-steps .step').nth(n - 1);
const tcs: string[] = [];

/** Viết 1 testcase bằng câu: Mở màn "Customer List", Kiểm tra thấy chữ <text>; Kiểm tra các bước; Lưu */
async function writeTc(summary: string, text: string) {
  await page.click('#u-new-top');
  await expect(page.locator('#t-form')).toBeVisible();
  await step(1).locator('.body select').selectOption('Customer List');
  await page.click('#t-addstep');
  await step(2).locator('select.kind').selectOption('kt-chu');
  await step(2).locator('.body input').first().fill(text);
  await page.fill('#t-Summary', summary);
  await page.click('#t-check');
  await expect(page.locator('#t-out')).not.toContainText(/lỗi|không hợp lệ/i);
  await page.click('#t-save');
  await okToast(page, /Đã lưu TC-/);
  tcs.push((await page.locator('#t-id').inputValue()).trim());
}

test('D7 (S.6.4) demo2: tạo chức năng, viết testcase bằng câu (1 testcase đúng, 1 testcase cố ý sai chữ để có ảnh chụp)', async () => {
  await page.click('#t-tc');
  await page.selectOption('#u-mod', 'MODULE1');
  await page.click('#u-fnnew');
  await page.fill('#u-fnname', 'Customer Search');
  await page.click('#u-fnadd');
  await expect(page.locator('#u-fn')).toContainText('Customer Search');
  await writeTc('Danh sách khách hàng mở được', 'Customers');
  await writeTc('Cố ý sai: chữ không có trên trang (để thấy ảnh chụp lúc fail)', 'Chữ này không có trên trang');
  expect(tcs).toHaveLength(2);
  expect(fs.readdirSync(path.join(path.dirname(w.project), 'demo2', 'specs', 'modules')).some((f) => f.endsWith('.xlsx'))).toBe(true);
});

let suiteId = '';

test('D8 (S.6.4) demo2: gom suite cho module, Lưu', async () => {
  // G-45: D7 vừa lưu testcase, không tải lại trang. Sang 3.1 Suite thì ô Module phải thấy ngay 2 testcase tự động
  await page.click('#t-suite');
  await page.click('#s-new-top');
  const opt = page.locator('#s-unit option', { hasText: 'Module đầu tiên' }).first();
  await expect(opt).toContainText('(2 tự động)');
  await expect(opt).not.toContainText('chưa có testcase tự động');
  await page.selectOption('#s-unit', (await opt.getAttribute('value'))!);
  await page.fill('#s-name', 'Demo 2 – Q-GATE');
  await page.check('#s-pick-all');
  await expect(page.locator('#s-count')).toContainText('2');
  await page.click('#s-save');
  suiteId = /Đã lưu suite (\S+)/.exec(await okToast(page, 'Đã lưu suite'))![1];
});

test('D9 (S.6.4) demo2: bấm Chạy; kết quả Đạt 1, Fail 1; testcase fail có câu lỗi dễ hiểu và ảnh chụp mở được', async () => {
  await page.click('#s-run');
  await confirmModal(page, '▶ Chạy');
  await expect(page.locator('#r-status')).toContainText(/Suite .* · (Đạt|Có testcase fail|Lỗi khi chạy)/, { timeout: 170_000 });
  await expect(page.locator('#r-ptext')).toContainText('Đạt 1');
  await expect(page.locator('#r-ptext')).toContainText('Fail 1');
  await page.click('#t-results');
  await page.click('#r-reload');
  await page.locator('#r-body tr', { hasText: suiteId }).first().click();
  await expect(page.locator('#r-sum')).toContainText('Fail 1');
  // Bảng kết quả mở sẵn testcase fail: câu lỗi dễ hiểu, bước lỗi, màn, ảnh chụp
  await expect(page.locator('#r-tests')).toContainText(tcs[1]);
  await expect(page.locator('#r-tests')).toContainText('Bước 2: Kiểm tra thấy "Chữ này không có trên trang"');
  await expect(page.locator('#r-tests')).toContainText('Không thấy văn bản "Chữ này không có trên trang"');
  const img = page.locator('img[alt="Ảnh màn hình lúc fail"]').first();
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
});

test('D10 (S.6.4) tiêu chí (a): cả hành trình demo2 không đổi mã lõi (git status core/ như trước khi chạy)', async () => {
  expect(coreState()).toBe(coreBefore);
  // demo2 chỉ gồm cấu hình và dữ liệu: file sẽ lên git (bỏ file sinh ra như playwright-report, results) không có mã
  const files = git(w.repo, 'ls-files', '--others', '--exclude-standard', '--', 'projects/demo2').split('\n').filter(Boolean);
  expect(files).toContain('projects/demo2/project.json');
  expect(files.some((f) => f.endsWith('.xlsx'))).toBe(true);
  expect(files.filter((f) => /\.(ts|js|mjs|cjs)$/.test(f))).toEqual([]);
});
