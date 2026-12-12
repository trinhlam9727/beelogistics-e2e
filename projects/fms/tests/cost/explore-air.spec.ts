import { test } from '@fixtures';
import { Ui } from '@pages/fms/ui';

/** Khảo sát form Inquiry khi chọn Air (không tạo dữ liệu) */
test('EXPLORE-AIR form Inquiry Air', async ({ as }) => {
  test.setTimeout(5 * 60_000);
  const page = await as('sales');
  const ui = new Ui(page);
  await page.goto('/sale-management/inquiry/create');
  await page.getByRole('heading', { name: 'Create an Inquiry', level: 1 }).waitFor();
  const boxes = await ui.main.getByRole('checkbox').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || e.parentElement?.textContent || e.id));
  console.log('checkboxes', JSON.stringify(boxes));
  await ui.main.getByRole('checkbox', { name: /^Air/ }).check();
  await page.waitForTimeout(1500);
  const tables = await ui.main.getByRole('table').evaluateAll((ts) => ts.map((t) => (t.querySelector('thead')?.textContent ?? '').slice(0, 300)));
  console.log('tables', JSON.stringify(tables, null, 1));
  const route = ui.main.getByRole('table').filter({ hasText: 'Shipping Type' });
  console.log('route tables', await route.count());
  const cells = route.first().getByRole('row').nth(1).getByRole('cell');
  await cells.nth(2).getByRole('combobox').click();
  await page.getByRole('option').first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  console.log('shipping types', JSON.stringify(await page.getByRole('option').allTextContents()));
  await page.keyboard.press('Escape');
  await page.screenshot({ path: 'results/cost-audit-20261204/explore-air.png', fullPage: true });
});
