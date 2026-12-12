import { defineQaConfig } from '@qa/core/playwright/config';

/**
 * Cấu hình Playwright của FMS: phần chung (khóa chạy, môi trường, bộ ghi kết quả, cách ly, chromium/state-change)
 * do lõi tạo từ project.json. Ở đây chỉ khai các bước đăng nhập thêm của từng vai.
 */
export default defineQaConfig({
  extraProjects: [
    /* Đăng nhập Manager (operator02), chạy riêng khi cần: npm run setup:auth:manager */
    { name: 'setup-manager', testMatch: /manager\.setup\.ts/ },
    /* Đăng nhập Sales (sale01): smoke E2E cần cho bước tạo Quotation/Order. Chạy: npm run setup:auth:sales */
    { name: 'setup-sales', testMatch: /sales\.setup\.ts/ },
    /* Đăng nhập Pricing (pricing04): Costing/Pricing của Quotation. Chạy: npm run setup:auth:pricing */
    { name: 'setup-pricing', testMatch: /pricing\.setup\.ts/ },
    /* Đăng nhập test1: có quyền Costing Quotation. Chạy: npm run setup:auth:test1 */
    { name: 'setup-test1', testMatch: /test1\.setup\.ts/ },
  ],
});
