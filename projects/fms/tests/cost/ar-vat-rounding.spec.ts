import { test, expect } from '@fixtures';
import { FreightJobPage } from '@pages/fms/ShipmentJobPages';
import { Ui } from '@pages/fms/ui';
import fs from 'node:fs';

/**
 * Proxy cho sample Air import C00001240 (Air chưa tạo được do Inquiry Air không Accept được):
 * thêm dòng AR tay trên Job AUTO_COST FCL để kiểm VAT/làm tròn:
 *   DO fee 800.000 VND VAT 8% → 864.000; đại lý USD 41,67 + 46,30 VAT 8% → VAT 3,33 + 3,70, tổng 95,00.
 */
const OUT = `results/cost-audit-20261204/ar-${process.env.SET ?? 'vat'}-notes.json`;
const notes: Record<string, unknown> = {};
const note = (k: string, v: unknown) => { notes[k] = v; console.log(`  · ${k}: ${JSON.stringify(v)}`); fs.writeFileSync(OUT, JSON.stringify(notes, null, 1)); };
const JOB = process.env.JOB ?? 'SEA-2612-0037';
const AIR_LINES = [
  { charge: /^SEA_FREIGHT/, type: 'SEA_FREIGHT', debtor: 'EDGWORMNC', currency: 'USD', qty: 1576.5, price: 6.6, tax: '0%', desc: 'AUTO_COST Air freight CW 1576.5 (C00001266)' },
];
const LINES = process.env.SET === 'air' ? AIR_LINES : [
  { charge: /delivery order|^D\/?O\b/i, type: 'Delivery', debtor: 'DANASGN', currency: 'VND', qty: 1, price: 800000, tax: '8%', desc: 'AUTO_COST DO fee (C00001240)' },
  { charge: /handling/i, type: 'Handling', debtor: 'EDGWORMNC', currency: 'USD', qty: 1, price: 41.67, tax: '8%', desc: 'AUTO_COST Relabeling (C00001240)' },
  { charge: /handling/i, type: 'Handling', debtor: 'EDGWORMNC', currency: 'USD', qty: 1, price: 46.3, tax: '8%', desc: 'AUTO_COST Profit share (C00001240)' },
];

test('COST-AR-VAT thêm dòng AR tay và kiểm VAT làm tròn', async ({ as }) => {
  test.setTimeout(10 * 60_000);
  const ops = await as('ops');
  const ui = new Ui(ops);
  const job = new FreightJobPage(ops);
  await job.open(JOB);
  await job.editAr();
  for (const l of LINES) {
    await ops.getByRole('tab', { name: /^All charges/ }).click();
    const panel = ops.getByRole('tabpanel', { name: /^All charges/ });
    await panel.getByRole('button', { name: 'Add charge', exact: true }).click();
    const row = panel.getByRole('table').first().getByRole('row').nth(1);
    const c = (n: number) => row.getByRole('cell').nth(n);
    await c(5).getByRole('combobox').click();
    await ops.keyboard.type(l.type, { delay: 60 });
    await ops.getByRole('option').first().waitFor({ timeout: 20_000 });
    note(`Gợi ý charge "${l.type}"`, (await ops.getByRole('option').allTextContents()).slice(0, 12));
    await ops.getByRole('option', { name: l.charge }).first().click();
    await c(6).getByRole('textbox').fill(l.desc);
    await ui.choose(c(7).getByRole('combobox'), new RegExp(l.debtor), l.debtor);
    if (l.currency !== 'VND') await ui.choose(c(11).getByRole('combobox'), new RegExp('^' + l.currency));
    if (l.qty !== 1) {
      const q = c(9).getByRole('textbox');
      await q.click();
      await ops.keyboard.press('Control+A');
      await ops.keyboard.type(String(l.qty), { delay: 40 });
    }
    const price = c(13).getByRole('textbox');
    await price.click();
    await ops.keyboard.press('Control+A');
    await ops.keyboard.type(String(l.price), { delay: 40 });
    if (l.tax !== '0%') await ui.choose(c(14).getByRole('combobox'), l.tax);
    await ops.keyboard.press('Tab');
    note(`Dòng trên form ${l.desc}`, await row.evaluate((tr) => Array.from(tr.querySelectorAll('td')).map((td) => (td.querySelector('input') as HTMLInputElement | null)?.value || td.textContent?.trim()).join(' | ')));
    const resp = ops.waitForResponse((r) => r.request().method() === 'POST' && /accounting\/ar\/charge/.test(r.url()) && !/search|summary/.test(r.url()), { timeout: 30_000 });
    await c(29).getByRole('button').first().click();
    const r = await resp;
    const body = await r.json();
    note(`Lưu ${l.desc}`, { url: new URL(r.url()).pathname.split('/').slice(-2).join('/'), sent: JSON.parse(r.request().postData() ?? '{}'), code: body.code, msg: body.message, data: body.response_data });
    expect(body.code).toBe('success');
  }
});
