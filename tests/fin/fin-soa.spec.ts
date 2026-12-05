import { test } from '@fixtures';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Câu 3 (05/12/2026): Create SOA cho khách PARTNER, kỳ FROM..TO. Bấm "Load documents", ghi chứng từ tải được.
 * SAVE=1: chỉ giữ các dòng có Invoice/Job thuộc AUTO_ (KEEP="SEA-2612-0043,...") rồi bấm "Confirm create SOA" (tạo SOA Draft,
 * không Mark Sent / không gửi khách).
 */
const DIR = 'results/fin-audit-20261205';
const TAG = process.env.TAG ?? 'soa';
const out: Record<string, unknown> = {};
const save = () => fs.writeFileSync(path.join(DIR, `tools/soa-${TAG}.json`), JSON.stringify(out, null, 1));

test('FIN-SOA', async ({ as }) => {
  test.setTimeout(6 * 60_000);
  const page = await as('ops');
  const raw = path.join(DIR, 'raw-soa'); fs.mkdirSync(raw, { recursive: true });
  let n = 0;
  page.on('response', async (r) => {
    try {
      const u = new URL(r.url());
      if (r.request().method() !== 'POST' || !/accounting/.test(u.pathname)) return;
      let req: unknown = r.request().postData(); try { req = JSON.parse(String(req)); } catch { /* */ }
      fs.writeFileSync(path.join(raw, `${TAG}-${String(++n).padStart(3, '0')}-${u.pathname.split('/').slice(-2).join('_')}.json`), JSON.stringify({ url: u.pathname, request: req, status: r.status(), response: await r.json().catch(() => undefined) }, null, 1));
    } catch { /* */ }
  });
  await page.goto('/accounting/soa/create');
  await page.waitForLoadState('networkidle');
  const main = page.locator('main').first();
  const partner = main.locator('input[name="partner_code"]');
  await partner.click();
  await partner.fill(process.env.PARTNER ?? 'DANASGN');
  await page.waitForTimeout(2500);
  await page.getByRole('option').filter({ hasText: process.env.PARTNER ?? 'DANASGN' }).first().click();
  await page.waitForTimeout(1000);
  const load = page.waitForResponse((r) => r.url().includes('soa-document-search'), { timeout: 30_000 }).catch(() => undefined);
  await main.getByRole('button', { name: 'Load documents' }).click();
  const lr = await load;
  out.loadRequest = lr?.request().postData();
  out.loadResponse = lr ? await lr.json().catch(() => lr.status()) : 'không gọi API';
  await page.waitForTimeout(2500);
  out.toasts = await page.locator('[data-sonner-toast]').allInnerTexts().catch(() => []);
  out.text = (await main.innerText()).slice(0, 8000);
  await page.screenshot({ path: path.join(DIR, `shots/soa-${TAG}-loaded.png`), fullPage: true });
  save();
  if (!process.env.SAVE) return;
  const items = ((out.loadResponse as { response_data?: { items?: { doc_no: string }[] } })?.response_data?.items ?? []);
  const keep = (process.env.KEEP ?? '').split(',');
  if (!items.length || items.some((i) => !keep.includes(i.doc_no))) { out.stop = 'Có chứng từ ngoài KEEP, không lưu'; save(); return; }
  const created = page.waitForResponse((r) => r.url().includes('soa/soa-create'), { timeout: 30_000 }).catch(() => undefined);
  await main.getByRole('button', { name: 'Confirm create SOA' }).click();
  const dlg = page.getByRole('alertdialog').or(page.getByRole('dialog')).last();
  if (await dlg.isVisible({ timeout: 3000 }).catch(() => false)) {
    out.confirmDialog = await dlg.innerText();
    await page.screenshot({ path: path.join(DIR, `shots/soa-${TAG}-confirm.png`), fullPage: true });
    const yes = dlg.getByRole('button', { name: /Confirm|Create|Yes|OK|Xác nhận/i }).last();
    const label = (await yes.innerText().catch(() => '')).trim();
    if (/send|mark sent|email|gửi/i.test(label)) { out.stop = 'Nút xác nhận có gửi: ' + label; save(); return; }
    await yes.click();
  }
  const cr = await created;
  out.createRequest = cr?.request().postData();
  out.createResponse = cr ? await cr.json().catch(() => cr.status()) : 'không gọi soa-create';
  await page.waitForTimeout(3000);
  out.toastsAfter = await page.locator('[data-sonner-toast]').allInnerTexts().catch(() => []);
  out.urlAfter = page.url();
  await page.screenshot({ path: path.join(DIR, `shots/soa-${TAG}-after-create.png`), fullPage: true });
  save();
});
