import { defineConfig, devices } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { env, authFile } from './utils/env';
import { acquireRunLock, releaseRunLock } from '@qa/core/runner/run-lock';

/*
 * Khóa chạy (U.5): chỉ tiến trình chính của `playwright test` (không phải worker, không phải --list) giữ khóa.
 * Phải lấy khóa ở đây vì Playwright xóa test-results trước cả globalSetup.
 */
const isMainTestRun =
  !process.env.TEST_WORKER_INDEX &&
  process.argv.includes('test') &&
  !process.argv.includes('--list') &&
  !process.argv.includes('--help');
if (isMainTestRun) {
  const parent = Number(process.env.RUN_LOCK_PARENT) || undefined;
  const lock = acquireRunLock(process.env.RUN_ID ? `lượt chạy ${process.env.RUN_ID}` : 'lượt chạy từ dòng lệnh', parent);
  if (!lock.ok) {
    console.error(`✖ ${lock.error}`);
    process.exit(2);
  }
  process.on('exit', releaseRunLock);
}

console.log(`▶ Chạy trên môi trường: ${env.name.toUpperCase()} (${env.baseUrl}), giao diện ${env.uiLang.toUpperCase()}`);

interface QuarantineCfg {
  quarantined?: { id: string; reason?: string }[];
}

function loadQuarantinedRegexes(): RegExp[] {
  try {
    const p = path.resolve(process.cwd(), 'config/quarantine.json');
    if (!fs.existsSync(p)) return [];
    const cfg = JSON.parse(fs.readFileSync(p, 'utf8')) as QuarantineCfg;
    return (cfg.quarantined ?? [])
      .map((q) => q.id?.trim())
      .filter((id): id is string => Boolean(id))
      .map((id) => new RegExp(`^${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`));
  } catch {
    return [];
  }
}

const quarantinedRegexes = loadQuarantinedRegexes();

/**
 * Cấu hình Playwright.
 * - Chỉ Chromium (Constitution: hệ thống nội bộ, một trình duyệt).
 * - Đăng nhập một lần ở project `setup`, các test dùng lại phiên đã lưu (Operation).
 * - Biến môi trường nạp trong utils/env.ts, không nạp dotenv ở đây.
 */
export default defineConfig({
  testDir: './tests',
  /* Test độc lập nên chạy song song được; nhóm cần thứ tự sẽ khai báo serial riêng */
  fullyParallel: true,
  /* Báo lỗi trên CI nếu lỡ để test.only trong source */
  forbidOnly: !!process.env.CI,
  /* Chạy lại 1 lần ở Nightly/CI để phát hiện test flaky (GĐ4.3) */
  retries: process.env.CI || process.env.NIGHTLY ? 1 : 0,
  /* Ít worker để không làm nặng môi trường TEST dùng chung */
  workers: process.env.CI ? 1 : 2,
  /* Mỗi môi trường một thư mục report riêng, không ghi đè nhau */
  reporter: [
    ['html', { outputFolder: `playwright-report/${env.name}`, open: 'never' }],
    ['list'],
    ['@qa/core/runner/report/xlsx-reporter.ts'],
    ['@qa/core/runner/report/bug-draft-reporter.ts'],
    ['@qa/core/runner/report/json-reporter.ts'],
    /* U.11: tiến độ cho QA Workbench, chỉ khi Workbench chạy */
    ...(process.env.WB_PROGRESS === '1' ? ([['@qa/core/runner/report/progress-reporter.ts']] as const) : []),
  ],
  /* Mỗi test chạy tối đa; UAT chậm hơn nên cho thêm thời gian */
  timeout: env.name === 'uat' ? 120_000 : 90_000,
  expect: { timeout: env.timeout.medium },

  use: {
    baseURL: env.baseUrl,
    locale: 'en-US',
    testIdAttribute: 'data-testid',
    /* Một thao tác (click, fill…) không chờ quá 30 giây, tránh treo tới hết timeout của test */
    actionTimeout: 30_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    /* Đăng nhập Manager (operator02), chạy riêng khi cần: npm run setup:auth:manager. Không nằm trong dependencies của project nào */
    { name: 'setup-manager', testMatch: /manager\.setup\.ts/ },
    /* Đăng nhập Sales (sale01): smoke E2E cần cho bước tạo Quotation/Order. Chạy: npm run setup:auth:sales */
    { name: 'setup-sales', testMatch: /sales\.setup\.ts/ },
    /* Đăng nhập Pricing (pricing04): smoke E2E cần cho Costing/Pricing của Quotation. Chạy: npm run setup:auth:pricing */
    { name: 'setup-pricing', testMatch: /pricing\.setup\.ts/ },
    /* Đăng nhập test1: có quyền Costing Quotation. Chạy: npm run setup:auth:test1 */
    { name: 'setup-test1', testMatch: /test1\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: authFile('ops') },
      dependencies: ['setup'],
      /* TC đổi dữ liệu dùng chung (@state-change) & test cách ly (config/quarantine.json) tách khỏi bộ chính */
      grepInvert: [/@state-change/, ...quarantinedRegexes],
    },
    ...(quarantinedRegexes.length > 0
      ? [
          {
            name: 'quarantine',
            use: { ...devices['Desktop Chrome'], storageState: authFile('ops') },
            grep: quarantinedRegexes,
          },
        ]
      : []),
    {
      name: 'state-change',
      testMatch: /tc\.spec\.ts/,
      grep: /@state-change/,
      use: { ...devices['Desktop Chrome'], storageState: authFile('ops') },
      /* Chạy sau khi xong các TC thường; trong project này các test chạy lần lượt theo thứ tự trong Excel */
      dependencies: ['chromium'],
      fullyParallel: false,
    },
  ],
});
