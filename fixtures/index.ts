import { test as base, expect } from '@playwright/test';

/**
 * Điểm mở rộng cho fixture dùng chung (Page Object, runner, dữ liệu).
 * Hiện chưa có fixture riêng; import `test` và `expect` từ đây để sau này thêm không phải sửa từng file test.
 *   import { test, expect } from '@fixtures';
 */
export const test = base;
export { expect };
