import { test } from '@fixtures';
import type { Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Kiểm tài chính 05/12/2026 qua giao diện: mở màn, bấm tab theo tên, chụp ảnh, ghi chữ hiển thị và API tài chính đi kèm.
 * Kịch bản đọc từ UI_STEPS (JSON: [{role?, goto?, tabs?: string[], shot?, text?: boolean, menu?: boolean}]).
 * Chỉ ĐỌC (không bấm nút ghi dữ liệu).
 */
const DIR = 'results/fin-audit-20261205';
type Step = { role?: 'ops' | 'test1'; goto?: string; tabs?: string[]; shot?: string; text?: boolean; menu?: boolean; name: string };

async function tabsOf(page: Page) {
  return page.getByRole('tab').allInnerTexts();
}

test('FIN-UI đọc màn tài chính', async ({ as }) => {
  test.setTimeout(20 * 60_000);
  const steps: Step[] = JSON.parse(fs.readFileSync(process.env.UI_STEPS!, 'utf8'));
  const out: Record<string, unknown> = {};
  for (const s of steps) {
    const page = await as(s.role ?? 'ops');
    const api: { url: string; req: unknown; res: unknown }[] = [];
    const on = async (r: import('@playwright/test').Response) => {
      try {
        const u = new URL(r.url());
        if (r.request().method() !== 'POST' || !/sloop-admin\/search-process\/(accounting|shipment|consol\/charge)/.test(u.pathname)) return;
        let req: unknown = r.request().postData(); try { req = JSON.parse(String(req)); } catch { /* */ }
        api.push({ url: u.pathname, req, res: await r.json().catch(() => undefined) });
      } catch { /* */ }
    };
    page.on('response', on);
    const rec: Record<string, unknown> = {};
    try {
      if (s.goto) { await page.goto(s.goto); await page.waitForLoadState('networkidle').catch(() => 0); }
      rec.url = page.url();
      rec.tabsBefore = await tabsOf(page);
      for (const t of s.tabs ?? []) {
        const tab = page.getByRole('tab', { name: new RegExp('^' + t) }).first();
        await tab.click({ timeout: 15_000 });
        await page.waitForLoadState('networkidle').catch(() => 0);
      }
      await page.waitForTimeout(6000);
      rec.tabsAfter = await tabsOf(page);
      if (s.menu) rec.menu = await page.evaluate(() => Array.from(document.querySelectorAll('a[href]')).map((a) => (a.textContent || '').trim() + ' => ' + a.getAttribute('href')).join(' ;; '));
      if (s.text) rec.text = (await page.locator('main').first().innerText().catch(() => page.locator('body').innerText())).slice(0, 15000);
      if (s.shot) await page.screenshot({ path: path.join(DIR, s.shot), fullPage: true });
    } catch (e) {
      rec.error = String((e as Error).message).slice(0, 500);
      if (s.shot) await page.screenshot({ path: path.join(DIR, s.shot), fullPage: true }).catch(() => 0);
    }
    page.off('response', on);
    rec.api = api;
    out[s.name] = rec;
    fs.writeFileSync(process.env.OUT ?? path.join(DIR, 'tools', 'ui-last.json'), JSON.stringify(out, null, 1));
  }
});
