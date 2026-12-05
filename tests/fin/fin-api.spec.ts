import { test } from '@fixtures';
import type { Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Kiểm tài chính (AR/AP/Invoice/SOA/Receipt) 05/12/2026: chạy một danh sách lời gọi API nghiệp vụ bằng phiên đã đăng nhập.
 * Danh sách đọc từ CALLS (file JSON: [{role, path, body, save?}]), kết quả ghi OUT (JSON). Bằng chứng (save) ghi vào
 * results/fin-audit-20261205/evidence/<save>.json. Không ghi header/token.
 * Chạy: CALLS=... OUT=... npx playwright test tests/fin/fin-api.spec.ts --project=chromium --no-deps --reporter=list
 */
const DIR = 'results/fin-audit-20261205';
type Call = { role?: 'ops' | 'test1' | 'sales'; path: string; body?: unknown; save?: string; shot?: string; goto?: string };

async function apiOf(page: Page) {
  let origin = '';
  let headers: Record<string, string> = {};
  const seen = new Promise<void>((resolve) => {
    page.on('request', (r) => {
      if (!origin && r.method() === 'POST' && r.url().includes('/sloop-admin/')) {
        origin = new URL(r.url()).origin;
        const h = { ...r.headers() };
        for (const k of Object.keys(h)) if (/^(authorization|cookie|content-length|:)/i.test(k)) delete h[k];
        headers = h;
        resolve();
      }
    });
  });
  await page.goto('/dashboard');
  await Promise.race([seen, page.waitForTimeout(20_000)]);
  return async (p: string, body: unknown) =>
    page.evaluate(async ({ url, body, headers }) => {
      const h = { ...headers, 'content-type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('accessToken') };
      const r = await fetch(url, { method: 'POST', headers: h, body: JSON.stringify(body ?? {}) });
      const t = await r.text();
      let j: unknown; try { j = JSON.parse(t); } catch { j = t; }
      return { status: r.status, body: j };
    }, { url: (origin || new URL(page.url()).origin) + p, body, headers });
}

test('FIN-API chạy danh sách lời gọi', async ({ as }) => {
  test.setTimeout(20 * 60_000);
  const calls: Call[] = JSON.parse(fs.readFileSync(process.env.CALLS!, 'utf8'));
  const out: unknown[] = [];
  const apis: Record<string, Awaited<ReturnType<typeof apiOf>>> = {};
  fs.mkdirSync(path.join(DIR, 'evidence'), { recursive: true });
  for (const c of calls) {
    const role = c.role ?? 'ops';
    const page = await as(role);
    if (c.goto || c.shot) {
      if (c.goto) { await page.goto(c.goto); await page.waitForLoadState('networkidle').catch(() => 0); }
      if (c.shot) await page.screenshot({ path: path.join(DIR, c.shot), fullPage: true });
      out.push({ goto: c.goto, shot: c.shot, url: page.url() });
      continue;
    }
    apis[role] ??= await apiOf(page);
    const r = await apis[role](c.path, c.body);
    const rec = { t: new Date().toISOString(), role, url: c.path, request: c.body, status: r.status, response: r.body };
    if (c.save) fs.writeFileSync(path.join(DIR, 'evidence', `${c.save}.json`), JSON.stringify(rec, null, 1));
    out.push(rec);
  }
  fs.writeFileSync(process.env.OUT ?? path.join(DIR, 'tools', 'last.json'), JSON.stringify(out, null, 1));
});
