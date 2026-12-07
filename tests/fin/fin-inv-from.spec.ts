import { test } from '@fixtures';
import type { Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Câu 2 (05/12/2026): tạo AR/AP invoice từ màn Job hoặc Shipment (cách Trinh chỉ). Chỉ dữ liệu AUTO_.
 * Biến: URL (vd freight/freight-job/190 hoặc shipment-management/shipments/edit/SHP_2612_0039), SIDE=ar|ap,
 * TAB (tên tab chính), SUB (tên tab con), PICK="mã phí,..." (chọn dòng chứa mã phí; rỗng = mọi dòng),
 * CUR=VND (chỉ chọn dòng có tiền tệ này), SAVE=1 thì bấm Save Draft / Save draft (KHÔNG bấm Issue, Post, Send).
 * Mọi request/response accounting ghi vào raw-inv/<TAG>-*.json; ảnh shots/inv-<TAG>-*.png.
 */
const DIR = 'results/fin-audit-20261205';
const TAG = process.env.TAG ?? 'x';
const SIDE = process.env.SIDE ?? 'ar';
const out: Record<string, unknown> = {};
const save = () => fs.writeFileSync(path.join(DIR, `tools/inv-${TAG}.json`), JSON.stringify(out, null, 1));
const btns = (scope: ReturnType<Page['locator']>) => scope.getByRole('button').evaluateAll((els) => els.map((e) => `${(e.textContent || '').trim()}${(e as HTMLButtonElement).disabled ? ' [disabled]' : ''}`).filter((t) => t && t.length < 60));

test('FIN-INV-FROM', async ({ as }) => {
  test.setTimeout(8 * 60_000);
  const page = await as('ops');
  const raw = path.join(DIR, 'raw-inv'); fs.mkdirSync(raw, { recursive: true });
  let n = 0; const calls: string[] = [];
  page.on('response', async (r) => {
    try {
      const u = new URL(r.url());
      if (r.request().method() !== 'POST' || !/accounting/.test(u.pathname)) return;
      let req: unknown = r.request().postData(); try { req = JSON.parse(String(req)); } catch { /* */ }
      const body = await r.json().catch(() => undefined);
      calls.push(u.pathname);
      fs.writeFileSync(path.join(raw, `${TAG}-${String(++n).padStart(3, '0')}-${u.pathname.split('/').slice(-2).join('_')}.json`), JSON.stringify({ url: u.pathname, request: req, status: r.status(), response: body }, null, 1));
    } catch { /* */ }
  });
  await page.goto('/' + process.env.URL);
  await page.waitForLoadState('networkidle');
  const edit = page.getByRole('button', { name: 'Edit', exact: true }).first();
  if (!process.env.NOEDIT && await edit.isVisible().catch(() => false)) { await edit.click(); await page.waitForTimeout(2000); }
  await page.getByRole('tab', { name: new RegExp('^' + process.env.TAB) }).first().click();
  await page.waitForTimeout(1500);
  if (process.env.SUB) await page.getByRole('tab', { name: new RegExp('^' + process.env.SUB) }).first().click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);
  const panel = page.getByRole('tabpanel', { name: new RegExp('^' + (process.env.SUB ?? process.env.TAB)) }).first();
  // Tăng số dòng mỗi trang nếu có
  const picks = (process.env.PICK ?? '').split(',').filter(Boolean);
  const rows = panel.getByRole('row').filter({ has: page.getByRole('checkbox') });
  const all = await rows.all();
  const chosen: string[] = [];
  for (const r of all.slice(1)) {
    const t = (await r.innerText()).replace(/\s+/g, ' ');
    if (process.env.JOB && !t.includes(process.env.JOB)) continue;
    if (picks.length && !picks.some((p) => new RegExp(`\\b${p}\\b`).test(t))) continue;
    if (process.env.CUR && !t.includes(` ${process.env.CUR} `)) continue;
    await r.getByRole('checkbox').check().catch(() => 0);
    chosen.push(t.slice(0, 200));
  }
  out.rowsChosen = chosen;
  out.buttons = await btns(panel);
  await page.screenshot({ path: path.join(DIR, `shots/inv-${TAG}-1-selected.png`), fullPage: true });
  if (process.env.PRE) {
    const pre = panel.getByRole('button', { name: new RegExp('^' + process.env.PRE, 'i') }).first();
    const c0 = calls.length;
    await pre.click();
    const dlg0 = page.getByRole('alertdialog').or(page.getByRole('dialog')).last();
    if (await dlg0.isVisible({ timeout: 3000 }).catch(() => false)) {
      out.preDialog = await dlg0.innerText();
      await dlg0.getByRole('button', { name: /Confirm|Yes|OK|Mark|Xác nhận/i }).last().click();
    }
    await page.waitForTimeout(5000);
    out.preCalls = calls.slice(c0);
    out.preToasts = await page.locator('[data-sonner-toast]').allInnerTexts().catch(() => []);
    // chọn lại các dòng
    for (const r of (await rows.all()).slice(1)) {
      const t = (await r.innerText()).replace(/\s+/g, ' ');
      if (process.env.JOB && !t.includes(process.env.JOB)) continue;
      if (picks.length && !picks.some((p) => new RegExp(`\b${p}\b`).test(t))) continue;
      if (process.env.CUR && !t.includes(` ${process.env.CUR} `)) continue;
      await r.getByRole('checkbox').check().catch(() => 0);
    }
    out.buttonsAfterPre = await btns(panel);
  }
  const create = panel.getByRole('button', { name: SIDE === 'ap' ? /^Create AP invoice/i : /^Create AR invoice/i }).first();
  out.createEnabled = await create.isEnabled().catch(() => 'không thấy nút');
  if (out.createEnabled !== true) { save(); return; }
  const before = calls.length;
  const url0 = page.url();
  await create.click();
  await page.waitForTimeout(6000);
  out.urlAfter = page.url();
  out.navigated = page.url() !== url0;
  out.callsAfterClick = calls.slice(before);
  out.toasts = await page.locator('[data-sonner-toast]').allInnerTexts().catch(() => []);
  const dlg = page.getByRole('dialog').last();
  const scope = (await dlg.isVisible().catch(() => false)) ? dlg : page.locator('main').first();
  out.scope = (await dlg.isVisible().catch(() => false)) ? 'dialog' : 'page';
  out.text = (await scope.innerText().catch(() => '')).slice(0, 6000);
  out.buttonsAfter = await btns(scope);
  await page.screenshot({ path: path.join(DIR, `shots/inv-${TAG}-2-after-create-click.png`), fullPage: true });
  save();
  if (!process.env.SAVE) return;
  // AP: cần Vendor invoice no. (AUTO_FIN…) nếu ô có
  const vinv = scope.locator('input[name="invoice_no"]').first();
  if (await vinv.isVisible().catch(() => false) && !(await vinv.inputValue())) await vinv.fill(`AUTO_FIN-${TAG}-${Date.now() % 100000}`);
  const notes = scope.locator('textarea[name="notes"], input[name="notes"]').first();
  if (await notes.isVisible().catch(() => false)) await notes.fill(`AUTO_FIN ${TAG}`);
  out.inputsBeforeSave = await scope.locator('input, textarea').evaluateAll((els) => els.map((e) => `${e.getAttribute('name') || e.getAttribute('placeholder') || ''}=${(e as HTMLInputElement).value}${(e as HTMLInputElement).readOnly || (e as HTMLInputElement).disabled ? ' [ro]' : ''}`).filter((s) => !s.startsWith('=')));
  const b = scope.getByRole('button', { name: /^Save draft$/i }).first();
  const c0 = calls.length;
  await b.click();
  await page.waitForTimeout(6000);
  out.callsAfterSave = calls.slice(c0);
  out.toastsAfterSave = await page.locator('[data-sonner-toast]').allInnerTexts().catch(() => []);
  out.urlAfterSave = page.url();
  await page.screenshot({ path: path.join(DIR, `shots/inv-${TAG}-3-after-save.png`), fullPage: true });
  save();
});
