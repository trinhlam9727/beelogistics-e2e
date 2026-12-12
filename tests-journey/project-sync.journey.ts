/**
 * Q-GATE hành trình 4 (G-44): Lead tạo project mới ngay trên máy đang dùng FMS rồi gửi project đó lên GitHub,
 * tất cả bằng nút trên Workbench:
 *   P1 FMS: Lead bật Nâng cao, trang 1.1 tạo project "Kế toán thử" (ke-toan-thu).
 *   P2 Vẫn ở FMS: Lấy bản mới nhất KHÔNG bị chặn bởi file của project mới; trang Đồng bộ nhắc project mới chưa gửi.
 *   P3 Mở project mới, điền tài khoản ở 1.4 (tạo .env.test trên máy), thêm màn (G-28: harvest.json), Đồng bộ lên:
 *      nhánh wb/ trên remote có project.json, README.md, .env.example, harvest.json; KHÔNG có .env.test/.auth/.runner.
 *   P4 Lead gộp. Mở lại FMS, Lấy bản mới nhất: máy về main đúng bằng remote, có project mới, FMS còn nguyên.
 */
import { test, expect, type Page } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { confirmModal, createWorld, git, okToast, type World } from './world';

let w: World;
let page: Page;
let wbBranch = '';
const NEW = 'ke-toan-thu';
const newDir = () => path.join(path.dirname(w.project), NEW);

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  w = await createWorld({ from: 'fms', name: 'fms' });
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

async function openProject(title: string | RegExp) {
  await page.click('#t-project');
  await page.locator('#pj-body tr', { hasText: title }).getByRole('button', { name: 'Mở project này' }).click();
  await confirmModal(page, 'Mở project');
  await expect(page.locator('#f-project')).toHaveText(title, { timeout: 30_000 });
}

test('P1 FMS: Lead bật Nâng cao, tạo project "Kế toán thử" ở trang 1.1', async () => {
  await page.goto(`${w.url}/workbench`);
  await expect(page.locator('#f-project')).toHaveText('FMS (Oxen One)');
  await leadAdvanced();
  await page.click('#t-project');
  await page.click('#pj-new');
  await page.fill('#pj-title', 'Kế toán thử');
  await expect(page.locator('#pj-name')).toHaveValue(NEW);
  await page.fill('#pj-url', 'https://ketoan.example.invalid');
  await page.click('#pj-save');
  await okToast(page, /Kế toán thử/);
  expect(fs.existsSync(path.join(newDir(), 'project.json'))).toBe(true);
});

test('P2 vẫn ở FMS: Lấy bản mới nhất không bị chặn bởi file của project mới; trang Đồng bộ nhắc project mới chưa gửi', async () => {
  // Lead đẩy một thay đổi lên main để có bản mới thật
  const lead = w.lead();
  fs.writeFileSync(path.join(lead, 'GHI-CHU-LEAD.md'), 'bản mới\n');
  git(lead, 'add', '-A'); git(lead, 'commit', '-q', '-m', 'Lead: ghi chú'); git(lead, 'push', '-q', 'origin', 'main');
  await page.click('#t-sync');
  await page.click('#y-refresh');
  await expect(page.locator('#y-status')).toContainText(`Project "${NEW}"`);
  await expect(page.locator('#y-status')).not.toContainText('không phải testcase bị sửa');
  await page.click('#y-down');
  await expect(page.locator('#y-msgbox')).toContainText(/Đã lấy bản mới nhất|Lỗi|file không phải testcase/, { timeout: 120_000 });
  await expect(page.locator('#y-msgbox')).toContainText('Đã lấy bản mới nhất');
  expect(fs.existsSync(path.join(w.repo, 'GHI-CHU-LEAD.md'))).toBe(true);
  expect(git(w.repo, 'rev-parse', 'HEAD')).toBe(git(w.remote, 'rev-parse', 'main'));
});

test('P3 mở project mới, điền tài khoản, thêm màn, Đồng bộ lên: GitHub có project.json/README/.env.example/harvest.json, không có file bí mật', async () => {
  await openProject('Kế toán thử');
  // Tài khoản ở 1.4: tạo config/.env.test trên máy (không được lên GitHub)
  await page.click('#t-env');
  await page.locator('#e-f-KE_TOAN_THU_USER').fill('lan');
  await page.locator('#e-f-KE_TOAN_THU_PASS').fill('MatKhau-Bi-Mat-1');
  await page.click('#e-save');
  await okToast(page, /Đã lưu/);
  expect(fs.readFileSync(path.join(newDir(), 'config', '.env.test'), 'utf8')).toContain('KE_TOAN_THU_PASS');
  // Thêm màn (G-28: config/harvest.json phải được gửi); project mới cần PIN riêng
  await leadAdvanced();
  await page.click('#t-labels');
  await page.selectOption('#l-mod', 'MODULE1');
  await page.click('#l-add');
  await page.fill('#l-name', 'Danh sách hóa đơn');
  await page.fill('#l-url', '/invoices');
  await page.click('#l-save');
  await okToast(page, 'Đã thêm màn Danh sách hóa đơn');
  // Đồng bộ lên bằng nút
  await page.click('#t-sync');
  await expect(page.locator('#y-status')).toContainText(/file testcase\/suite\/plan chưa đồng bộ/);
  await page.fill('#y-msg', 'Thêm project Kế toán thử');
  await page.fill('#y-who', 'Lead QA');
  await page.click('#y-up');
  await expect(page.locator('#y-msgbox')).toContainText(/Xong\.|Lỗi|Chặn/, { timeout: 120_000 });
  await expect(page.locator('#y-msgbox')).toContainText('Xong.');
  // Vừa gửi: trang nói đúng là đang chờ Lead gộp (không báo nhầm "đã được gộp")
  await page.click('#y-refresh');
  await expect(page.locator('#y-status')).toContainText('chưa về bản chính (chờ Lead QA gộp)');
  wbBranch = git(w.repo, 'rev-parse', '--abbrev-ref', 'HEAD');
  expect(wbBranch).toMatch(/^wb\//);
  const sent = git(w.remote, 'ls-tree', '-r', '--name-only', wbBranch).split('\n');
  for (const f of ['project.json', 'README.md', 'config/.env.example', 'config/harvest.json', 'config/modules.json']) expect(sent).toContain(`projects/${NEW}/${f}`);
  expect(sent.filter((f) => f.startsWith(`projects/${NEW}/`) && /\.env\.(?!example)|\/\.auth\/|\/\.runner\//.test(f))).toEqual([]);
  // Mật khẩu không nằm trong bất kỳ file nào đã gửi
  // git grep trả mã 1 khi không tìm thấy: đó chính là điều mong đợi
  const found = spawnSync('git', ['grep', '-l', 'MatKhau-Bi-Mat-1', wbBranch, '--', `projects/${NEW}`], { cwd: w.remote, encoding: 'utf8' });
  expect(found.status, found.stdout).toBe(1);
});

test('P4 Lead gộp; mở lại FMS, Lấy bản mới nhất: máy về main bằng remote, có project mới, FMS còn nguyên', async () => {
  w.leadMerge(wbBranch);
  await openProject('FMS (Oxen One)');
  await page.click('#t-sync');
  await page.click('#y-refresh');
  await page.click('#y-down');
  await expect(page.locator('#y-msgbox')).toContainText(/đã đưa máy về bản chính|Lỗi|trùng|file không phải testcase/, { timeout: 120_000 });
  await expect(page.locator('#y-msgbox')).toContainText('đã đưa máy về bản chính');
  expect(git(w.repo, 'rev-parse', '--abbrev-ref', 'HEAD')).toBe('main');
  expect(git(w.repo, 'rev-parse', 'HEAD')).toBe(git(w.remote, 'rev-parse', 'main'));
  expect(git(w.repo, 'ls-files', '--', `projects/${NEW}/project.json`)).toBe(`projects/${NEW}/project.json`);
  // Tài khoản của project mới vẫn chỉ ở trên máy
  expect(fs.existsSync(path.join(newDir(), 'config', '.env.test'))).toBe(true);
  expect(git(w.repo, 'ls-files', '--', `projects/${NEW}/config/.env.test`)).toBe('');
  await page.click('#t-home');
  await expect(page.locator('#v-home')).toContainText('Partner');
});
