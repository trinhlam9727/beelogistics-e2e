import { test, expect } from '@fixtures';
import { Ui } from '@pages/fms/ui';
import { ConsolPage, } from '@pages/fms/ConsolPages';
import { FreightJobPage } from '@pages/fms/ShipmentJobPages';
import { InquiryCreatePage, ManualReviewingPage, InquirySearchPage } from '@pages/fms/InquiryPages';
import { QuotationPage } from '@pages/fms/QuotationPage';
import { smokeTag } from '@data/smoke-e2e';
import fs from 'node:fs';

/**
 * Kiểm bổ sung chi phí LCL sau khi chạy smoke LCL (AUTO_COST): AR của Job, Method khi mở lại Allocate,
 * BUG-SMOKE-12 (sửa Unit Price chi phí Consol), W/M hàng nặng (3 CBM, 5.000 KG), thử Create Quotation cho Inquiry Air.
 * Biến: CSL, JOBS="a,b", AIR_INQ
 */
const OUT = 'results/cost-audit-20261204/followup-notes.json';
const notes: Record<string, unknown> = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const note = (k: string, v: unknown) => { notes[k] = v; console.log(`  · ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`); fs.writeFileSync(OUT, JSON.stringify(notes, null, 1)); };
const CSL = process.env.CSL ?? 'CSL_2612_0010';
const JOBS = (process.env.JOBS ?? 'SEA-2612-0038,SEA-2612-0039').split(',');

test('COST-LCL-02 AR Job, Method Allocate, sửa Unit Price Consol', async ({ as }) => {
  test.setTimeout(15 * 60_000);
  const ops = await as('ops');
  const ui = new Ui(ops);
  for (const code of process.env.ONLY_EDIT ? [] : JOBS) {
    await test.step(`AR Job ${code}`, async () => {
      const job = new FreightJobPage(ops);
      await job.open(code);
      const ar = await job.arRows(6);
      note(`AR ${code}`, ar.map((r) => `${r.charge} | ${r.quantity} ${r.unit} | ${r.currency} ${r.unitPrice} | VAT ${r.taxAmount} | ${r.total} | ${r.status}`));
    });
  }

  if (!process.env.ONLY_EDIT) await test.step('Mở lại Allocate: Method hiện gì', async () => {
    const c = new ConsolPage(ops);
    const list = ops.waitForResponse((r) => r.url().includes('/consol/charge/list'), { timeout: 30_000 });
    await c.openApEdit(CSL);
    await list;
    const panel = ops.getByRole('tabpanel', { name: 'Commercial (AP)' });
    const rows = panel.getByRole('row').filter({ has: ops.getByRole('checkbox') }).filter({ hasText: CSL });
    await expect(rows.first()).toBeVisible();
    note('Dòng chi phí Consol (lưới)', await rows.evaluateAll((els) => els.map((e) => Array.from(e.querySelectorAll('td')).map((td) => td.textContent?.trim()).join(' | '))));
    for (const r of await rows.all()) await r.getByRole('checkbox').check();
    const init = ops.waitForResponse((r) => r.url().includes('allocation-init'), { timeout: 30_000 }).catch(() => undefined);
    await panel.getByRole('button', { name: 'Allocate', exact: true }).click();
    await expect(ops.getByRole('heading', { name: 'Allocate Consol Charge', level: 1 })).toBeVisible();
    const i = await init;
    note('allocation-init khi mở lại', i ? JSON.parse(i.request().postData() ?? '{}').allocation_method : 'không gọi');
    await ops.waitForLoadState('networkidle');
    note('Ô Allocation Method khi mở lại', await ui.field('Allocation Method').getByRole('combobox').inputValue());
    await ops.screenshot({ path: 'results/cost-audit-20261204/lcl-allocate-reopen.png', fullPage: true });
  });

  await test.step('BUG-SMOKE-12: sửa Unit Price 10 → 11 → 10', async () => {
    const c = new ConsolPage(ops);
    const panel = () => ops.getByRole('tabpanel', { name: 'Commercial (AP)' });
    const reload = async () => {
      const l = ops.waitForResponse((r) => r.url().includes('/consol/charge/list'), { timeout: 30_000 });
      await c.openApEdit(CSL);
      return ((await (await l).json()).response_data?.items ?? []) as { charge_id: number; charge_code: string; unit_price: number; amount: number; total_amount: number; equivalent_amount: number; description?: string }[];
    };
    await reload();
    await panel().getByRole('row').filter({ hasText: 'Seal fee' }).first().getByRole('checkbox').check();
    const editBtn = panel().getByRole('button', { name: 'Edit', exact: true });
    note('Edit bật khi chọn dòng đã ALLOCATED?', await editBtn.isEnabled());
    // Dòng đã phân bổ không sửa được: thêm 1 dòng tạm (Seal fee 10 USD) để thử sửa, rồi xóa dòng tạm
    await reload();
    const existing = (await reload()) as { charge_id: number; status?: string }[];
    const before = new Set(existing.filter((x) => x.status !== 'WIP').map((x) => x.charge_id));
    if (!existing.some((x) => x.status === 'WIP')) await c.addApCharge({ vendorSearch: 'OCEAN NETWORK', vendorName: /OCEAN NETWORK EXPRESS \(VIETNAM\)/, chargeName: 'Seal fee', chargeCode: 'SEAL', qty: 1, unitPrice: 10, currency: 'USD' });
    const items = await reload();
    const tmp = items.find((x) => !before.has(x.charge_id));
    note('Dòng tạm', tmp && { charge_id: tmp.charge_id, unit_price: tmp.unit_price, amount: tmp.amount });
    if (!tmp) return;
    const tmpRow = () => panel().getByRole('row').filter({ has: ops.getByRole('cell', { name: String(tmp.charge_id), exact: true }) }).first();
    for (const v of [11, 10]) {
      await tmpRow().getByRole('checkbox').check();
      await panel().getByRole('button', { name: 'Edit', exact: true }).click();
      const d = ops.getByRole('dialog').last();
      await expect(d).toBeVisible({ timeout: 10_000 });
      const price = ui.field('Unit Price *', d).getByRole('textbox');
      const amount = ui.field('Amount', d).getByRole('textbox');
      await price.click();
      await ops.keyboard.press('Control+A');
      await ops.keyboard.press('Backspace');
      await ops.keyboard.type(String(v), { delay: 40 });
      await ops.keyboard.press('Tab');
      const shown = await amount.inputValue();
      const resp = ops.waitForResponse((r) => /consol\/charge\/(update|create|upsert|edit)/.test(r.url()), { timeout: 30_000 });
      await d.getByRole('button', { name: 'Save' }).click();
      const r = await resp;
      const req = JSON.parse(r.request().postData() ?? '{}');
      note(`Sửa Unit Price = ${v}`, { url: new URL(r.url()).pathname.split('/').slice(-2).join('/'), amount_on_form: shown, sent: { unit_price: req.unit_price, amount: req.amount, total_amount: req.total_amount, equivalent_amount: req.equivalent_amount }, resp_code: (await r.json()).code });
      await expect(d).toBeHidden();
      const saved = (await reload()).find((x) => x.charge_id === tmp.charge_id);
      note(`Dòng tạm đã lưu sau lần = ${v}`, saved && { unit_price: saved.unit_price, amount: saved.amount, total_amount: saved.total_amount, equivalent_amount: saved.equivalent_amount });
    }
    // Xóa dòng tạm để Consol giữ đúng 3.255 USD
    await tmpRow().getByRole('checkbox').check();
    const del = ops.waitForResponse((r) => /consol\/charge\/delete/.test(r.url()), { timeout: 30_000 }).catch(() => undefined);
    await panel().getByRole('button', { name: 'Delete', exact: true }).click();
    const confirm = ops.getByRole('alertdialog').last();
    await confirm.getByRole('button', { name: /Confirm|Delete|Yes|OK/ }).last().click();
    const dr = await del;
    note('Xóa dòng tạm', dr ? (await dr.json()).code : 'không thấy API delete');
    note('Chi phí Consol sau cùng', (await reload()).map((x) => `${x.charge_id} ${x.charge_code} ${x.amount}`));
  });
});

test('COST-LCL-03 W/M hàng nặng 3 CBM / 5.000 KG', async ({ as }) => {
  test.setTimeout(15 * 60_000);
  const tag = smokeTag('LCL') + '_WM';
  const sales = await as('sales');
  const create = new InquiryCreatePage(sales);
  await create.open();
  const inq = await create.create({ customerCode: 'DANASGN', salesOwner: 'sale01', remark: `${tag} - kiểm W/M hàng nặng`, commodityType: 'Hàng thường (General)', commodity: `${tag}_HEAVY`, quantity: 10, grossWeightKg: 5000, volumeCbm: 3, shippingType: '(LCL) Less than Container Load', origin: 'VNSGN', destination: 'GBSOU' });
  note('W/M Inquiry', inq.code);
  const rv = new ManualReviewingPage(await as('ops'));
  await rv.open(inq.code);
  await rv.accept(`${tag} - Accept`);
  const search = new InquirySearchPage(sales);
  await search.open();
  const q = await search.createQuotation(inq.code);
  note('W/M Quotation', q.code);
  const pricer = await as('test1');
  const quote = new QuotationPage(pricer);
  await quote.openEdit(q.code);
  await quote.tab('Costing').click();
  const grid = quote.panel('Costing').getByRole('table').first();
  const c = (n: number) => grid.getByRole('row').nth(1).getByRole('cell').nth(n);
  await expect(c(1).getByRole('combobox')).toHaveValue(/\S/);
  await pricer.waitForLoadState('networkidle');
  await quote.ui.typeAndPick(c(3).getByRole('combobox'), 'CFS');
  await quote.ui.choose(c(9).getByRole('combobox'), 'Per Unit');
  await quote.ui.choose(c(11).getByRole('combobox'), '(W/M) Weight or measurement');
  await pricer.waitForTimeout(1000);
  note('W/M Qty tự tính (3 CBM, 5.000 KG; kỳ vọng 5)', await c(10).getByRole('textbox').inputValue());
});

test('COST-AIR-02 thử Create Quotation cho Inquiry Air chưa Accept', async ({ as }) => {
  const inq = process.env.AIR_INQ ?? 'INQ-2612-0042';
  const sales = await as('sales');
  const s = new InquirySearchPage(sales);
  await s.open();
  const row = await s.find(inq, /^Air/);
  note('Air Inquiry trên lưới', await row.innerText());
  await row.getByRole('checkbox').check();
  const btn = s.ui.main.getByRole('button', { name: 'Create Quotation' });
  note('Nút Create Quotation bật?', await btn.isEnabled());
  if (await btn.isEnabled()) {
    const resp = sales.waitForResponse((r) => r.url().includes('quotation/create-by-inq'), { timeout: 30_000 }).catch(() => undefined);
    await btn.click();
    const r = await resp;
    note('create-by-inq Air', r ? await r.json() : 'không gọi API');
  }
});
