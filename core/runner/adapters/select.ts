import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/**
 * Chọn một giá trị trong dropdown của app. Có hai kiểu:
 *  - input role=combobox (Status, Company Type): sau khi chọn, ô hiện giá trị đã chọn
 *  - button[data-slot=select-trigger] (Per page): nút hiện giá trị đã chọn
 *  - thẻ <select> gốc của trình duyệt (web đơn giản, project demo): chọn theo chữ hiện của tùy chọn
 */
export async function selectOption(page: Page, control: Locator, value: string): Promise<void> {
  const tag = await control.evaluate((e) => e.tagName);
  if (tag === 'SELECT') {
    const texts = await control.locator('option').allInnerTexts();
    if (!texts.map((t) => t.trim()).includes(value)) throw new Error(`Dropdown không có tùy chọn '${value}'. Có: ${texts.map((t) => t.trim()).join('; ')}`);
    await control.selectOption({ label: value });
    await expect(control.locator('option:checked'), `Dropdown không giữ giá trị '${value}'`).toHaveText(value);
    return;
  }
  const isInput = tag === 'INPUT';
  // Ô tìm mã/tên (Country, City): phải gõ từ khóa thì danh sách gợi ý mới hiện
  const lookup = isInput && /code\/name/i.test((await control.getAttribute('placeholder')) ?? '');
  const shown = (timeout: number) => (isInput ? expect(control, `Dropdown không giữ giá trị '${value}'`).toHaveValue(value, { timeout }) : expect(control, `Dropdown không giữ giá trị '${value}'`).toHaveText(value, { timeout }));
  const opts = page.getByRole('option');

  const attempt = async (last: boolean) => {
    await control.click({ timeout: 10_000 });
    if (lookup) await control.fill(value.split(' - ')[0], { timeout: 10_000 });
    await opts.first().waitFor({ state: 'visible', timeout: 6_000 });
    try {
      await page.getByRole('option', { name: value, exact: true }).first().click({ timeout: 4_000 });
    } catch (e) {
      // Danh sách mở ở cuối trang có thể nằm ngoài khung nhìn (Radix Select): chọn bằng bàn phím
      if (isInput) throw e;
      const texts = (await opts.allInnerTexts()).map((t) => t.trim());
      const target = texts.indexOf(value);
      if (target < 0) throw new Error(`Dropdown không có tùy chọn '${value}'. Có: ${texts.join('; ')}`);
      const selected = await opts.evaluateAll((els) => els.findIndex((el) => el.getAttribute('aria-selected') === 'true'));
      const from = Math.max(selected, 0);
      for (let i = 0; i < Math.abs(target - from); i++) await page.keyboard.press(target > from ? 'ArrowDown' : 'ArrowUp');
      await page.keyboard.press('Enter');
    }
    await shown(last ? 15_000 : 3_000);
  };

  // Thử tối đa 3 lần: danh sách đang tải lại, tra cứu chậm hoặc mở sát đáy trang có thể làm một lần chọn không ăn
  for (let n = 1; n <= 3; n++) {
    try {
      await attempt(n === 3);
      return;
    } catch (e) {
      if (n === 3) throw e;
      await page.keyboard.press('Escape');
    }
  }
}

/** Đọc danh sách tùy chọn của dropdown rồi đóng lại, không chọn. */
export async function readOptions(page: Page, control: Locator): Promise<string[]> {
  if ((await control.evaluate((e) => e.tagName)) === 'SELECT') return (await control.locator('option').allInnerTexts()).map((s) => s.trim());
  await control.click();
  const opts = page.getByRole('option');
  await opts.first().waitFor({ state: 'visible' });
  const texts = (await opts.allInnerTexts()).map((s) => s.trim());
  await page.keyboard.press('Escape');
  return texts;
}
