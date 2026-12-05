import { test } from '@fixtures';
import { FreightJobPage } from '@pages/fms/ShipmentJobPages';
test('EXPLORE AR add dialog', async ({ as }) => {
  test.setTimeout(4 * 60_000);
  const ops = await as('ops');
  const job = new FreightJobPage(ops);
  await job.open(process.env.JOB ?? 'SEA-2612-0037');
  const ar = await job.editAr();
  await ops.getByRole('tab', { name: /^All charges/ }).click();
  const panel = ops.getByRole('tabpanel', { name: /^All charges/ });
  console.log('buttons', JSON.stringify(await panel.getByRole('button').allInnerTexts()));
  console.log('ar buttons', JSON.stringify(await ar.getByRole('button').allInnerTexts()));
  const add = ops.getByRole('tabpanel', { name: /^All charges/ }).getByRole('button', { name: 'Add charge', exact: true });
  await add.click();
  await ops.waitForTimeout(2000);
  const g = ops.getByRole('tabpanel', { name: /^All charges/ }).getByRole('table').first();
  const heads = await g.getByRole('row').first().getByRole('columnheader').allInnerTexts();
  const cells = await g.getByRole('row').nth(1).evaluate((tr) => Array.from(tr.querySelectorAll('td')).map((td) => Array.from(td.querySelectorAll('input,button,[role=combobox]')).map((e) => `${e.tagName}:${e.getAttribute('role') ?? ''}:${(e as HTMLInputElement).value ?? ''}:${e.getAttribute('placeholder') ?? ''}:${e.textContent?.trim().slice(0, 20)}`).join(' / ')));
  heads.forEach((h, i) => console.log(i, h.trim(), '=>', cells[i]));
  const d = ops.getByRole('dialog').last();
  if (await d.isVisible()) {
    console.log('dialog', await d.innerText());
    await d.screenshot({ path: 'results/cost-audit-20261204/ar-add-dialog.png' });
  } else {
    await ops.screenshot({ path: 'results/cost-audit-20261204/ar-add-dialog.png', fullPage: true });
    console.log('no dialog');
  }
});
