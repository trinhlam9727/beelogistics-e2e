/**
 * Q-GATE hành trình 2 (project FMS thật, trang đăng nhập giả lập): G-42 xảy ra ở FMS (project.json có login.path
 * "/login" tương đối, máy không đặt BASE_URL) nên bước đăng nhập phải chạy bằng đúng project.json của FMS.
 * Thêm: máy còn bản cũ có config/labels.harvested.json trong git (trước @qa/core 0.6.4), Lead bỏ file khỏi git,
 * QA đã thu nhãn trên máy, bấm "Lấy bản mới nhất" vẫn được và giữ nhãn đã thu.
 */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createWorld, freePort, git, REPO, type World, okToast } from './world';

let w: World;
let page: Page;
let mock: ChildProcess;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  const mockPort = await freePort();
  mock = spawn(process.execPath, [path.join(REPO, 'projects', 'fms', 'tools', 'mock-login.js'), String(mockPort)], { windowsHide: true });
  w = await createWorld({
    from: 'fms', name: 'fms',
    // Như máy Trinh: chỉ có tài khoản, không có BASE_URL; địa chỉ lấy từ project.json (ở đây là trang giả lập)
    env: { OPS_USER: 'ops01', OPS_PASS: 'wrong' },
    patchProject: (p) => { p.environments.test.baseUrl = `http://127.0.0.1:${mockPort}/`; },
  });
  await w.start();
  page = await browser.newPage();
  page.on('dialog', (d) => d.accept());
});

test.afterAll(async () => {
  await page?.close();
  await w?.stop();
  mock?.kill();
  if (process.env.QGATE_KEEP) console.log(`Giữ máy giả: ${w.base}`); else w?.cleanup();
});

test.afterEach(async ({}, info) => {
  if (info.status !== info.expectedStatus) {
    await page.screenshot({ path: info.outputPath('trang.png'), fullPage: true }).catch(() => {});
    info.attachments.push({ name: 'workbench-log', contentType: 'text/plain', body: Buffer.from(w.log.join('').slice(-8000)) });
  }
});

const opsRow = () => page.locator('#h-body tr', { hasText: /Tài khoản Operation/ });
const envInput = (key: string) => page.locator(`#e-f-${key}`);

test('F1 Kiểm tra máy FMS: không có BASE_URL nhưng project.json có địa chỉ, mục file môi trường không đỏ', async () => {
  await page.goto(`${w.url}/workbench`);
  await page.click('#t-health');
  // PR 57: bấm Kiểm tra lại sớm không còn làm bảng lặp dòng (nút khóa trong lúc chờ, chỉ lượt mới nhất vẽ bảng)
  await page.click('#h-run');
  await expect(page.locator('#h-body tr', { hasText: /Cấu hình môi trường TEST/ })).not.toContainText('🔴');
  const labels = await page.$$eval('#h-body tr', (rows) => rows.map((r) => (r.children[1] as HTMLElement).innerText));
  expect(new Set(labels).size).toBe(labels.length);
  await expect(opsRow()).toBeVisible();
});

test('F2 G-42: bấm "Đăng nhập và lưu phiên" vai Operation, sai mật khẩu: báo lỗi đăng nhập (không phải "invalid URL"), câu báo còn sau Kiểm tra lại', async () => {
  await opsRow().getByRole('button', { name: /Đăng nhập/ }).click();
  await expect(page.locator('#h-loginmsg')).toContainText(/Operation: .*(không thành công|Invalid|sai)/i, { timeout: 120_000 });
  await expect(page.locator('#h-loginmsg')).not.toContainText(/invalid URL/i);
  await page.click('#h-run');
  await expect(page.locator('#h-loginmsg')).toContainText(/không thành công|Invalid|sai/i);
  expect(fs.existsSync(path.join(w.project, '.auth', 'test-ops.json'))).toBe(false);
});

test('F3 sửa mật khẩu, đăng nhập lại: chọn ENG, Login, Dashboard theo project.json FMS; lưu phiên, dòng vai xanh', async () => {
  await page.click('#t-env');
  await envInput('OPS_PASS').fill('dung-mat-khau');
  await page.click('#e-save');
  await okToast(page, /Đã lưu/);
  await page.click('#t-health');
  await expect(page.locator('#h-body tr').first()).toBeVisible();
  await opsRow().getByRole('button', { name: /Đăng nhập/ }).click();
  await expect(page.locator('#h-loginmsg')).toContainText(/Đã đăng nhập vai Operation/, { timeout: 120_000 });
  expect(fs.existsSync(path.join(w.project, '.auth', 'test-ops.json'))).toBe(true);
  await page.click('#h-run');
  await expect(opsRow()).toContainText('🟢');
});

test('F4 G-39: dữ liệu FMS thật trong bố cục máy QA qua được lint-modules, lint-qa', async () => {
  for (const tool of ['lint-modules', 'lint-qa']) {
    const r = w.check(tool);
    expect(r.code, `${tool}:\n${r.out}`).toBe(0);
  }
});

test('F5 máy bản cũ (labels.harvested.json còn trong git) đã thu nhãn; Lead bỏ file khỏi git; "Lấy bản mới nhất" vẫn được và giữ nhãn trên máy', async () => {
  const rel = 'projects/fms/config/labels.harvested.json';
  const file = path.join(w.repo, rel);
  // Dựng lại trạng thái cũ: file nằm trong git (Lead đẩy trước khi có bản 0.6.4)
  fs.writeFileSync(file, '{"version":1,"screens":{}}\n');
  git(w.repo, 'add', '-f', rel);
  git(w.repo, 'commit', '-q', '-m', 'Bản cũ: labels.harvested.json còn trong git');
  git(w.repo, 'push', '-q', '--no-verify', 'origin', 'main');
  // Lead bỏ file khỏi git trên main
  const lead = w.lead();
  git(lead, 'rm', '-q', '--cached', rel);
  git(lead, 'commit', '-q', '-m', 'Bỏ labels.harvested.json khỏi git');
  git(lead, 'push', '-q', 'origin', 'main');
  // QA thu nhãn trên máy: file bị sửa
  fs.writeFileSync(file, '{"version":1,"screens":{"Partner Search":["Nhãn thu trên máy"]}}\n');
  await page.click('#t-sync');
  await page.click('#y-refresh');
  await expect(page.locator('#y-status')).not.toContainText('labels.harvested.json');
  await page.click('#y-down');
  await expect(page.locator('#y-msgbox')).toContainText(/Đã lấy bản mới nhất/, { timeout: 90_000 });
  expect(git(w.repo, 'rev-parse', 'HEAD')).toBe(git(w.remote, 'rev-parse', 'main'));
  expect(fs.readFileSync(file, 'utf8')).toContain('Nhãn thu trên máy');
  expect(git(w.repo, 'status', '--porcelain')).toBe('');
});
