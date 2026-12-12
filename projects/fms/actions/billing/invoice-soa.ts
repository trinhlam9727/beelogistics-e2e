import { expect, test } from '@playwright/test';
import { ApInvoicePage, ArInvoicePage, SoaPage } from '@pages/fms/BillingPages';
import { BILLING_SCREEN_STATUS } from '../../utils/billing-calc';
import type { ActionHandler } from '../types';
import { irreversibleAllowed } from '@qa/core/guard';

/**
 * Hành động AR/AP Invoice & SOA (GĐ3.1):
 * - Tạo AR Invoice Draft từ Job (hoặc từ màn Create AR Invoice)
 * - Issue AR Invoice (nếu được phép)
 * - Tạo AP Invoice Draft
 * - Tạo & Confirm SOA, ghi nhận Payment Request ("API not available yet")
 */
export const billingCreateArInvoice: ActionHandler = async (page, ctx) => {
  const jobCode = ctx.docs['Freight Job'];
  expect(jobCode, 'Phải có Freight Job trước khi tạo AR Invoice').toBeTruthy();

  const ar = new ArInvoicePage(page);
  const res = await ar.createDraftForJob(ctx.scenario.customer, jobCode);
  if (res.invoiceNo) ctx.note('AR Invoice', res.invoiceNo);
  else ctx.note('AR Invoice Draft', `Created for ${jobCode}`);
};

export const billingIssueArInvoice: ActionHandler = async (page, ctx) => {
  const invNo = ctx.docs['AR Invoice'];
  if (!invNo) {
    test.skip(true, 'Chưa có số AR Invoice từ bước trước để Issue');
    return;
  }
  // K12 / U.5: Issue là bước không đảo ngược, chỉ chạy khi người chạy tự đặt ALLOW_IRREVERSIBLE=1 trên máy
  if (!irreversibleAllowed()) {
    ctx.note('AR Invoice Status', 'DRAFT (chưa Issue: máy không đặt ALLOW_IRREVERSIBLE=1)');
    test.skip(true, `Bỏ qua Issue ${invNo}: bước không đảo ngược, cần đặt ALLOW_IRREVERSIBLE=1 và được Lead duyệt`);
    return;
  }
  const ar = new ArInvoicePage(page);
  const ok = await ar.issueDraftInvoice(invNo);
  expect.soft(ok, `Issue AR Invoice ${invNo}`).toBe(true);
  if (ok) ctx.note('AR Invoice Status', 'ISSUED');
};

export const billingCreateApInvoice: ActionHandler = async (page, ctx) => {
  const jobCode = ctx.docs['Freight Job'];
  expect(jobCode, 'Phải có Freight Job trước khi tạo AP Invoice').toBeTruthy();

  const apPage = new ApInvoicePage(page);
  await apPage.openSearch();
  const res = await new ArInvoicePage(page).createFromJobCommercialTab(jobCode, 'ap', `AUTO_FIN_AP_${ctx.tag}`);
  expect.soft(res.created, `Tạo AP Invoice cho Job ${jobCode}`).toBe(true);
  if (res.created) ctx.note('AP Invoice', `AUTO_FIN_AP_${ctx.tag}`);
};

export const billingCreateAndConfirmSoa: ActionHandler = async (page, ctx) => {
  const soa = new SoaPage(page);
  const keep = [ctx.docs['AR Invoice']].filter(Boolean);
  const res = await soa.createAndConfirmSoa(ctx.scenario.customer, keep.length ? keep : undefined);
  if (res.soaNo) {
    ctx.note('SOA', res.soaNo);
  }
  ctx.note('SOA Payment Request', BILLING_SCREEN_STATUS.soa.knownIssue);
};
