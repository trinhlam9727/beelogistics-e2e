import { defineConfig } from '@playwright/test';

/**
 * G-32: kiểm import của gói @qa/core CHẠY QUA PLAYWRIGHT (không chỉ node:test/tsx).
 * Playwright nạp TypeScript theo cách riêng; một import động `await import('@qa/core/...')` từng chạy được dưới tsx
 * nhưng hỏng dưới Playwright, làm đăng nhập kiểu mới của project lỗi trên máy thật. CI chạy: npm run -w core test:imports
 */
export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts$/,
  reporter: 'line',
  workers: 1,
  use: { trace: 'off' },
});
