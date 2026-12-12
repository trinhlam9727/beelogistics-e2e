import { expect } from '@playwright/test';
import { InquiryCreatePage, ManualReviewingPage, InquirySearchPage } from '@pages/fms/InquiryPages';
import { QuotationPage } from '@pages/fms/QuotationPage';
import { OrderPages, BookingConfirmPages } from '@pages/fms/BookingPages';
import { ShipmentPage, FreightJobPage } from '@pages/fms/ShipmentJobPages';
import { parseVn } from '@pages/fms/ui';
import { PARTIES as P, vnd, type ChargeLine } from '@data/smoke-e2e';
import { calcChargesSummary } from '../oracle/calc';
import type { ActionContext, ActionHandler } from './types';

function toChargeLines(ctx: ActionContext, side: 'AR' | 'AP' = 'AR'): ChargeLine[] {
  return ctx.charges
    .filter((c) => c.side === side)
    .map((c) => ({
      code: c.chargeCode,
      sampleName: c.search || c.chargeCode,
      calcMethod: c.calcMethod,
      unit: c.unit,
      qty: c.qty,
      currency: c.currency,
      cost: c.cost,
      selling: c.selling,
      tax: c.vat,
    }));
}

function partyPick(ctx: ActionContext, role: string, fallback: { search: string; match: RegExp }) {
  const row = ctx.parties.find((p) => p.role.toUpperCase() === role.toUpperCase());
  if (!row) return fallback;
  return { search: row.search || row.partnerCode, match: new RegExp(row.match || row.partnerCode, 'i') };
}

export const fclCreateInquiry: ActionHandler = async (sales, ctx) => {
  const s = ctx.scenario;
  const p = new InquiryCreatePage(sales);
  await p.open();
  const inq = await p.create({
    customerCode: s.customer,
    salesOwner: 'sale01',
    remark: `${ctx.tag} - ${s.id} (${s.sample})`,
    commodityType: s.commodityType || 'Hàng thường (General)',
    commodity: `${ctx.tag}_${s.commodity || 'GARMENTS'}`,
    quantity: s.packages || 1,
    grossWeightKg: s.grossWeightKg,
    volumeCbm: s.volumeCbm || undefined,
    shippingType: s.shippingType || '(FCL) Full Container Load',
    origin: s.pol,
    destination: s.pod,
    container: s.container || undefined,
    containerQty: s.containerQty || undefined,
  });
  expect(inq.code).toMatch(/^INQ-\d{4}-\d{4}$/);
  expect(inq.status).toBe('NEW');
  ctx.note('Inquiry', inq.code);
};

export const fclManualReviewAccept: ActionHandler = async (ops, ctx) => {
  const p = new ManualReviewingPage(ops);
  await p.open(ctx.docs.Inquiry);
  const rv = await p.accept(`${ctx.tag} - Accept ${ctx.scenario.id}`);
  expect(rv.inquiryStatus).toBe('ACCEPTED');
  ctx.note('Review', rv.reviewCode);
};

export const fclCreateQuotation: ActionHandler = async (sales, ctx) => {
  const s = ctx.scenario;
  const p = new InquirySearchPage(sales);
  await p.open();
  const q = await p.createQuotation(ctx.docs.Inquiry);
  expect(q.code).toMatch(/^Q-\d{4}-\d{4}$/);
  expect(q.status).toBe('DRAFT');
  expect(q.version).toBe(1);
  ctx.note('Quotation', q.code);

  const main = sales.locator('main');
  await expect.soft(main.getByRole('button', { name: ctx.docs.Inquiry }), 'Quotation hiện link về Inquiry').toBeVisible();
  await expect.soft(main.getByText(`SEA FCL ${s.pol} → ${s.pod}`), 'Tuyến và dịch vụ').toBeVisible();
};

export const fclCosting: ActionHandler = async (pricer, ctx) => {
  const lines = toChargeLines(ctx, 'AR');
  const quote = new QuotationPage(pricer);
  await quote.openEdit(ctx.docs.Quotation);
  const r = await quote.fillCosting(lines, ctx.scenario.pol, ctx.scenario.pod, ctx.scenario.shippingType || '(FCL) Full Container Load');
  expect(r.quotation_status).toBe('PRICING_PREPARE');
  expect(r.selling_count).toBe(lines.length);
  expect(r.total_buying_cost).toBeGreaterThan(0);
};

export const fclPricing: ActionHandler = async (pricer, ctx) => {
  const lines = toChargeLines(ctx, 'AR');
  const quote = new QuotationPage(pricer);
  const r = await quote.fillPricing(lines);
  expect(r.quotation_status).toBe('QUOTING');
  const localVnd = calcChargesSummary(lines.filter((l) => l.currency === 'VND'));
  if (localVnd.total > 0) {
    expect(r.selling_price, `Tổng giá bán phải lớn hơn tổng phí local ${vnd(localVnd.total)}`).toBeGreaterThan(localVnd.total);
  }
  expect(r.actual_margin).toBeGreaterThanOrEqual(r.minimum_margin);
  ctx.note('Selling price', `${vnd(r.selling_price)} VND, margin ${r.actual_margin}%`);
};

export const fclMarkSentAndAccept: ActionHandler = async (pricer, ctx) => {
  const quote = new QuotationPage(pricer);
  const sent = await quote.markAsSent();
  expect(sent.quotation_status).toBe('NEGOTIATION');
  const acc = await quote.recordResponse('Accept', `${ctx.tag} - khách đồng ý báo giá`);
  expect(acc.response_type).toBe('ACCEPT');
  expect(acc.quotation_status).toBe('ACCEPTED');
};

export const fclCreateOrder: ActionHandler = async (pricer, ctx) => {
  const carrier = partyPick(ctx, 'CARRIER', P.oneCarrier);
  const o = await new OrderPages(pricer).createFromQuotation(new Date(ctx.dates.crd), {
    etd: new Date(ctx.dates.etd),
    eta: new Date(ctx.dates.eta),
    carrierSearch: carrier.search,
    carrierName: carrier.match,
  });
  expect(o.status).toBe('SUBMITTED');
  expect(o.quotation).toBe(ctx.docs.Quotation);
  ctx.note('Order', o.code);
};

export const fclReceiveOrderAndCreateBc: ActionHandler = async (ops, ctx) => {
  const s = ctx.scenario;
  const orders = new OrderPages(ops);
  const r = await orders.receive(ctx.docs.Order);
  expect(r.status).toBe('READY');
  const row = await orders.rowText(ctx.docs.Order);
  expect(row, 'Received by phải là operator01 (BR-ORD-02)').toContain('operator01');
  for (const v of [ctx.docs.Quotation, s.customer, 'SEA / FCL', s.pol, s.pod]) {
    expect.soft(row, `Order phải mang ${v}`).toContain(v);
  }

  const bc = new BookingConfirmPages(ops);
  expect(await bc.findByOrder(ctx.docs.Order), 'Receive chưa sinh Booking confirm').toHaveLength(0);
  const carrier = partyPick(ctx, 'CARRIER', P.oneCarrier);
  const created = await bc.createFromOrder(ctx.docs.Order, {
    etd: new Date(ctx.dates.etd),
    eta: new Date(ctx.dates.eta),
    carrierSearch: carrier.search,
    carrierName: carrier.match,
  });
  expect(created.status, 'BC mới tạo ở DRAFT').toBe('DRAFT');
  ctx.note('Booking confirm', created.bcNo);

  const c = await bc.confirm(created.bcNo);
  expect(c.bc_status).toBe('CONFIRMED');
  expect(c.order_no).toBe(ctx.docs.Order);
  expect(c.order_status, 'Confirm BC chuyển Order sang CONFIRMED').toBe('CONFIRMED');
};

export const fclConvertToShipment: ActionHandler = async (ops, ctx) => {
  const s = await new BookingConfirmPages(ops).convertToShipment(ctx.docs['Booking confirm']);
  expect(s.status).toBe('NEW');
  ctx.note('Shipment', s.shipmentNo);
  const jobs = await new ShipmentPage(ops).jobs();
  const main = jobs.filter((j) => /SEA FCL/.test(j.text));
  expect(main, 'Shipment phải có đúng 1 Freight Job SEA FCL').toHaveLength(1);
  ctx.note('Freight Job', main[0].code);

  const row = await new OrderPages(ops).rowText(ctx.docs.Order);
  expect(row, 'BR-ORD-05: Order hiển thị số BC, Shipment, Job').toContain(ctx.docs.Shipment);
  expect(row).toContain(ctx.docs['Freight Job']);
};

export const fclBindJobAndParties: ActionHandler = async (ops, ctx) => {
  const s = ctx.scenario;
  const job = new FreightJobPage(ops);
  await job.open(ctx.docs['Freight Job']);
  const b = await job.binding();
  expect.soft(b.shipment_no, 'Job Shipment No').toBe(ctx.docs.Shipment);
  expect.soft(b.booking_confirmation_no, 'Job BC No').toBe(ctx.docs['Booking confirm']);
  expect.soft(b.quotation_no, 'Job Quotation No').toBe(ctx.docs.Quotation);
  expect.soft(b.customer_id, 'Job Customer').toBe(s.customer);
  expect.soft(b.pol, 'Job POL').toBe(s.pol);
  expect.soft(b.pod, 'Job POD').toBe(s.pod);

  const shipper = partyPick(ctx, 'SHIPPER', P.sanme);
  const consignee = partyPick(ctx, 'CONSIGNEE', P.sanaTrading);
  const agent = partyPick(ctx, 'AGENT', P.ewl);
  const carrier = partyPick(ctx, 'CARRIER', P.oneCarrier);

  const saved = await job.fillParties({
    shipper,
    consignee,
    hblAgent: agent,
    handlingAgent: agent,
    billingAgent: agent,
    creditor: P.oneVendor,
    carrier,
    etd: new Date(ctx.dates.etd),
    eta: new Date(ctx.dates.eta),
  });
  expect.soft(saved.find((x) => x.party_role === 'CUSTOMER')?.partner_id).toBe(s.customer);

  // Kiểm AR kế thừa đúng số dòng & công thức Oracle
  const lines = toChargeLines(ctx, 'AR');
  await job.open(ctx.docs['Freight Job']);
  const ar = await job.arRows(lines.length);
  expect.soft(ar.length, 'Số dòng AR').toBe(lines.length);
  const vndLines = lines.filter((l) => l.currency === 'VND');
  if (vndLines.length > 0) {
    const expectedVnd = calcChargesSummary(vndLines);
    const actualVnd = ar.filter((r) => r.currency === 'VND').reduce((sum, r) => sum + parseVn(r.total), 0);
    expect.soft(actualVnd, `Tổng AR VND khớp Oracle (${vnd(expectedVnd.total)})`).toBe(expectedVnd.total);
  }
  const ap = await job.apRows();
  expect.soft(ap.length, 'AP phải kế thừa từ Order').toBe(lines.length);
};

export const fclMarkBillable: ActionHandler = async (ops, ctx) => {
  if (process.env.SKIP_BILLABLE) return;
  const lines = toChargeLines(ctx, 'AR');
  const job = new FreightJobPage(ops);
  await job.open(ctx.docs['Freight Job']);
  const n = await job.markBillable(ctx.docs['Freight Job']);
  expect(n, 'Số dòng AR được Mark Billable').toBe(lines.length);
};
