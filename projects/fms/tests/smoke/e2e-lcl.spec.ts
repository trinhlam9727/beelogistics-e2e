import { test, expect } from '@fixtures';
import { inquiryToReadyOrder } from '@pages/fms/flows';
import { ConsolScheduleCreatePage, ConsolBatchCreatePage, ConvertBatchPage, ConsolPage } from '@pages/fms/ConsolPages';
import { FreightJobPage } from '@pages/fms/ShipmentJobPages';
import { PARTIES as P, smokeTag, dates } from '@data/smoke-e2e';
import { LCL_SAMPLES } from '@data/e2e-samples';

/**
 * E2E-LCL-01: 2 Order LCL (FGL 20,8 CBM, Danavi 35,7 CBM) → Consol Schedule → Consol Batch (attach 2 Order)
 * → Convert to Consol (tạo Booking/Shipment/Job) → Consol → nhập AP Consol 3.255 USD → Allocation AP xuống Job.
 *
 * Dữ liệu theo sample C00001224 (DN S00001228 FGL, S00001229 Danavi), xem test-data/smoke-e2e.ts.
 * Tạo dữ liệu thật trên TEST (Trinh duyệt 04/12/2026); mọi bản ghi gắn tiền tố AUTO_SMOKE.
 * Vai trò như E2E-FCL-01 (sales, ops, test1).
 */
for (const S of LCL_SAMPLES) {
test(`${S.id} Luồng LCL từ Consol Batch đến Allocation AP theo ${S.sample}`, { tag: ['@smoke', '@e2e', '@lcl'] }, async ({ as }) => {
  test.setTimeout(30 * 60_000);
  test.info().annotations.push({
    type: 'Lệch luồng Carrier Booking (BUG-A8-09)',
    description: 'Trên TEST hiện tại Carrier Booking (/booking/carrier-booking) tạo riêng sau khi có Consol, chưa đứng trước Consol Schedule/Batch.',
  });
  const tag = smokeTag('LCL');
  const day = dates();
  const docs: Record<string, string> = {};
  const note = (k: string, v: string) => {
    docs[k] = v;
    test.info().annotations.push({ type: k, description: v });
    console.log(`  · ${k}: ${v}`);
  };
  note('Dữ liệu', `${tag} | sample ${S.sample}`);

  const sales = await as('sales');
  const ops = await as('ops');
  const pricer = await as('test1');

  // Chạy tiếp từ dữ liệu có sẵn (bỏ bước 0–1, đỡ 15 phút tạo lại Order):
  //   LCL_RESUME_ORDERS="FGL=<order>,Danavi=<order>" LCL_RESUME_SCHEDULE=<SCH_...>
  //   hoặc từ Consol đã Convert (bỏ bước 0–3): LCL_RESUME_CONSOL=<CSL_...> LCL_RESUME_JOBS="<job>,<job>"
  const resumeConsol = process.env.LCL_RESUME_CONSOL;
  if (resumeConsol) { note('Consol', resumeConsol); note('Freight Job', (process.env.LCL_RESUME_JOBS ?? '').split(',').map((x) => x.trim()).join(', ')); }
  const resumeOrders = process.env.LCL_RESUME_ORDERS ?? (resumeConsol ? 'skip' : undefined);
  if (resumeOrders && !resumeConsol) {
    for (const kv of resumeOrders.split(',')) { const [k, v] = kv.split('='); note(`Order ${k.trim()}`, v.trim()); }
    note('Consol Schedule', process.env.LCL_RESUME_SCHEDULE ?? '');
  }
  for (const o of resumeOrders ? [] : S.orders) {
    await test.step(`0. Chuẩn bị Order LCL ${o.key} (${o.volumeCbm} CBM) đã Receive (READY)`, async () => {
      const r = await inquiryToReadyOrder({ sales, ops, pricer }, {
        tag,
        crd: new Date(day.crd),
        // ETD/ETA tuyến của Order = chuyến Consol (thứ Sáu kế tiếp, transit 35 ngày)
        etd: nextWeekday(5),
        eta: (() => { const d = nextWeekday(5); d.setDate(d.getDate() + S.transitDays); return d; })(),
        lines: o.charges,
        inquiry: {
          customerCode: o.customerCode,
          salesOwner: 'sale01',
          remark: `${tag} - smoke E2E LCL ${o.key} theo sample ${S.sample}`,
          commodityType: 'Hàng thường (General)',
          commodity: `${tag}_${o.key}_GARMENTS`,
          quantity: o.packages,
          grossWeightKg: o.grossWeightKg,
          volumeCbm: o.volumeCbm,
          shippingType: S.shippingType,
          origin: S.origin,
          destination: S.destination,
        },
      }, (k, v) => note(`${k} ${o.key}`, v));
      expect(r.order).toBeTruthy();
    });
  }

  if (!resumeOrders) await test.step('1. Tạo Consol Schedule: ETD + transit 35 ngày → ETA tự tính (BR-CSL-01)', async () => {
    const p = new ConsolScheduleCreatePage(ops);
    await p.open();
    const r = await p.create({
      name: `${tag} ONE SGN-SOU`,
      origin: S.origin,
      destination: S.destination,
      carrierSearch: S.carrierSearch,
      carrierName: S.carrierName,
      transitDays: S.transitDays,
      frequency: 'WEEKLY',
      operationDay: 'FRIDAY',
      cargoCutoffDays: 7,
      siCutoffHours: 144,
      containerType: S.consolContainer,
      maxCbm: S.maxCbm,
      maxKgs: S.maxKgs,
    });
    expect(r.count).toBeGreaterThan(0);
    note('Consol Schedule', r.code);
  });

  if (!resumeConsol) await test.step('2. Tạo Consol Batch, chọn Schedule, attach 2 Order, Save (Total Orders = 2)', async () => {
    const p = new ConsolBatchCreatePage(ops);
    await p.open();
    // Schedule WEEKLY thứ Sáu, hiệu lực hôm nay → +7 ngày: chọn chuyến thứ Sáu kế tiếp (sau hôm nay)
    const etd = nextWeekday(5);
    note('ETD Consol', etd.toDateString());
    await p.fillHeader('Export', docs['Consol Schedule'], fmtDdMmmYyyy(etd));
    const r = await p.attachOrders(S.orders.map((o) => docs[`Order ${o.key}`]), { maxCbm: S.maxCbm, maxKgs: S.maxKgs });
    note('Consol Batch', r.batchNo);
    expect.soft(r.totalOrders, 'Cargo Summary: Total Orders').toBe(S.orders.length);
  });

  if (!resumeConsol) await test.step('3. Convert Batch → Consol, tạo Booking/Shipment/Job cho 2 Order (BR-CSL-02)', async () => {
    const r = await new ConvertBatchPage(ops).convert(docs['Consol Batch']);
    note('Consol', r.consol_code);
    note('Booking confirm', r.booking_confirm_nos.join(', '));
    note('Shipment', r.shipment_codes.join(', '));
    note('Freight Job', r.attached_job_codes.join(', '));
    expect(r.consol_code).toMatch(/^CSL_\d{4}_\d{4}$/);
    expect(r.booking_confirm_nos, 'Mỗi Order một Booking confirm').toHaveLength(S.orders.length);
    expect(r.shipment_codes, 'Mỗi Order một Shipment').toHaveLength(S.orders.length);
    expect(r.attached_job_codes, 'Mỗi Order một Freight Job gắn vào Consol').toHaveLength(S.orders.length);
    expect(r.unattached_job_codes).toHaveLength(0);
  });

  await test.step('4. Consol có đủ 2 Job; cargo Job khớp Order (BR-CSL-05)', async () => {
    const jobs = await new ConsolPage(ops).jobs(docs.Consol);
    note('Job trong Consol', JSON.stringify(jobs.map((j) => [j.job_code, j.customer_id, j.packages, j.gross_weight, j.volume])));
    expect(jobs.map((j) => j.job_code).sort()).toEqual(docs['Freight Job'].split(', ').sort());
  });

  await test.step('4b. Parties theo MBL (Consol) và HBL (từng Job); binding Consol/Schedule → Job', async () => {
    await new ConsolPage(ops).fillParties(docs.Consol, { shipper: P.powerFreight, consignee: P.ewl, carrier: P.oneVendor, shippingLine: P.oneCarrier });
    const etd = nextWeekday(5);
    const eta = new Date(etd); eta.setDate(eta.getDate() + S.transitDays);
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const jobs = docs['Freight Job'].split(', ');
    for (const code of jobs) {
      const job = new FreightJobPage(ops);
      await job.open(code);
      const b = await job.binding();
      const o = S.orders.find((x) => b.customer_id === x.customerCode);
      expect.soft(o, `Job ${code} phải thuộc khách của một Order trong Batch (customer ${b.customer_id})`).toBeTruthy();
      expect.soft(b.shipping_type, `Job ${code} Shipping type`).toBe('LCL');
      expect.soft(b.pol, `Job ${code} POL`).toBe(S.origin);
      expect.soft(b.pod, `Job ${code} POD`).toBe(S.destination);
      expect.soft(b.etd, `Job ${code} ETD kế thừa từ Consol/Schedule`).toBe(iso(etd));
      expect.soft(b.eta, `Job ${code} ETA kế thừa từ Consol/Schedule`).toBe(iso(eta));
      if (o) {
        const cg = b.cargo[0] ?? {};
        expect.soft(cg.package_quantity, `Job ${code} số kiện`).toBe(o.packages);
        expect.soft(cg.gross_weight, `Job ${code} Gross Weight (BUG-SMOKE-09 nếu bị nhân số kiện)`).toBe(o.grossWeightKg);
        expect.soft(cg.volume, `Job ${code} Volume`).toBe(o.volumeCbm);
      }
      note(`Binding ${code}`, JSON.stringify({ customer: b.customer_id, etd: b.etd, eta: b.eta, cargo: b.cargo.map((x) => [x.package_quantity, x.gross_weight, x.volume]) }));
      if (!o) continue;
      const saved = await job.fillParties({
        shipper: o.shipper === 'customer' ? 'customer' : P[o.shipper], consignee: P.sanaTrading, hblAgent: P.ewl, handlingAgent: P.ewl,
        billingAgent: P.ewl, creditor: P.oneVendor, carrier: P.oneCarrier, etd, eta,
      });
      note(`Parties ${code}`, saved.map((x) => `${x.party_role}=${x.partner_id}`).join(', '));
      expect.soft(saved.find((x) => x.party_role === 'CONSIGNEE')?.partner_id).toBe('SANMNC');
    }
  });

  await test.step('5. Nhập chi phí Consol 3.255 USD trả ONE (ocean 3.000, THC 200, BL 45, seal 10)', async () => {
    const c = new ConsolPage(ops);
    await c.openApEdit(docs.Consol);
    // LCL_SKIP_CHARGES=1: Consol đã có đủ chi phí (chạy tiếp), chỉ kiểm lại
    for (const fee of process.env.LCL_SKIP_CHARGES ? [] : S.consolCostUsd) {
      await c.addApCharge({ vendorSearch: S.consolVendor.search, vendorName: S.consolVendor.name, chargeName: fee.name, chargeCode: fee.code, qty: 1, unitPrice: fee.amount, currency: 'USD' });
    }
    const saved = await c.apCharges(docs.Consol);
    for (const fee of S.consolCostUsd) {
      const row = saved.find((x) => x.charge_code === fee.code);
      expect.soft(row?.amount, `Amount đã lưu của ${fee.code} (BUG-SMOKE-12 nếu lệch)`).toBe(fee.amount);
      expect.soft(row?.equivalent_amount, `Quy đổi VND của ${fee.code}`).toBeCloseTo(fee.amount * (row?.exchange_rate ?? 0), 0);
    }
    const total = saved.reduce((t, x) => t + x.amount, 0);
    expect(total, 'Tổng chi phí Consol').toBeCloseTo(S.consolCostTotalUsd, 2);
    note('Chi phí Consol', saved.map((x) => `${x.charge_code} ${x.amount} ${x.currency_code}`).join(', '));
  });

  // LCL_SKIP_ALLOCATE=1: Consol đã phân bổ (chạy tiếp), bỏ bước 6
  if (!process.env.LCL_SKIP_ALLOCATE) await test.step('6. Allocation AP theo CBM: FGL 1.198,30 / Danavi 2.056,70 USD; AP ở từng Job có dòng ALLOCATED', async () => {
    const plan = await new ConsolPage(ops).allocateAllFrom(docs.Consol, S.consolCostUsd.length, 'By CBM', `${tag} - phân bổ chi phí Consol theo CBM`);
    const byJob = new Map<string, number>();
    for (const ch of plan) for (const j of ch.job_charges) byJob.set(j.job_code, (byJob.get(j.job_code) ?? 0) + j.amount);
    note('Phân bổ', [...byJob].map(([k, v]) => `${k}: ${v.toFixed(2)} USD`).join('; '));
    const total = [...byJob.values()].reduce((a, b) => a + b, 0);
    expect(total, 'Tổng phân bổ = tổng chi phí Consol').toBeCloseTo(S.consolCostTotalUsd, 2);
    // Phân bổ theo CBM của Job; Job đang nhân CBM với số kiện (BUG-SMOKE-09) nên tỷ lệ có thể lệch sample
    const expected = S.orders.map((o) => o.apAllocatedUsd).sort((a, b) => a - b);
    const actual = [...byJob.values()].sort((a, b) => a - b);
    expect.soft(actual.map((v) => +v.toFixed(2)), 'Tỷ lệ phân bổ theo CBM như sample (FGL 20,8 / Danavi 35,7)').toEqual(expected);

    for (const code of docs['Freight Job'].split(', ')) {
      const job = new FreightJobPage(ops);
      await job.open(code);
      const ap = await job.apRows();
      const allocated = ap.filter((t) => t.includes(docs.Consol) && t.includes('ALLOCATED'));
      expect(allocated.length, `Job ${code} phải có ${S.consolCostUsd.length} dòng AP phân bổ từ ${docs.Consol}`).toBe(S.consolCostUsd.length);
    }
  });

  if (!process.env.SKIP_BILLABLE) await test.step('7. Mark Billable AR của từng Job (quy tắc 04/12: thay cho Lock/Unlock) → WIP → Billable', async () => {
    for (const code of docs['Freight Job'].split(', ')) {
      const job = new FreightJobPage(ops);
      await job.open(code);
      const n = await job.markBillable(code);
      expect(n, `Job ${code}: số dòng AR được Mark Billable`).toBeGreaterThan(0);
      await job.open(code);
      const after = await job.arRows(n);
      expect(after.every((r) => r.status === 'Billable'), `Job ${code}: mọi dòng AR chuyển Billable`).toBe(true);
      note(`AR ${code}`, after.map((r) => `${r.charge} ${r.currency} ${r.total} ${r.status}`).join('; '));
    }
  });
});
}

/** Ngày thứ `dow` (0 = Chủ nhật) kế tiếp, không tính hôm nay */
function nextWeekday(dow: number, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + (((dow - d.getDay() + 7) % 7) || 7));
  return d;
}
/** 11-Dec-2026 (định dạng cột Planned ETD trong hộp chọn Schedule) */
function fmtDdMmmYyyy(d: Date) {
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  return `${String(d.getDate()).padStart(2, '0')}-${m}-${d.getFullYear()}`;
}
