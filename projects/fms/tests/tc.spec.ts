import { test } from '@fixtures';
import { defineKeywordTests } from '@qa/core/playwright/keyword';

/**
 * Testcase Excel của FMS: phần chạy nằm ở lõi (defineKeywordTests), FMS chỉ truyền fixture đăng nhập theo vai của mình.
 * Ví dụ:
 *   npx playwright test tests/tc.spec.ts --project=chromium --no-deps --grep "TC-PRS-BV-00[345]" --repeat-each=5
 */
defineKeywordTests(test);
