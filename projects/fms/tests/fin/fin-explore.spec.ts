import { test } from '@fixtures';
import type { Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Khảo sát màn tài chính 05/12/2026 (chỉ mở dialog, KHÔNG bấm lưu): menu, nút trên AR/AP Commercial của Job AUTO_.
 * EXPLORE=menu|ar|ap ; JOB=<job_id>
 */
const DIR = 'results/fin-audit-20261205';
const out: Record<string, unknown> = {};
const save = () => fs.writeFileSync(path.join(DIR, 'tools', `explore-${process.env.SHOT ?? process.env.EXPLORE}.json`), JSON.stringify(out, null, 1));
const buttons = async (p: Page, scope = p.locator('body')) =>
  (await scope.getByRole('button').evaluateAll((els) => els.map((e) => `${(e.textContent || e.getAttribute('aria-label') || '').trim()}${(e as HTMLButtonElement).disabled ? ' [disabled]' : ''}`))).filter(Boolean);

test('FIN-EXPLORE', async ({ as }) => {
  test.setTimeout(10 * 60_000);
  const page = await as('ops');
  const mode = process.env.EXPLORE;
  if (mode === 'menu') {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    // Mở mọi nhóm menu đang đóng ở sidebar
    const sb = page.locator('[data-sidebar="sidebar"], [data-slot="sidebar"], aside').first();
    for (const b of await sb.getByRole('button').all()) {
      if ((await b.getAttribute('aria-expanded')) === 'false') await b.click().catch(() => 0);
    }
    for (const g of ['Billing & Accounting', 'Accounts', 'Invoicing']) await sb.getByText(g, { exact: true }).first().click().catch(() => 0);
    await page.waitForTimeout(800);
    out.sidebar = await sb.innerText().catch(() => '');
    out.links = await page.evaluate(() => Array.from(document.querySelectorAll('a[href]')).map((a) => `${(a.textContent || '').trim()} => ${a.getAttribute('href')}`));
    await page.screenshot({ path: path.join(DIR, 'shots/menu.png'), fullPage: true });
    save();
    return;
  }
  if (mode === 'page') {
    const reqs: string[] = [];
    page.on('request', (r) => { if (r.url().includes('/sloop-admin/')) reqs.push(new URL(r.url()).pathname + ' ' + (r.postData() ?? '').slice(0, 300)); });
    await page.goto('/' + process.env.URL!);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    out.url = page.url();
    out.text = await page.locator('main').first().innerText().catch(() => '');
    out.buttons = await buttons(page, page.locator('main').first());
    out.inputs = await page.locator('main input, main textarea, main [role=combobox]').evaluateAll((els) => els.map((e) => `${e.getAttribute('name') || e.getAttribute('placeholder') || e.getAttribute('aria-label') || e.id}=${(e as HTMLInputElement).value ?? ''}${(e as HTMLInputElement).readOnly || (e as HTMLInputElement).disabled ? ' [ro]' : ''}`));
    out.reqs = reqs;
    await page.screenshot({ path: path.join(DIR, `shots/${process.env.SHOT}.png`), fullPage: true });
    save();
    return;
  }
  const job = process.env.JOB ?? '189';
  const tab = mode === 'ap' ? 'AP Commercial' : 'AR Commercial';
  await page.goto('/freight/freight-job/' + job);
  await page.getByRole('button', { name: 'Edit', exact: true }).first().click();
  await page.getByRole('button', { name: 'Save', exact: true }).waitFor();
  await page.getByRole('tab', { name: tab }).click();
  const searchResp = page.waitForResponse((r) => r.url().includes(mode === 'ap' ? 'ap/charge-search' : 'ar/charge-search'), { timeout: 30_000 }).catch(() => 0);
  const sub = page.getByRole('tab', { name: mode === 'ap' ? /^Payable charges/ : new RegExp('^' + (process.env.ARTAB ?? 'All charges')) }).first();
  await sub.click().catch(() => 0);
  await searchResp;
  await page.waitForLoadState('networkidle');
  const panel = page.getByRole('tabpanel', { name: tab });
  await page.waitForTimeout(2000);
  out.tabs = await page.getByRole('tab').allInnerTexts();
  out.buttonsBefore = await buttons(page, panel);
  await page.screenshot({ path: path.join(DIR, `shots/job${job}-${mode}-tab.png`), fullPage: true });
  // Chọn các dòng (checkbox trong lưới) rồi xem nút nào bật
  const boxes = panel.getByRole('checkbox');
  out.checkboxCount = await boxes.count();
  for (const b of (await boxes.all()).slice(1)) await b.check().catch(() => 0);
  out.buttonsAfterSelect = await buttons(page, panel);
  await page.screenshot({ path: path.join(DIR, `shots/job${job}-${mode}-selected.png`), fullPage: true });
  const create = panel.getByRole('button', { name: mode === 'ap' ? /Create AP invoice/i : /Create (AR )?invoice/i }).first();
  if (await create.isVisible().catch(() => false) && await create.isEnabled().catch(() => false)) {
    const reqs: string[] = [];
    page.on('request', (r) => { if (r.url().includes('/sloop-admin/')) reqs.push(new URL(r.url()).pathname + ' ' + (r.postData() ?? '').slice(0, 400)); });
    await create.click();
    await page.waitForTimeout(5000);
    out.urlAfterCreate = page.url();
    out.reqsAfterCreate = reqs;
    out.toasts = await page.locator('[data-sonner-toast], [role=status], [role=alert]').allInnerTexts().catch(() => []);
    const dlg = page.getByRole('dialog').last();
    await dlg.waitFor({ timeout: 15_000 }).catch(() => 0);
    await page.waitForLoadState('networkidle');
    out.dialogText = await dlg.innerText().catch(() => '');
    out.dialogButtons = await buttons(page, dlg);
    out.dialogInputs = await dlg.locator('input, textarea, [role=combobox]').evaluateAll((els) => els.map((e) => `${e.getAttribute('name') || e.getAttribute('placeholder') || e.getAttribute('aria-label') || e.id}=${(e as HTMLInputElement).value ?? ''}${(e as HTMLInputElement).readOnly || (e as HTMLInputElement).disabled ? ' [ro]' : ''}`));
    await page.screenshot({ path: path.join(DIR, `shots/job${job}-${mode}-create-dialog.png`), fullPage: true });
    await page.keyboard.press('Escape');
  } else out.create = 'nút tạo invoice không thấy/không bật';
  save();
});
