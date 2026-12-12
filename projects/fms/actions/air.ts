import { expect, test } from '@playwright/test';
import { CargoAcceptancePage, InquiryCreatePage, InquirySearchPage, ManualReviewingPage } from '@pages/fms/InquiryPages';
import { QuotationPage } from '@pages/fms/QuotationPage';
import { BookingConfirmPages, OrderPages } from '@pages/fms/BookingPages';
import { FreightJobPage, ShipmentPage } from '@pages/fms/ShipmentJobPages';
import { PARTIES as P, type ChargeLine } from '@data/smoke-e2e';
import { calcAirChargeableWeight, calcChargesSummary } from '../oracle/calc';
import type { ActionContext, ActionHandler } from './types';

function resolveAirDestination(pod: string): string {
  // USCMH trên TEST chỉ là SEA_PORT: thay bằng USIND (hoặc AIR_DEST) như đã chốt
  if (pod === 'USCMH') return process.env.AIR_DEST ?? 'USIND';
  return pod;
}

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
  if (!row || (!row.search && !row.partnerCode)) return fallback;
  return { search: row.search || row.partnerCode, match: new RegExp(row.match || row.search || row.partnerCode, 'i') };
}

export const airCheckPreconditions: ActionHandler = async (ops, ctx) => {
  const s = ctx.scenario;
  const missing: string[] = [];
  if (!s.pol) missing.push('POL');
  if (!s.pod) missing.push('POD');
  if (!s.customer) missing.push('Customer');
  const carrierRow = ctx.parties.find((p) => p.role.toUpperCase() === 'CARRIER');
  if (!s.carrier && !carrierRow?.search && !carrierRow?.partnerCode) missing.push('Carrier/Airline');

  const arLines = toChargeLines(ctx, 'AR');
  if (arLines.length === 0) missing.push('AR Charges');

  if (missing.length > 0) {
    test.skip(true, `Thiếu tiền điều kiện (${missing.join(', ')}) cho ${s.id}`);
    return;
  }

  await new CargoAcceptancePage(ops).expectAirRuleConfigured();
  const cw = calcAirChargeableWeight(s.grossWeightKg, s.volumeCbm);
  ctx.note('Chargeable Weight (Oracle)', `${cw} KG (GW ${s.grossWeightKg}, CBM ${s.volumeCbm})`);
};

export const airCreateInquiry: ActionHandler = async (sales, ctx) => {
  const s = ctx.scenario;
  const destination = resolveAirDestination(s.pod);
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
    transportMode: 'Air',
    origin: s.pol,
    destination,
  });
  expect(inq.code).toMatch(/^INQ-\d{4}-\d{4}$/);
  expect(inq.status).toBe('NEW');
  ctx.note('Inquiry', inq.code);
  ctx.docs.AIR_DEST_RESOLVED = destination;
};

export const airManualReviewAccept: ActionHandler = async (ops, ctx) => {
  const p = new ManualReviewingPage(ops);
  await p.open(ctx.docs.Inquiry);
  const rv = await p.accept(`${ctx.tag} - Accept Air ${ctx.scenario.id}`);
  expect(rv.inquiryStatus).toBe('ACCEPTED');
  ctx.note('Review', rv.reviewCode);
};

export const airCreateQuotation: ActionHandler = async (sales, ctx) => {
  const p = new InquirySearchPage(sales);
  await p.open();
  const q = await p.createQuotation(ctx.docs.Inquiry, /^Air/);
  expect(q.code).toMatch(/^Q-\d{4}-\d{4}$/);
  expect(q.status).toBe('DRAFT');
  ctx.note('Quotation', q.code);
};

export const airCosting: ActionHandler = async (pricer, ctx) => {
  const lines = toChargeLines(ctx, 'AR');
  const dest = ctx.docs.AIR_DEST_RESOLVED || resolveAirDestination(ctx.scenario.pod);
  const quote = new QuotationPage(pricer);
  await quote.openEdit(ctx.docs.Quotation);
  const r = await quote.fillCosting(lines, ctx.scenario.pol, dest);
  expect(r.quotation_status).toBe('PRICING_PREPARE');
  expect(r.selling_count).toBe(lines.length);
  expect(r.total_buying_cost).toBeGreaterThan(0);
};

export const airPricing: ActionHandler = async (pricer, ctx) => {
  const lines = toChargeLines(ctx, 'AR');
  const quote = new QuotationPage(pricer);
  const r = await quote.fillPricing(lines);
  expect(r.quotation_status).toBe('QUOTING');
  expect(r.actual_margin).toBeGreaterThanOrEqual(r.minimum_margin);
  const expectedAr = calcChargesSummary(lines);
  ctx.note('AR Oracle (Air)', `${expectedAr.total} ${lines[0]?.currency ?? 'USD'}`);
};

export const airMarkSentAndAccept: ActionHandler = async (pricer, ctx) => {
  const quote = new QuotationPage(pricer);
  const sent = await quote.markAsSent();
  expect(sent.quotation_status).toBe('NEGOTIATION');
  const acc = await quote.recordResponse('Accept', `${ctx.tag} - khách đồng ý báo giá Air`);
  expect(acc.response_type).toBe('ACCEPT');
  expect(acc.quotation_status).toBe('ACCEPTED');
};

export const airCreateOrder: ActionHandler = async (pricer, ctx) => {
  const carrier = partyPick(ctx, 'CARRIER', { search: ctx.scenario.carrier || 'Vietnam Airlines', match: new RegExp(ctx.scenario.carrier || 'Vietnam Airlines', 'i') });
  const o = await new OrderPages(pricer).createFromQuotation(new Date(ctx.dates.crd), {
    etd: new Date(ctx.dates.etd),
    eta: new Date(ctx.dates.eta),
    carrierSearch: carrier.search,
    carrierName: carrier.match,
  });
  expect(o.status).toBe('SUBMITTED');
  ctx.note('Order', o.code);
};

export const airReceiveOrderAndCreateBc: ActionHandler = async (ops, ctx) => {
  const orders = new OrderPages(ops);
  const r = await orders.receive(ctx.docs.Order);
  expect(r.status).toBe('READY');

  const carrier = partyPick(ctx, 'CARRIER', { search: ctx.scenario.carrier || 'Vietnam Airlines', match: new RegExp(ctx.scenario.carrier || 'Vietnam Airlines', 'i') });
  const bc = new BookingConfirmPages(ops);
  const created = await bc.createFromOrder(ctx.docs.Order, {
    etd: new Date(ctx.dates.etd),
    eta: new Date(ctx.dates.eta),
    carrierSearch: carrier.search,
    carrierName: carrier.match,
  });
  expect(created.status).toBe('DRAFT');
  ctx.note('Booking confirm', created.bcNo);

  const c = await bc.confirm(created.bcNo);
  expect(c.bc_status).toBe('CONFIRMED');
  expect(c.order_status).toBe('CONFIRMED');
};

export const airConvertToShipment: ActionHandler = async (ops, ctx) => {
  const s = await new BookingConfirmPages(ops).convertToShipment(ctx.docs['Booking confirm']);
  expect(s.status).toBe('NEW');
  ctx.note('Shipment', s.shipmentNo);
  const jobs = await new ShipmentPage(ops).jobs();
  const main = jobs.filter((j) => /AIR/i.test(j.text));
  const picked = main[0] ?? jobs[0];
  expect(picked, 'Shipment Air phải có ít nhất 1 Freight Job').toBeTruthy();
  ctx.note('Freight Job', picked.code);
};

export const airBindJobAndMarkBillable: ActionHandler = async (ops, ctx) => {
  const job = new FreightJobPage(ops);
  await job.open(ctx.docs['Freight Job']);
  const b = await job.binding();
  expect.soft(b.shipment_no, 'Job Shipment No').toBe(ctx.docs.Shipment);
  expect.soft(b.customer_id, 'Job Customer').toBe(ctx.scenario.customer);

  const agent = partyPick(ctx, 'AGENT', P.ewl);
  const carrier = partyPick(ctx, 'CARRIER', { search: ctx.scenario.carrier || 'Vietnam Airlines', match: new RegExp(ctx.scenario.carrier || 'Vietnam Airlines', 'i') });
  await job.fillParties({
    shipper: 'customer',
    consignee: P.sanaTrading,
    hblAgent: agent,
    handlingAgent: agent,
    billingAgent: agent,
    carrier,
    etd: new Date(ctx.dates.etd),
    eta: new Date(ctx.dates.eta),
  });

  const arLines = toChargeLines(ctx, 'AR');
  await job.open(ctx.docs['Freight Job']);
  const ar = await job.arRows(arLines.length);
  expect.soft(ar.length, 'Số dòng AR Air').toBe(arLines.length);

  if (!process.env.SKIP_BILLABLE) {
    const n = await job.markBillable(ctx.docs['Freight Job']);
    expect(n, 'Số dòng AR Air được Mark Billable').toBe(arLines.length);
  }
};
