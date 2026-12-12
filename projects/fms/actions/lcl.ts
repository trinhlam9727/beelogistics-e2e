import { expect } from '@playwright/test';
import { inquiryToReadyOrder } from '@pages/fms/flows';
import { ConsolScheduleCreatePage, ConsolBatchCreatePage, ConvertBatchPage, ConsolPage } from '@pages/fms/ConsolPages';
import { FreightJobPage } from '@pages/fms/ShipmentJobPages';
import { LCL_C00001224, PARTIES as P, type ChargeLine } from '@data/smoke-e2e';
import { allocateByCbm } from '../oracle/calc';
import type { ActionContext, ActionHandler } from './types';

interface LclOrderPlan {
  key: string;
  customerCode: string;
  packages: number;
  grossWeightKg: number;
  volumeCbm: number;
  shipper: 'customer' | 'sanme';
  charges: ChargeLine[];
}

function nextWeekday(dow: number, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + (((dow - d.getDay() + 7) % 7) || 7));
  return d;
}

function fmtDdMmmYyyy(d: Date) {
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  return `${String(d.getDate()).padStart(2, '0')}-${m}-${d.getFullYear()}`;
}

function partyPick(ctx: ActionContext, role: string, fallback: { search: string; match: RegExp }) {
  const row = ctx.parties.find((p) => p.role.toUpperCase() === role.toUpperCase());
  if (!row) return fallback;
  return { search: row.search || row.partnerCode, match: new RegExp(row.match || row.partnerCode, 'i') };
}

function resolveOrders(ctx: ActionContext): LclOrderPlan[] {
  const customers = ctx.scenario.customer
    .split(/[;,]+/)
    .map((x) => x.trim())
    .filter(Boolean);

  return customers.map((custCode, idx) => {
    const sampleOrder = LCL_C00001224.orders.find((o) => o.customerCode === custCode);
    const scenarioCharges = ctx.charges
      .filter((c) => c.side === 'AR' && (!c.partyGroup || c.partyGroup === custCode))
      .map<ChargeLine>((c) => ({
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
    if (sampleOrder) {
      return {
        key: sampleOrder.key,
        customerCode: custCode,
        packages: sampleOrder.packages,
        grossWeightKg: sampleOrder.grossWeightKg,
        volumeCbm: sampleOrder.volumeCbm,
        shipper: sampleOrder.shipper,
        charges: scenarioCharges.length > 0 ? scenarioCharges : sampleOrder.charges,
      };
    }
    return {
      key: `ORD${idx + 1}`,
      customerCode: custCode,
      packages: Math.max(1, Math.round(ctx.scenario.packages / customers.length)),
      grossWeightKg: Math.round((ctx.scenario.grossWeightKg / customers.length) * 100) / 100,
      volumeCbm: Math.round((ctx.scenario.volumeCbm / customers.length) * 100) / 100,
      shipper: 'customer',
      charges: scenarioCharges,
    };
  });
}

export const lclPrepareOrders: ActionHandler = async (ops, ctx) => {
  const plans = resolveOrders(ctx);
  const resumeConsol = process.env.LCL_RESUME_CONSOL;
  if (resumeConsol) {
    ctx.note('Consol', resumeConsol);
    ctx.note(
      'Freight Job',
      (process.env.LCL_RESUME_JOBS ?? '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
        .join(', '),
    );
    ctx.docs.LCL_RESUME_ORDERS = 'skip';
    return;
  }

  const resumeOrders = process.env.LCL_RESUME_ORDERS;
  if (resumeOrders) {
    for (const kv of resumeOrders.split(',')) {
      const [k, v] = kv.split('=');
      if (k && v) ctx.note(`Order ${k.trim()}`, v.trim());
    }
    if (process.env.LCL_RESUME_SCHEDULE) ctx.note('Consol Schedule', process.env.LCL_RESUME_SCHEDULE);
    ctx.docs.LCL_RESUME_ORDERS = 'skip';
    return;
  }

  if (!ctx.as) throw new Error('ActionContext thiếu hàm as(role) để chuẩn bị multi-role LCL Orders');
  const sales = await ctx.as('sales');
  const pricer = await ctx.as('test1');

  const etd = nextWeekday(5);
  const eta = new Date(etd);
  eta.setDate(eta.getDate() + (ctx.dates.transitDays || 35));

  const createdOrders: string[] = [];
  for (const o of plans) {
    const r = await inquiryToReadyOrder(
      { sales, ops, pricer },
      {
        tag: ctx.tag,
        crd: new Date(ctx.dates.crd),
        etd,
        eta,
        lines: o.charges,
        inquiry: {
          customerCode: o.customerCode,
          salesOwner: 'sale01',
          remark: `${ctx.tag} - ${ctx.scenario.id} LCL ${o.key}`,
          commodityType: ctx.scenario.commodityType || 'Hàng thường (General)',
          commodity: `${ctx.tag}_${o.key}_${ctx.scenario.commodity || 'GARMENTS'}`,
          quantity: o.packages,
          grossWeightKg: o.grossWeightKg,
          volumeCbm: o.volumeCbm,
          shippingType: ctx.scenario.shippingType || '(LCL) Less than Container Load',
          origin: ctx.scenario.pol,
          destination: ctx.scenario.pod,
        },
      },
      (k, v) => ctx.note(`${k} ${o.key}`, v),
    );
    expect(r.order).toBeTruthy();
    createdOrders.push(r.order);
  }
  ctx.docs.LCL_ORDER_CODES = createdOrders.join(',');
};

export const lclCreateSchedule: ActionHandler = async (ops, ctx) => {
  if (process.env.LCL_RESUME_CONSOL || process.env.LCL_RESUME_ORDERS) return;
  const carrier = partyPick(ctx, 'CARRIER', P.oneCarrier);
  const p = new ConsolScheduleCreatePage(ops);
  await p.open();
  const r = await p.create({
    name: `${ctx.tag} ${ctx.scenario.pol}-${ctx.scenario.pod}`,
    origin: ctx.scenario.pol,
    destination: ctx.scenario.pod,
    carrierSearch: carrier.search,
    carrierName: carrier.match,
    transitDays: ctx.dates.transitDays || 35,
    frequency: 'WEEKLY',
    operationDay: 'FRIDAY',
    cargoCutoffDays: 7,
    siCutoffHours: 144,
    containerType: LCL_C00001224.consolContainer,
    maxCbm: LCL_C00001224.maxCbm,
    maxKgs: LCL_C00001224.maxKgs,
  });
  expect(r.count).toBeGreaterThan(0);
  ctx.note('Consol Schedule', r.code);
};

export const lclCreateBatch: ActionHandler = async (ops, ctx) => {
  if (process.env.LCL_RESUME_CONSOL) return;
  const plans = resolveOrders(ctx);
  const orderNos = plans.map((o) => ctx.docs[`Order ${o.key}`]).filter(Boolean);
  expect(orderNos.length, 'Số Order READY đưa vào Consol Batch').toBe(plans.length);

  const p = new ConsolBatchCreatePage(ops);
  await p.open();
  const etd = nextWeekday(5);
  ctx.note('ETD Consol', etd.toDateString());
  await p.fillHeader('Export', ctx.docs['Consol Schedule'], fmtDdMmmYyyy(etd));
  const r = await p.attachOrders(orderNos, { maxCbm: LCL_C00001224.maxCbm, maxKgs: LCL_C00001224.maxKgs });
  ctx.note('Consol Batch', r.batchNo);
  expect.soft(r.totalOrders, 'Cargo Summary: Total Orders').toBe(plans.length);
};

export const lclConvertBatch: ActionHandler = async (ops, ctx) => {
  if (process.env.LCL_RESUME_CONSOL) return;
  const plans = resolveOrders(ctx);
  const r = await new ConvertBatchPage(ops).convert(ctx.docs['Consol Batch']);
  ctx.note('Consol', r.consol_code);
  ctx.note('Booking confirm', r.booking_confirm_nos.join(', '));
  ctx.note('Shipment', r.shipment_codes.join(', '));
  ctx.note('Freight Job', r.attached_job_codes.join(', '));
  expect(r.consol_code).toMatch(/^CSL_\d{4}_\d{4}$/);
  expect(r.booking_confirm_nos).toHaveLength(plans.length);
  expect(r.shipment_codes).toHaveLength(plans.length);
  expect(r.attached_job_codes).toHaveLength(plans.length);
  expect(r.unattached_job_codes).toHaveLength(0);
};

export const lclBindConsolAndJobs: ActionHandler = async (ops, ctx) => {
  const plans = resolveOrders(ctx);
  const consol = new ConsolPage(ops);
  const jobs = await consol.jobs(ctx.docs.Consol);
  const expectedJobs = ctx.docs['Freight Job'].split(', ').filter(Boolean);
  expect(jobs.map((j) => j.job_code).sort()).toEqual(expectedJobs.sort());

  const agent = partyPick(ctx, 'AGENT', P.ewl);
  const carrier = partyPick(ctx, 'CARRIER', P.oneCarrier);
  await consol.fillParties(ctx.docs.Consol, {
    shipper: P.powerFreight,
    consignee: agent,
    carrier: P.oneVendor,
    shippingLine: carrier,
  });

  const etd = nextWeekday(5);
  const eta = new Date(etd);
  eta.setDate(eta.getDate() + (ctx.dates.transitDays || 35));
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  for (const code of expectedJobs) {
    const job = new FreightJobPage(ops);
    await job.open(code);
    const b = await job.binding();
    const o = plans.find((x) => b.customer_id === x.customerCode);
    expect.soft(o, `Job ${code} phải thuộc khách của một Order trong Batch`).toBeTruthy();
    expect.soft(b.shipping_type, `Job ${code} Shipping type`).toBe('LCL');
    expect.soft(b.pol, `Job ${code} POL`).toBe(ctx.scenario.pol);
    expect.soft(b.pod, `Job ${code} POD`).toBe(ctx.scenario.pod);
    expect.soft(b.etd, `Job ${code} ETD`).toBe(iso(etd));
    expect.soft(b.eta, `Job ${code} ETA`).toBe(iso(eta));
    if (o) {
      const cg = b.cargo[0] ?? {};
      expect.soft(cg.package_quantity, `Job ${code} số kiện`).toBe(o.packages);
      expect.soft(cg.gross_weight, `Job ${code} Gross Weight (BUG-SMOKE-09)`).toBe(o.grossWeightKg);
      expect.soft(cg.volume, `Job ${code} Volume`).toBe(o.volumeCbm);
      await job.fillParties({
        shipper: o.shipper === 'customer' ? 'customer' : P[o.shipper],
        consignee: P.sanaTrading,
        hblAgent: agent,
        handlingAgent: agent,
        billingAgent: agent,
        creditor: P.oneVendor,
        carrier,
        etd,
        eta,
      });
    }
  }
};

export const lclAddConsolCharges: ActionHandler = async (ops, ctx) => {
  const consolFees = ctx.charges.filter((c) => c.side === 'AP');
  const c = new ConsolPage(ops);
  await c.openApEdit(ctx.docs.Consol);
  if (!process.env.LCL_SKIP_CHARGES) {
    for (const fee of consolFees) {
      await c.addApCharge({
        vendorSearch: LCL_C00001224.consolVendor.search,
        vendorName: LCL_C00001224.consolVendor.name,
        chargeName: fee.search || fee.chargeCode,
        chargeCode: fee.chargeCode,
        qty: fee.qty || 1,
        unitPrice: fee.cost,
        currency: fee.currency,
      });
    }
  }
  const saved = await c.apCharges(ctx.docs.Consol);
  const expectedTotal = consolFees.reduce((sum, f) => sum + (f.qty || 1) * f.cost, 0);
  for (const fee of consolFees) {
    const row = saved.find((x) => x.charge_code === fee.chargeCode);
    expect.soft(row?.amount, `Amount đã lưu của ${fee.chargeCode} (BUG-SMOKE-12 nếu lệch)`).toBe(fee.cost);
  }
  const total = saved.reduce((t, x) => t + x.amount, 0);
  expect(total, 'Tổng chi phí Consol').toBeCloseTo(expectedTotal, 2);
};

export const lclAllocateApByCbm: ActionHandler = async (ops, ctx) => {
  if (process.env.LCL_SKIP_ALLOCATE) return;
  const plans = resolveOrders(ctx);
  const consolFees = ctx.charges.filter((c) => c.side === 'AP');
  const expectedTotal = consolFees.reduce((sum, f) => sum + (f.qty || 1) * f.cost, 0);

  const plan = await new ConsolPage(ops).allocateAllFrom(
    ctx.docs.Consol,
    consolFees.length,
    'By CBM',
    `${ctx.tag} - phân bổ chi phí Consol theo CBM`,
  );
  const byJob = new Map<string, number>();
  for (const ch of plan) {
    for (const j of ch.job_charges) byJob.set(j.job_code, (byJob.get(j.job_code) ?? 0) + j.amount);
  }
  const total = [...byJob.values()].reduce((a, b) => a + b, 0);
  expect(total, 'Tổng phân bổ = tổng chi phí Consol').toBeCloseTo(expectedTotal, 2);

  // Đối chiếu trực tiếp với Oracle allocateByCbm (BUG-SMOKE-15 / BUG-SMOKE-09 nếu sai tỷ lệ)
  const expectedAlloc = allocateByCbm(
    expectedTotal,
    plans.map((p) => p.volumeCbm),
  ).sort((a, b) => a - b);
  const actualAlloc = [...byJob.values()].map((v) => +v.toFixed(2)).sort((a, b) => a - b);
  ctx.note('Phân bổ thực tế vs Oracle', `${actualAlloc.join(' / ')} vs ${expectedAlloc.join(' / ')}`);
  expect.soft(actualAlloc, 'BUG-SMOKE-15: Tỷ lệ phân bổ AP By CBM phải khớp Oracle').toEqual(expectedAlloc);

  for (const code of ctx.docs['Freight Job'].split(', ').filter(Boolean)) {
    const job = new FreightJobPage(ops);
    await job.open(code);
    const ap = await job.apRows();
    const allocated = ap.filter((t) => t.includes(ctx.docs.Consol) && t.includes('ALLOCATED'));
    expect(allocated.length, `Job ${code} phải có ${consolFees.length} dòng AP phân bổ`).toBe(consolFees.length);
  }
};

export const lclMarkBillable: ActionHandler = async (ops, ctx) => {
  if (process.env.SKIP_BILLABLE) return;
  for (const code of ctx.docs['Freight Job'].split(', ').filter(Boolean)) {
    const job = new FreightJobPage(ops);
    await job.open(code);
    const n = await job.markBillable(code);
    expect(n, `Job ${code}: số dòng AR được Mark Billable`).toBeGreaterThan(0);
    await job.open(code);
    const after = await job.arRows(n);
    expect(after.every((r) => r.status === 'Billable'), `Job ${code}: mọi dòng AR chuyển Billable`).toBe(true);
  }
};
