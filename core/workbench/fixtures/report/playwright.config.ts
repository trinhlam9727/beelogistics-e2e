import { defineConfig } from '@playwright/test';
import * as path from 'node:path';

/**
 * TC-WB-R02: chạy các kiểu fail mẫu qua đúng bộ ghi kết quả (json-reporter, progress-reporter) để kiểm câu lỗi, ảnh, tiến độ.
 * Không mở môi trường TEST: trang dựng bằng page.setContent. Chỉ chạy từ workbench/workbench.test.ts.
 */
const root = path.resolve(__dirname, '../../..'); // core/
export default defineConfig({
  testDir: __dirname,
  testMatch: 'samples.spec.ts',
  workers: 2,
  retries: 0,
  timeout: 8_000,
  expect: { timeout: 800 },
  reporter: [[path.join(root, 'runner/report/json-reporter.ts')], [path.join(root, 'runner/report/progress-reporter.ts')]],
  use: {
    screenshot: 'only-on-failure',
    ...(process.env.WB_TEST_CHROMIUM ? { launchOptions: { executablePath: process.env.WB_TEST_CHROMIUM } } : {}),
  },
});
