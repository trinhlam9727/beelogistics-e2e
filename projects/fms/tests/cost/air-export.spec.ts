import { test, expect } from '@fixtures';
import { Ui } from '@pages/fms/ui';
import { ManualReviewingPage, InquirySearchPage } from '@pages/fms/InquiryPages';
import { smokeTag } from '@data/smoke-e2e';
import fs from 'node:fs';

/**
 * Kiểm chi phí Air export theo sample C00001266 (VNHAN → USCMH, 105 CTN, 1.576,5 KG, 8,738 CBM).
 * Inquiry Air (sale01) → Accept (operator01) → Quotation → Costing (test1): xem Qty tự tính khi chọn Unit theo KG/chargeable.
 * Chạy: SMOKE_PREFIX=AUTO_COST RECORD_API_DIR=results/cost-audit-20261204/raw-air npx playwright test tests/cost/air-export.spec.ts --project=chromium --no-deps
 * AIR_RESUME_QUOTATION=Q-xxxx-xxxx: bỏ qua tạo Inquiry/Quotation.
 */
// USCMH trên TEST chỉ là SEA_PORT (không có sân bay Columbus trong master location) nên dùng sân bay có sẵn
const AIR_DEST = process.env.AIR_DEST ?? 'USJFK';
const OUT = 'results/cost-audit-20261204/air-notes.json';
test('COST-AIR-01 Air export C00001266: chargeable weight và cước', async ({ as }) => {
  test.setTimeout(25 * 60_000);
  const tag = smokeTag('FCL').replace('_FCL_', '_AIR_');
  const notes: Record<string, unknown> = { tag };
  const note = (k: string, v: unknown) => { notes[k] = v; console.log(`  · ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`); fs.writeFileSync(OUT, JSON.stringify(notes, null, 1)); };

  let quotation = process.env.AIR_RESUME_QUOTATION ?? '';
  if (!quotation) {
    const sales = await as('sales');
    const ui = new Ui(sales);
    let inq = '';
    await test.step('1. Inquiry Air VNHAN → USCMH', async () => {
      await sales.goto('/sale-management/inquiry/create');
      await expect(sales.getByRole('heading', { name: 'Create an Inquiry', level: 1 })).toBeVisible();
      const main = ui.main;
      await ui.choose(ui.field('Customer type *').getByRole('combobox'), 'Partner');
      await ui.lookup(ui.field('Customer Code *').getByRole('button'), 'DANASGN', { box: 'Partner Code', value: 'DANASGN' });
      await ui.lookup(ui.field('Contact Person *').getByRole('button'), '');
      await ui.choose(ui.field('Type of inquiry *').getByRole('combobox'), 'Shipment');
      await ui.lookup(ui.field('Sales Owner *').getByRole('button'), 'sale01');
      await main.getByRole('textbox', { name: 'Special requirement (Remark)' }).fill(`${tag} - kiểm chi phí Air theo sample C00001266`);
      const cargo = main.getByRole('table').filter({ hasText: 'Commodity type' }).getByRole('row').nth(1).getByRole('cell');
      await ui.choose(cargo.nth(1).getByRole('combobox'), 'Hàng thường (General)');
      await cargo.nth(2).getByRole('textbox').fill(`${tag}_GARMENTS`);
      await cargo.nth(4).getByRole('textbox').fill('105');
      await cargo.nth(7).getByRole('textbox').fill('1576.5');
      await cargo.nth(10).getByRole('textbox').fill('8.738');
      await main.getByRole('checkbox', { name: /^Air/ }).check();
      const route = main.getByRole('table').filter({ hasText: 'Shipping Type' }).getByRole('row').nth(1).getByRole('cell');
      await ui.typeAndPick(route.nth(3).getByRole('combobox'), 'VNHAN');
      await ui.typeAndPick(route.nth(4).getByRole('combobox'), AIR_DEST);
      const resp = ui.waitAction('inquiry/create');
      await main.getByRole('button', { name: 'Create', exact: true }).click();
      const d = await Ui.ok<{ inquiry_code: string; inquiry_status: string }>(await resp, 'Tạo Inquiry Air');
      inq = d.inquiry_code;
      note('Inquiry', inq);
    });
    await test.step('2. Accept', async () => {
      const p = new ManualReviewingPage(await as('ops'));
      await p.open(inq);
      note('Review', await p.accept(`${tag} - Accept`));
    });
    await test.step('3. Create Quotation', async () => {
      const p = new InquirySearchPage(sales);
      await p.open();
      const row = await p.find(inq, /^Air/);
      await row.getByRole('checkbox').check();
      const resp = ui.waitAction('quotation/create-by-inq');
      await ui.main.getByRole('button', { name: 'Create Quotation' }).click();
      const d = await Ui.ok<{ quotation_code: string }>(await resp, 'Create Quotation');
      quotation = d.quotation_code;
      note('Quotation', quotation);
    });
  }

  const pricer = await as('test1');
  const ui = new Ui(pricer);
  await test.step('4. Costing: dòng cước Air, xem Unit và Qty tự tính', async () => {
    await pricer.goto('/quotation/edit/' + quotation);
    await expect(pricer.getByRole('heading', { name: new RegExp(quotation), level: 1 })).toBeVisible();
    await ui.main.getByRole('tab', { name: 'Costing' }).click();
    const panel = ui.main.getByRole('tabpanel', { name: 'Costing' });
    const grid = panel.getByRole('table').first();
    const c = (n: number) => grid.getByRole('row').nth(1).getByRole('cell').nth(n);
    await expect(c(3).getByRole('combobox')).toBeVisible();
    await pricer.waitForLoadState('networkidle');
    note('Header Costing', await grid.getByRole('row').first().innerText());
    note('Dòng 1 trước khi nhập', await grid.getByRole('row').nth(1).innerText());
    // Charge code cước Air: liệt kê gợi ý
    await c(3).getByRole('combobox').click();
    await pricer.keyboard.type('AIR', { delay: 60 });
    await pricer.getByRole('option').first().waitFor({ timeout: 20_000 }).catch(() => undefined);
    note('Gợi ý charge AIR', await pricer.getByRole('option').allTextContents());
    await pricer.keyboard.press('Control+A');
    await pricer.keyboard.type('FREIGHT', { delay: 60 });
    await pricer.waitForTimeout(3000);
    note('Gợi ý charge FREIGHT', await pricer.getByRole('option').allTextContents());
    const pick = pricer.getByRole('option', { name: /AIR_?FREIGHT|Air ?freight/i }).first();
    if (await pick.count()) await pick.click(); else { await pricer.keyboard.press('ArrowDown'); await pricer.keyboard.press('Enter'); }
    note('Charge chọn', await c(3).getByRole('combobox').inputValue());
    await ui.retypeAndPick(c(7).getByRole('combobox'), 'VNHAN');
    await ui.retypeAndPick(c(8).getByRole('combobox'), AIR_DEST);
    await ui.choose(c(9).getByRole('combobox'), 'Per Unit');
    await c(11).getByRole('combobox').click();
    await pricer.getByRole('option').first().waitFor({ timeout: 20_000 });
    const units = await pricer.getByRole('option').allTextContents();
    note('Danh sách Unit', units);
    await pricer.keyboard.press('Escape');
    const auto: Record<string, string> = {};
    for (const u of units.filter((x) => /KG|Kilo|Chargeable|W\/M|CW|Weight/i.test(x))) {
      await ui.choose(c(11).getByRole('combobox'), u);
      await pricer.waitForTimeout(800);
      auto[u] = await c(10).getByRole('textbox').inputValue();
    }
    note('Qty tự tính theo Unit', auto);
  });
});
