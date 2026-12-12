import { defineConfig } from '@playwright/test';

/**
 * Q-GATE: test hành trình người dùng. Playwright điều khiển Workbench THẬT (tiến trình server thật, git thật,
 * web mẫu thật) trong một "máy QA giả" ở thư mục tạm. Mỗi bước bấm đúng nút người dùng bấm.
 *   npm run test:journey
 */
export default defineConfig({
  testDir: '.',
  testMatch: /.*\.journey\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  reporter: [['list']],
  outputDir: '../test-results/journey',
  use: { trace: 'off', viewport: { width: 1400, height: 1000 }, actionTimeout: 20_000 },
});
