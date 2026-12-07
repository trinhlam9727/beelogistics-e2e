import { test, expect } from '@fixtures';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Câu 2 (05/12/2026): tạo AR invoice NHÁP qua màn Billing & Accounting → Create AR Invoice cho các dòng phí
 * Billable của Job AUTO_ (JOB_CODE) khách CUSTOMER. Chỉ bấm "Save Draft", KHÔNG bấm Issue/Send/Sync ERP.
 * Ghi request/response các API accounting vào results/fin-audit-20261205/raw-arinv.
 */
const DIR = 'results/fin-audit-20261205';
const CUSTOMER = process.env.CUSTOMER ?? 'DANASGN';
const JOB_CODE = process.env.JOB_CODE ?? 'SEA-2612-0043';
const TAG = process.env.TAG ?? 'fcl';
const DRY = !!process.env.DRY;

test('FIN-ARINV tạo AR invoice nháp', async ({ as }) => {
  test.setTimeout(8 * 60_000);
  const page = await as('ops');
  const raw = path.join(DIR, 'raw-arinv');
  fs.mkdirSync(raw, { recursive: true });
  let n = 0;
  page.on('response', async (r) => {
    try {
      const u = new URL(r.url());
      if (r.request().method() !== 'POST' || !/accounting|partner/.test(u.pathname)) return;
      let req: unknown = r.request().postData(); try { req = JSON.parse(String(req)); } catch { /* */ }
      const body = await r.json().catch(() => undefined);
      fs.writeFileSync(path.join(raw, `${TAG}-${String(++n).padStart(3, '0')}-${u.pathname.split('/').slice(-2).join('_')}.json`), JSON.stringify({ url: u.pathname, request: req, status: r.status(), response: body }, null, 1));
    } catch { /* */ }
  });
  await page.goto('/accounting/ar-invoice/create');
  await expect(page.getByRole('heading', { name: 'Create AR Invoice' }).first()).toBeVisible();
  const main = page.locator('main').first();
  // Customer: ô lookup
  const cust = main.locator('input[name="debtor_id"]');
  await cust.click();
  await cust.fill(CUSTOMER);
  await page.waitForTimeout(2500);
  const opt = page.getByRole('option').filter({ hasText: CUSTOMER }).first();
  if (await opt.isVisible().catch(() => false)) await opt.click();
  else {
    await main.getByRole('button', { name: 'Lookup' }).first().click();
    await page.waitForTimeout(2500);
    const dlg = page.getByRole('dialog').last();
    await page.screenshot({ path: path.join(DIR, `shots/arinv-${TAG}-lookup.png`) });
    await dlg.getByRole('row').filter({ hasText: CUSTOMER }).first().click();
    const choose = dlg.getByRole('button', { name: /Select|Choose|OK|Confirm/i }).first();
    if (await choose.isVisible().catch(() => false)) await choose.click();
  }
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(DIR, `shots/arinv-${TAG}-1-customer.png`), fullPage: true });
  const search = page.waitForResponse((r) => r.url().includes('accounting/ar/charge-search'), { timeout: 30_000 });
  await main.getByRole('button', { name: 'Search Charges' }).click();
  await search;
  await page.waitForTimeout(2000);
  const rows = main.getByRole('row').filter({ hasText: JOB_CODE });
  const cnt = await rows.count();
  console.log('Số dòng của Job trong lưới:', cnt);
  for (const r of await rows.all()) await r.getByRole('checkbox').check();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(DIR, `shots/arinv-${TAG}-2-selected.png`), fullPage: true });
  fs.writeFileSync(path.join(DIR, `tools/arinv-${TAG}-screen.txt`), await main.innerText());
  if (DRY || cnt === 0) return;
  const created = page.waitForResponse((r) => r.url().includes('accounting/ar/invoice-create'), { timeout: 30_000 });
  await main.getByRole('button', { name: 'Save Draft' }).click();
  const conf = page.getByRole('alertdialog').or(page.getByRole('dialog')).last();
  if (await conf.isVisible({ timeout: 3000 }).catch(() => false)) {
    await page.screenshot({ path: path.join(DIR, `shots/arinv-${TAG}-3-confirm.png`), fullPage: true });
    const yes = conf.getByRole('button', { name: /Save Draft|Confirm|Yes|OK|Đồng ý/i }).last();
    if (await yes.isVisible().catch(() => false)) await yes.click();
  }
  const res = await created;
  console.log('invoice-create', res.status(), JSON.stringify(await res.json()).slice(0, 1500));
  await page.waitForTimeout(3000);
  await page.screenshot({ path: path.join(DIR, `shots/arinv-${TAG}-4-after-save.png`), fullPage: true });
});
