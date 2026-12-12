import { test, expect } from '@playwright/test';
import { UiError, UserError } from '../../../runner/core/errors';

/** Các kiểu fail mẫu cho TC-WB-R02. Tên bước giống dòng Test Steps trong Excel. */
const PAGE = '<h1>Customer Search</h1><button>Search</button><table><tr><td>Status</td><td>Inactive</td></tr></table><div id="t">Customer A</div>';
const open = async (page: import('@playwright/test').Page) => {
  await test.step('Mở | màn hình | Customer Search', async () => { await page.setContent(PAGE); });
};

test('TC-SAMPLE-001 Nhãn đã đổi trên màn', async ({ page }) => {
  await open(page);
  await test.step('Bấm | button | Tìm kiếm', async () => { throw new UiError("Không thấy button 'Tìm kiếm' trên màn hình. Có phải: Search?"); });
});

test('TC-SAMPLE-002 Giá trị khác mong đợi', async ({ page }) => {
  await open(page);
  await test.step('Kiểm tra | chữ | Customer B', async () => { await expect(page.locator('#t')).toHaveText('Customer B'); });
});

test('TC-SAMPLE-003 Bước viết sai', async ({ page }) => {
  await open(page);
  await test.step('Kiểm tra | bảng | đếm cột', async () => { throw new UserError('chưa có keyword cho Kiểm tra | bảng'); });
});

test('TC-SAMPLE-004 Môi trường không vào được', async ({ page }) => {
  await test.step('Mở | url | | http://127.0.0.1:9/customers', async () => { await page.goto('http://127.0.0.1:9/customers', { timeout: 3000 }); });
});

test('TC-SAMPLE-005 Phần tử mất khỏi màn', async ({ page }) => {
  await open(page);
  await test.step('Bấm | button | Export', async () => { throw new UiError("Không thấy button 'Export' trên màn hình"); });
});

test('TC-SAMPLE-006 Bug-known nay đạt', async ({ page }) => {
  test.fail(true, 'Bug-known');
  await open(page);
});

test('TC-SAMPLE-007 Đạt', async ({ page }) => {
  await open(page);
});
