import { test, expect } from '@fixtures';
import { InquiryCreatePage, ManualReviewingPage, InquirySearchPage } from '@pages/fms/InquiryPages';
import { FCL_C00001193, smokeTag } from '@data/smoke-e2e';
import {
  INQUIRY_3_LAYER_DESIGN,
  INQUIRY_QUOTATION_MAPPING,
  IQ_BA_QUESTIONS,
  IQ_BUGS,
  MULTI_QUOTATION_RULES,
  TEST_CODE_DEFINE_MASTER,
} from '@data/status-matrix';

/**
 * TC-IQ: Kiểm tra hợp đồng dữ liệu Mapping stage/status Inquiry ↔ Quotation (07/12)
 * và các bước an toàn trên TEST (không đụng bản ghi bằng chứng INQ-2612-0021 / Q-2612-0068).
 */
test.describe('TC-IQ Mapping Inquiry ↔ Quotation (07/12)', { tag: ['@status', '@iq'] }, () => {
  test('TC-IQ-00 Toàn vẹn bảng 16 sự kiện, thiết kế 3 lớp, BUG-IQ-01..06 và BA-01..10', () => {
    expect(INQUIRY_3_LAYER_DESIGN.some((r) => r.stage.toLowerCase() === 'closed')).toBe(false);
    expect(INQUIRY_QUOTATION_MAPPING).toHaveLength(16);
    expect(INQUIRY_QUOTATION_MAPPING.map((r) => r.seq)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));

    const wonRow = INQUIRY_QUOTATION_MAPPING.find((r) => r.seq === 11);
    expect(wonRow?.quotationStageStatus).toBe('CLOSED / WON');
    expect(wonRow?.expectedInquiry).toBe('WON / Negotiation / WON');

    expect(TEST_CODE_DEFINE_MASTER.filter((x) => x.object === 'Inquiry')).toHaveLength(5);
    expect(TEST_CODE_DEFINE_MASTER.filter((x) => x.object === 'Quotation')).toHaveLength(5);
    expect(MULTI_QUOTATION_RULES).toHaveLength(4);
    expect(IQ_BUGS.map((b) => b.id)).toEqual(['BUG-IQ-01', 'BUG-IQ-02', 'BUG-IQ-03', 'BUG-IQ-04', 'BUG-IQ-05', 'BUG-IQ-06']);
    expect(IQ_BA_QUESTIONS).toHaveLength(10);
    expect(IQ_BA_QUESTIONS.filter((q) => q.status === 'SETTLED').map((q) => q.id)).toEqual(['BA-02', 'BA-03', 'BA-07']);
  });

  test('TC-IQ-01 Inquiry NEW: Create Quotation bị chặn và không sinh dữ liệu (BUG-IQ-05)', async ({ as }) => {
    const tag = smokeTag('FCL');
    const sales = await as('sales');

    const create = new InquiryCreatePage(sales);
    await create.open();
    const inq = await create.create({
      customerCode: FCL_C00001193.customerCode,
      salesOwner: 'sale01',
      remark: `${tag} - TC-IQ-01 kiem tra Inquiry NEW khong tao duoc Quotation`,
      commodityType: FCL_C00001193.commodityType,
      commodity: `${tag}_CARGO`,
      quantity: 10,
      grossWeightKg: 100,
      volumeCbm: 1,
      shippingType: FCL_C00001193.shippingType,
      origin: FCL_C00001193.origin,
      destination: FCL_C00001193.destination,
      container: FCL_C00001193.container,
      containerQty: 1,
    });
    expect(inq.status).toBe('NEW');

    const search = new InquirySearchPage(sales);
    await search.open();
    const row = await search.find(inq.code, /^Sea/);
    await row.getByRole('checkbox').check();

    const btn = sales.locator('main').getByRole('button', { name: 'Create Quotation' });
    await expect(btn).toBeVisible();
    const disabled = await btn.isDisabled();
    expect.soft(disabled, 'BUG-IQ-05: Nút Create Quotation phải tắt với Inquiry NEW').toBe(true);
    if (!disabled) {
      const respPromise = sales.waitForResponse((r) => r.url().includes('quotation/create-by-inq'));
      await btn.click();
      const resp = await respPromise;
      const body = await resp.json().catch(() => ({}));
      expect(body?.status, 'Server phải chặn tạo Quotation từ Inquiry NEW').not.toBe('OK');
      await expect(sales).not.toHaveURL(/\/quotation\/edit\//);
    }
  });

  test('TC-IQ-02 Inquiry ACCEPTED → Create Quotation: kiểm Inquiry stage/status sau tạo (BUG-IQ-01)', async ({ as }) => {
    const tag = smokeTag('FCL');
    const sales = await as('sales');
    const ops = await as('ops');

    const create = new InquiryCreatePage(sales);
    await create.open();
    const inq = await create.create({
      customerCode: FCL_C00001193.customerCode,
      salesOwner: 'sale01',
      remark: `${tag} - TC-IQ-02 kiem tra mapping Inquiry -> Quotation`,
      commodityType: FCL_C00001193.commodityType,
      commodity: `${tag}_CARGO`,
      quantity: 10,
      grossWeightKg: 100,
      volumeCbm: 1,
      shippingType: FCL_C00001193.shippingType,
      origin: FCL_C00001193.origin,
      destination: FCL_C00001193.destination,
      container: FCL_C00001193.container,
      containerQty: 1,
    });

    const rv = new ManualReviewingPage(ops);
    await rv.open(inq.code);
    const accepted = await rv.accept(`${tag} - Accept cho TC-IQ-02`);
    expect(accepted.inquiryStatus).toBe('ACCEPTED');

    const search = new InquirySearchPage(sales);
    await search.open();
    const q = await search.createQuotation(inq.code, /^Sea/);
    expect(q.status).toBe('DRAFT');

    await search.open();
    const row = await search.find(inq.code, /^Sea/);
    const rowText = (await row.innerText()).replace(/\s+/g, ' ');
    expect(rowText).toContain('PRICING');
    expect.soft(rowText, 'BUG-IQ-01: Stage sau khi tạo Quotation phải là Pricing Preparation').toMatch(/Pricing\s*Preparation/i);
  });
});
