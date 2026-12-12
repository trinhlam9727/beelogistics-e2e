import { test } from '@fixtures';
test('EXPLORE review Air', async ({ as }) => {
  test.setTimeout(3 * 60_000);
  const p = await as('ops');
  await p.goto('/sale-management/reviewing-inquiry/manual/' + (process.env.INQ ?? 'INQ-2612-0042'));
  await p.getByRole('heading', { name: 'Manual Reviewing Inquiry', level: 1 }).waitFor();
  await p.waitForLoadState('networkidle');
  await p.waitForTimeout(3000);
  await p.screenshot({ path: 'results/cost-audit-20261204/air-review.png', fullPage: true });
  const btns = await p.locator('main').getByRole('button').evaluateAll((b) => b.map((x) => `${x.textContent?.trim()}${(x as HTMLButtonElement).disabled ? '(disabled)' : ''}${x.getAttribute('title') ? ' title=' + x.getAttribute('title') : ''}`));
  console.log(JSON.stringify(btns));
});
