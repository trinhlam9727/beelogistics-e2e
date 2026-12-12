import { expect, type Page } from '@playwright/test';
import { AppApi, ConsolListPage } from '@pages/fms/StatusPages';

/**
 * Helper kiểm tra quy tắc Cascade Order/BC và Split/Merge (GĐ2.4).
 * Chỉ dùng các locator/API đã được kiểm chứng trên TEST (pages/fms/StatusPages.ts, BookingPages.ts);
 * các thao tác chưa có locator UI (Cancel Order, Split/Merge BC) được đánh dấu Auto=No ở rules/state-machine.xlsx.
 */
export async function checkConsolBatchCancelCapability(page: Page): Promise<{ supported: boolean; reason?: string }> {
  await page.goto('/freight/consol-batch');
  await expect(page.locator('main')).toBeVisible();
  const buttons = (await page.locator('main').getByRole('button').allInnerTexts()).map((t) => t.trim());
  const hasCancel = buttons.some((b) => /Cancel/i.test(b));
  return hasCancel
    ? { supported: true }
    : { supported: false, reason: 'BUG-CSL-01: Màn Consol Batch chưa có thao tác Cancel (BR-CSL-07)' };
}

export async function verifyConsolDraftLockRules(page: Page, consolCode: string) {
  const api = new AppApi(page);
  const list = new ConsolListPage(page);
  await list.open();
  const st = (await api.consol(consolCode)).status;
  expect(['DRAFT', 'LOCKED']).toContain(st);

  if (st === 'LOCKED') {
    await list.select(consolCode);
    await list.act('Unlock', /Unlock consol successful/i);
  }
  await list.select(consolCode);
  const draft = await list.enabledActions();
  expect(draft.Lock).toBe(true);
  expect(draft.Unlock).toBe(false);
  expect.soft(draft['Close Consol'], 'BUG-STS-01: Close Consol không được bật khi còn DRAFT').toBe(false);
}
