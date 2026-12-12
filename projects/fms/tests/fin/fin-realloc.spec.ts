import { test, expect } from '@fixtures';
import type { Page } from '@playwright/test';
import { ConsolPage } from '@pages/fms/ConsolPages';
import { Ui } from '@pages/fms/ui';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Allocate lặp lại (05/12/2026, câu hỏi của Trinh): phí Consol đã ALLOCATED có Allocate tiếp được không, lần 2 thay thế
 * hay cộng dồn dòng AP ở Job. Chỉ trên CSL_2612_0020 (AUTO_SMOKE). Không Save lại phí cũ; chỉ Save phí thử AUTO_FIN.
 * STEP=inspect : tick phí cũ đã Allocated → mở Allocate → chụp, KHÔNG Save.
 * STEP=add     : thêm phí thử SEAL 10 USD (Description AUTO_FIN…), in charge_id.
 * STEP=alloc   : CHARGE_ID=<id> SAVE=1 → Allocate By CBM (sửa tay Amount nếu AMOUNTS="SEA-2612-0044:6.32,SEA-2612-0045:3.68"), Save.
 */
const DIR = 'results/fin-audit-20261205';
const CSL = 'CSL_2612_0020';
const STEP = process.env.STEP ?? 'inspect';
const TAG = process.env.TAG ?? STEP;
const raw = path.join(DIR, 'raw-realloc');

function record(page: Page) {
  fs.mkdirSync(raw, { recursive: true });
  let n = 0;
  page.on('response', async (r) => {
    try {
      const u = new URL(r.url());
      if (r.request().method() !== 'POST' || !/consol\/charge|accounting\/ap/.test(u.pathname)) return;
      let req: unknown = r.request().postData(); try { req = JSON.parse(String(req)); } catch { /* */ }
      fs.writeFileSync(path.join(raw, `${TAG}-${String(++n).padStart(3, '0')}-${u.pathname.split('/').slice(-2).join('_')}.json`), JSON.stringify({ url: u.pathname, request: req, status: r.status(), response: await r.json().catch(() => undefined) }, null, 1));
    } catch { /* */ }
  });
}
const notesFile = path.join(DIR, 'tools/realloc-notes.json');
const notes: Record<string, unknown> = fs.existsSync(notesFile) ? JSON.parse(fs.readFileSync(notesFile, 'utf8')) : {};
const note = (k: string, v: unknown) => { notes[`${TAG}: ${k}`] = v; console.log(' ·', k, JSON.stringify(v)); fs.writeFileSync(notesFile, JSON.stringify(notes, null, 1)); };
const btns = (p: Page) => p.locator('main').first().getByRole('button').evaluateAll((els) => els.map((e) => `${(e.textContent || '').trim()}${(e as HTMLButtonElement).disabled ? ' [disabled]' : ''}`).filter((t) => t && !t.startsWith('[')));

test('FIN-REALLOC', async ({ as }) => {
  test.setTimeout(10 * 60_000);
  const page = await as('ops');
  record(page);
  const ui = new Ui(page);
  const c = new ConsolPage(page);
  const list = page.waitForResponse((r) => r.url().includes('/consol/charge/list'), { timeout: 30_000 });
  const panel = await c.openApEdit(CSL);
  const items = ((await (await list).json()).response_data?.items ?? []) as { charge_id: number; charge_code: string; status: string; total_amount: number; description?: string }[];
  note('consol/charge/list', items.map((i) => `${i.charge_id} ${i.charge_code} ${i.total_amount} ${i.status} ${i.description ?? ''}`));
  const rowOf = (id: number) => panel.getByRole('row').filter({ has: page.getByRole('cell', { name: String(id), exact: true }) }).first();
  await expect(rowOf(items[0].charge_id)).toBeVisible();

  if (STEP === 'inspect') {
    const old = items.filter((i) => i.status === 'ALLOCATED');
    for (const i of old) await rowOf(i.charge_id).getByRole('checkbox').check();
    note('Nút trong tab khi tick phí đã ALLOCATED', await panel.getByRole('button').evaluateAll((els) => els.map((e) => `${(e.textContent || '').trim()}${(e as HTMLButtonElement).disabled ? ' [disabled]' : ''}`).filter(Boolean)));
    await page.screenshot({ path: path.join(DIR, 'shots/realloc-1-tick-allocated.png'), fullPage: true });
    const allocate = panel.getByRole('button', { name: 'Allocate', exact: true });
    if (await allocate.isEnabled()) {
      await allocate.click();
      await expect(page.getByRole('heading', { name: 'Allocate Consol Charge', level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(3000);
      note('Màn Allocate mở lại: nút', await btns(page));
      fs.writeFileSync(path.join(DIR, 'tools/realloc-inspect-screen.txt'), await page.locator('main').first().innerText());
      await page.screenshot({ path: path.join(DIR, 'shots/realloc-2-allocate-reopen.png'), fullPage: true });
    }
    return; // không Save
  }

  if (STEP === 'cleanup') {
    // Gỡ phân bổ rồi xóa phí thử AUTO_FIN (CHARGE_ID). Chỉ thao tác trên phí có Description AUTO_FIN.
    const id = Number(process.env.CHARGE_ID);
    const it = items.find((i) => i.charge_id === id);
    expect(it?.description ?? '', 'Chỉ dọn phí thử AUTO_FIN').toContain('AUTO_FIN');
    for (const action of ['Unallocated', 'Delete']) {
      await rowOf(id).getByRole('checkbox').check();
      const b = panel.getByRole('button', { name: action, exact: true });
      note(`Nút ${action} bật?`, await b.isEnabled());
      if (!(await b.isEnabled())) continue;
      const resp = page.waitForResponse((r) => /consol\/charge\/(delete|remove|unalloc)/i.test(r.url()), { timeout: 20_000 }).catch(() => undefined);
      await b.click();
      const dlg = page.getByRole('alertdialog').or(page.getByRole('dialog')).last();
      if (await dlg.isVisible({ timeout: 3000 }).catch(() => false)) {
        note(`Hộp xác nhận ${action}`, await dlg.innerText());
        await dlg.getByRole('button', { name: /Confirm|Yes|OK|Delete|Unallocate|Xác nhận|Đồng ý/i }).last().click();
      }
      const r = await resp;
      note(`${action} → API`, r ? { url: new URL(r.url()).pathname, req: r.request().postData(), res: await r.json().catch(() => undefined) } : 'không thấy API');
      await page.waitForTimeout(2000);
      await page.reload();
      await page.getByRole('tab', { name: 'Commercial (AP)' }).click();
      await page.waitForTimeout(2000);
    }
    await page.screenshot({ path: path.join(DIR, 'shots/realloc-cleanup.png'), fullPage: true });
    return;
  }

  if (STEP === 'add') {
    await panel.getByRole('button', { name: 'Add Charge' }).click();
    const d = page.getByRole('dialog', { name: 'Create Charge' });
    await expect(d).toBeVisible();
    const field = (label: string) => ui.field(label, d);
    if ((await field('Incurred Date *').getByRole('button', { name: 'Clear date' }).count()) === 0) await ui.pickDate(field('Incurred Date *').getByRole('button').first(), new Date());
    await ui.choose(d.getByRole('combobox', { name: 'Vendor *' }), /OCEAN NETWORK EXPRESS \(VIETNAM\)/, 'OCEAN NETWORK');
    await ui.choose(field('Charge Code *').getByRole('combobox'), 'Seal fee', 'Seal fee');
    const setNum = async (label: string, v: number) => { const b = field(label).getByRole('textbox'); await b.click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.keyboard.type(String(v), { delay: 40 }); await page.keyboard.press('Tab'); };
    await setNum('Quantity *', 1);
    await setNum('Unit Price *', 10);
    const currency = field('Currency *').getByRole('combobox');
    const cv = async () => `${(await currency.textContent()) ?? ''} ${await currency.inputValue().catch(() => '')}`;
    if (!(await cv()).includes('USD')) await ui.choose(currency, /^USD/);
    const rate = field('Exchange Rate *').getByRole('textbox');
    await expect(rate).not.toHaveValue('');
    await setNum('Exchange Rate *', Number((await rate.inputValue()).replace(/[^\d.]/g, '')));
    const desc = d.getByRole('textbox', { name: /Description/i }).or(field('Description').getByRole('textbox')).first();
    if (await desc.isVisible().catch(() => false)) await desc.fill('AUTO_FIN phí thử Allocate lặp lại');
    await expect(field('Amount').getByRole('textbox')).toHaveValue(/^10([.,]0+)?$/);
    const resp = ui.waitAction('consol/charge/create');
    await d.getByRole('button', { name: 'Save' }).click();
    const r = await Ui.ok<{ charge_id: number; charge_code: string; description?: string }>(await resp, 'Thêm phí thử');
    note('Phí thử tạo', r);
    return;
  }

  if (STEP === 'alloc') {
    const id = Number(process.env.CHARGE_ID);
    await rowOf(id).getByRole('checkbox').check();
    await panel.getByRole('button', { name: 'Allocate', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Allocate Consol Charge', level: 1 })).toBeVisible();
    const methodBox = ui.field('Allocation Method');
    await expect(async () => {
      await methodBox.getByRole('combobox').click();
      await page.keyboard.press('Control+A');
      await page.keyboard.press('Backspace');
      if (!(await page.getByRole('option', { name: 'By CBM', exact: true }).isVisible())) await methodBox.getByRole('button').first().click();
      await page.getByRole('option', { name: 'By CBM', exact: true }).click({ timeout: 5_000 });
      await expect(methodBox.getByRole('combobox')).toHaveValue('By CBM', { timeout: 3_000 });
    }).toPass({ timeout: 40_000 });
    const preview = page.waitForResponse((r) => r.url().includes('/consol/charge/preview-allocation'), { timeout: 30_000 });
    await ui.main.getByRole('button', { name: 'Recalculate' }).click();
    note('preview', (await (await preview).json()).response_data);
    await page.waitForTimeout(2000);
    const main = page.locator('main').first();
    // Sửa tay Amount theo từng Job (ô số trong dòng của Job)
    for (const pair of (process.env.AMOUNTS ?? '').split(',').filter(Boolean)) {
      const [job, amt] = pair.split(':');
      const row = main.getByRole('row').filter({ hasText: job }).first();
      const boxes = row.getByRole('textbox');
      note(`ô nhập trong dòng ${job}`, await boxes.evaluateAll((els) => els.map((e) => `${e.getAttribute('name') ?? e.getAttribute('aria-label') ?? ''}=${(e as HTMLInputElement).value}`)));
      const box = row.locator('input[name*="amount" i], input[aria-label*="amount" i]').first().or(boxes.last()).first();
      await box.click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.keyboard.type(amt, { delay: 40 }); await page.keyboard.press('Tab');
    }
    note('Nút Save trước khi lưu', await btns(page));
    note('Tổng', await main.getByText(/WAITING ALLOCATE AMOUNT/i).locator('..').innerText().catch(() => ''));
    fs.writeFileSync(path.join(DIR, `tools/realloc-${TAG}-screen.txt`), await main.innerText());
    await page.screenshot({ path: path.join(DIR, `shots/realloc-${TAG}-before-save.png`), fullPage: true });
    if (!process.env.SAVE) return;
    await main.getByRole('textbox', { name: 'Allocate Note...' }).fill(`AUTO_FIN ${TAG}`).catch(() => 0);
    const saved = page.waitForResponse((r) => r.url().includes('consol/charge/allocated-jobs'), { timeout: 30_000 });
    await main.getByRole('button', { name: 'Save', exact: true }).click();
    const s = await saved;
    note('allocated-jobs gửi', JSON.parse(s.request().postData() ?? '{}'));
    note('allocated-jobs trả', await s.json());
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(DIR, `shots/realloc-${TAG}-after-save.png`), fullPage: true });
  }
});
