import { expect, test, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Ui } from './ui';
import type { ChargeLine } from '@data/smoke-e2e';

/**
 * Màn Edit/View Quotation (/quotation/edit/:code, /quotation/view/:code).
 * Tab: General · Costing · Pricing Prepare · Quotation Builder. Thanh giai đoạn:
 * NEW(DRAFT) → PRICING(COSTING, PRICING_PREPARE) → QUOTATION(QUOTING, QUOTED) → NEGOTIATION(…, ACCEPTED) → CLOSED(WON, LOST).
 */
export class QuotationPage {
  readonly ui: Ui;
  constructor(readonly page: Page) { this.ui = new Ui(page); }

  async openEdit(code: string) {
    await this.page.goto('/quotation/edit/' + code);
    await expect(this.page.getByRole('heading', { name: new RegExp(code), level: 1 })).toBeVisible();
  }

  tab(name: 'General' | 'Costing' | 'Pricing Prepare' | 'Quotation Builder') {
    return this.ui.main.getByRole('tab', { name });
  }
  panel(name: string) {
    return this.ui.main.getByRole('tabpanel', { name });
  }
  button(name: string) {
    return this.ui.main.getByRole('button', { name, exact: true });
  }

  /**
   * Nhập các dòng Costing (dòng 1 có sẵn, dòng sau bấm Add) rồi Save, Validate Costing, Send to Pricing.
   * Cột lưới Buying Rate: 0 #, 1 Service, 2 Shipping Type, 3 Charge Code, 4 Source, 5 Rate Code, 6 Carrier,
   * 7 Origin, 8 Destination, 9 Calc Method, 10 Qty, 11 Unit, 12 Currency, 13 Exchange Rate, 14 Rate, 15 Tax, 16 Amount.
   *
   * Lỗi TEST 04/12 (BUG-SMOKE-02): Origin/Destination hiện sẵn theo tuyến nhưng nếu không chọn lại thì
   * cost/upsert gửi null và Validate báo V-03. Vì vậy bước này luôn chọn lại Origin/Destination.
   */
  async fillCosting(lines: ChargeLine[], origin: string, destination: string, shippingType?: string) {
    const { ui } = this;
    await this.tab('Costing').click();
    const panel = this.panel('Costing');
    const grid = panel.getByRole('table').first();
    await expect(grid.getByRole('row').nth(1).getByRole('cell').nth(3).getByRole('combobox')).toBeVisible();
    // Lưới tải xong mới nhập: dòng 1 có Service = Sea (nhập sớm thì dòng 1 bị tải lại và mất Charge Code)
    await expect(grid.getByRole('row').nth(1).getByRole('cell').nth(1).getByRole('combobox')).toHaveValue(/\S/);
    // TEST 08/12: trang không còn lúc nào im mạng 30s (networkidle treo), chỉ chờ tối đa 5s rồi đi tiếp; dòng 1 đã sẵn sàng ở bước trên
    await this.page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => undefined);
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (i > 0) await panel.getByRole('button', { name: 'Add', exact: true }).click();
      const c = (n: number) => grid.getByRole('row').nth(i + 1).getByRole('cell').nth(n);
      // Shipping Type dòng 1 có lúc để trống (thấy 04/12 chiều): chọn lại nếu trống
      if (shippingType && !(await c(2).getByRole('combobox').inputValue().catch(() => ''))) await ui.choose(c(2).getByRole('combobox'), shippingType);
      const query = l.code || l.sampleName;
      if (l.code) {
        await ui.typeAndPick(c(3).getByRole('combobox'), l.code);
      } else {
        const cb = c(3).getByRole('combobox');
        await cb.click();
        await this.page.keyboard.press('Control+A');
        await this.page.keyboard.type(query, { delay: 60 });
        const opt = this.page.getByRole('option', { name: new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first();
        const picked = await opt.click({ timeout: 8_000 }).then(() => true, () => false);
        if (!picked) {
          await this.page.keyboard.press('ArrowDown');
          await this.page.keyboard.press('Enter');
        }
        const resolved = await cb.inputValue().catch(() => '');
        console.log(`  · Charge tìm theo "${query}" → chọn được "${resolved}"`);
      }
      await ui.retypeAndPick(c(7).getByRole('combobox'), origin);
      await ui.retypeAndPick(c(8).getByRole('combobox'), destination);
      await ui.choose(c(9).getByRole('combobox'), l.calcMethod);
      // Flat rate: Qty cố định 1 và Unit bị khóa (thấy trên TEST 02/12 và 04/12)
      if (l.calcMethod !== 'Flat rate') {
        // Chọn Unit trước: chọn W/M thì hệ thống tự tính Qty từ cargo (đang nhân 1.000, BUG-SMOKE-11).
        // Ghi nhận số tự tính bằng expect.soft rồi gõ lại đúng số theo sample.
        if (l.unit) {
          const unitMatcher = l.unit === 'KG' ? /\bKG\b|Kilogram/i : l.unit;
          await ui.choose(c(11).getByRole('combobox'), unitMatcher);
        }
        if (/W\/M/.test(l.unit)) {
          const auto = Number((await c(10).getByRole('textbox').inputValue()).replace(/,/g, ''));
          console.log(`  · W/M Qty tự tính ${l.code || l.sampleName}: ${auto} (kỳ vọng ${l.qty})`);
          expect.soft(auto, `BUG-SMOKE-11: Qty W/M tự tính cho ${l.code || l.sampleName} phải bằng ${l.qty}`).toBe(l.qty);
        }
        const qty = c(10).getByRole('textbox');
        await qty.click();
        await this.page.keyboard.press('Control+A');
        await this.page.keyboard.press('Backspace');
        await this.page.keyboard.type(String(l.qty));
        await expect(qty).toHaveValue(String(l.qty));
      }
      if (l.currency !== 'VND') await ui.choose(c(12).getByRole('combobox'), l.currency);
      await c(14).getByRole('textbox').fill(String(l.cost));
      // Tax mặc định 0%: chỉ chọn khi khác 0 (danh sách 0% đôi khi không hiển thị được để bấm)
      if (l.tax) await ui.choose(c(15).getByRole('combobox'), `${l.tax}%`);
    }
    const saved = ui.waitAction('quotation/cost/upsert');
    await this.button('Save').click();
    const s = await Ui.ok<{
      quotation_status: string;
      total_count: number;
      items: { charge_code?: string; charge_name?: string; quantity: number; unit: string }[];
    }>(await saved, 'Lưu Costing (quotation/cost/upsert)');
    expect(s.total_count, 'Số dòng Costing đã lưu').toBe(lines.length);

    const unnamed = lines
      .map((l, idx) => ({
        query: l.sampleName,
        presetCode: l.code,
        resolvedCode: s.items?.[idx]?.charge_code ?? '',
        resolvedName: s.items?.[idx]?.charge_name ?? '',
      }))
      .filter((x) => !x.presetCode && x.resolvedCode);
    if (unnamed.length > 0) {
      const summary = unnamed.map((u) => `${u.query}=${u.resolvedCode}`).join(', ');
      console.log(`  · Mã Charge đã phân giải từ TEST: ${summary}`);
      test.info().annotations.push({ type: 'Charge code', description: summary });
      const outFile = path.resolve(process.cwd(), 'results/resolved-charge-codes.json');
      fs.mkdirSync(path.dirname(outFile), { recursive: true });
      fs.writeFileSync(outFile, JSON.stringify({ updatedAt: new Date().toISOString(), items: unnamed }, null, 2), 'utf8');
    }

    const validated = ui.waitAction('quotation/cost/validate');
    await this.button('Validate Costing').click();
    const v = await Ui.ok<{ costing_validate_status: string; issues: { message: string }[] }>(await validated, 'Validate Costing');
    expect(v.costing_validate_status, 'Validate Costing: ' + v.issues.map((x) => x.message).join('; ')).toBe('VALIDATED');

    await this.button('Send to Pricing').click();
    const sent = ui.waitAction('quotation/cost/send-pricing');
    await ui.confirm('Confirm', 'Send to Pricing');
    const r = await Ui.ok<{ quotation_status: string; total_buying_cost: number; selling_count: number }>(await sent, 'Send to Pricing');
    return r;
  }

  /**
   * Pricing Prepare: nhập Selling Rate và Tax từng dòng (thứ tự như Costing), Save, Calculate, Send to Quoting.
   * Cột lưới Selling Price: 0 nút, 1 #, 2 Service, 3 Charge, 4 Carrier, 5 Origin, 6 Destination, 7 Calc Method,
   * 8 Qty, 9 Unit, 10 Currency, 11 Exchange Rate, 12 Cost Rate, 13 Margin (%), 14 Selling Rate, 15 Tax, 16 Amount.
   */
  async fillPricing(lines: ChargeLine[]) {
    const { ui } = this;
    await this.tab('Pricing Prepare').click();
    const panel = this.panel('Pricing Prepare');
    const grid = panel.getByRole('table').first();
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const byCode = l.code ? grid.getByRole('row').filter({ hasText: chargeLabel(l.code) }).first() : grid.getByRole('row').nth(i + 1);
      const row = (await byCode.count()) > 0 ? byCode : grid.getByRole('row').filter({ hasText: l.sampleName }).first();
      const c = (n: number) => row.getByRole('cell').nth(n);
      await c(14).getByRole('textbox').fill(String(l.selling));
      if (l.tax) await ui.choose(c(15).getByRole('combobox'), `${l.tax}%`);
    }
    const saved = ui.waitAction('quotation/pricing/selling/upsert');
    await this.button('Save').click();
    await Ui.ok(await saved, 'Lưu Pricing (selling/upsert)');
    // Calculate bấm khi lưới còn đang lưu (ô Selling Rate tự lưu khi rời ô) thì nút Send to Quoting vẫn tắt: bấm lại tới khi bật
    await expect(async () => {
      await panel.getByRole('button', { name: 'Calculate' }).click();
      await expect(this.button('Send to Quoting')).toBeEnabled({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    const confirmed = ui.waitAction('quotation/pricing/action/confirm');
    await this.button('Send to Quoting').click();
    await ui.confirm('Confirm', 'Confirm');
    return Ui.ok<{ quotation_status: string; selling_price: number; actual_margin: number; minimum_margin: number }>(await confirmed, 'Send to Quoting');
  }

  /** Mark as Sent (không gửi email cho khách) → trạng thái NEGOTIATION */
  async markAsSent() {
    const { ui } = this;
    await this.button('Mark as Sent').click();
    const builder = ui.waitAction('quotation/builder/mark-sent');
    await ui.confirm('Mark as Sent', 'Confirm');
    return Ui.ok<{ quotation_status: string; quotation_version: number }>(await builder, 'Mark as Sent');
  }

  /** Ghi phản hồi của khách (Accept / Request Adjustment / Reject) */
  async recordResponse(response: 'Accept' | 'Request Adjustment' | 'Reject', note: string) {
    const { ui, page } = this;
    await this.button('Record Customer Response').click();
    const d = page.getByRole('dialog', { name: 'Record customer response' });
    await d.getByRole('combobox', { name: 'Response' }).selectOption(response);
    await d.getByRole('textbox', { name: 'Note' }).fill(note);
    const resp = ui.waitAction('quotation/builder/response');
    await d.getByRole('button', { name: 'Confirm' }).click();
    return Ui.ok<{ quotation_status: string; response_type: string }>(await resp, 'Record Customer Response');
  }
}

/** Tên charge hiển thị trên lưới Pricing (cột Charge chỉ hiện tên, không có mã) */
const CHARGE_NAMES: Record<string, string> = {
  SEA_FREIGHT: 'Seafreight',
  AIR_FREIGHT: 'Airfreight',
  CUSTOMS_CLEARANCE: 'Customs Clearance',
  ESD: 'Entry Summary Declaration',
  OTHC: 'Origin Terminal Handling Charge',
  DOC: 'Documentation Fee',
  SEAL: 'Seal fee',
  CFS: 'CFS charge',
  HANDLING: 'Handling fee',
  BL: 'Bill of lading',
};
function chargeLabel(code: string) {
  return CHARGE_NAMES[code] ?? code;
}
