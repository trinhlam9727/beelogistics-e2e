import { test, expect } from '@fixtures';
import { inquiryToReadyOrder } from '@pages/fms/flows';
import { ConsolScheduleCreatePage, ConsolBatchCreatePage, ConvertBatchPage, ConsolPage } from '@pages/fms/ConsolPages';
import { FreightJobPage } from '@pages/fms/ShipmentJobPages';
import { LCL_C00001224 as S, smokeTag, dates } from '@data/smoke-e2e';

/**
 * E2E-LCL-01: 2 Order LCL (FGL 20,8 CBM, Danavi 35,7 CBM) → Consol Schedule → Consol Batch (attach 2 Order)
 * → Convert to Consol (tạo Booking/Shipment/Job) → Consol → nhập AP Consol 3.255 USD → Allocation AP xuống Job.
 *
 * Dữ liệu theo sample C00001224 (DN S00001228 FGL, S00001229 Danavi), xem test-data/smoke-e2e.ts.
 * Tạo dữ liệu thật trên TEST (Trinh duyệt 04/12/2026); mọi bản ghi gắn tiền tố AUTO_SMOKE.
 * Vai trò như E2E-FCL-01 (sales, ops, test1).
 */
test('E2E-LCL-01 Luồng LCL từ Consol Batch đến Allocation AP theo sample C00001224', { tag: ['@smoke', '@e2e', '@lcl'] }, async ({ as }) => {
  test.setTimeout(30 * 60_000);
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

  for (const o of S.orders) {
    await test.step(`0. Chuẩn bị Order LCL ${o.key} (${o.volumeCbm} CBM) đã Receive (READY)`, async () => {
      const r = await inquiryToReadyOrder({ sales, ops, pricer }, {
        tag,
        crd: new Date(day.crd),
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

  await test.step('1. Tạo Consol Schedule: ETD + transit 35 ngày → ETA tự tính (BR-CSL-01)', async () => {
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

  await test.step('2. Tạo Consol Batch, chọn Schedule, attach 2 Order, Save (Total Orders = 2)', async () => {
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

  await test.step('3. Convert Batch → Consol, tạo Booking/Shipment/Job cho 2 Order (BR-CSL-02)', async () => {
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
    const c = new ConsolPage(ops);
    await c.open(docs.Consol);
    const jobs = await c.jobs();
    expect(jobs.sort()).toEqual(docs['Freight Job'].split(', ').sort());
    const panel = ops.getByRole('tabpanel', { name: 'Freight Job/House Shipments' });
    const text = ((await panel.textContent()) ?? '').replace(/,/g, '');
    for (const o of S.orders) {
      // Lỗi TEST 04/12 (BUG-SMOKE-09): Job nhân Gross Weight/Volume với số kiện (425 x 20,8 = 8840 CBM)
      expect.soft(text, `Volume Job ${o.key} phải là ${o.volumeCbm} CBM`).toContain(String(o.volumeCbm));
    }
  });

  await test.step('5. Nhập chi phí Consol 3.255 USD (ocean 3.000, THC 200, BL 45, seal 10)', async () => {
    const c = new ConsolPage(ops);
    for (const fee of S.consolCostUsd) {
      await c.addApCharge({ vendorSearch: 'OCEAN NETWORK', chargeCode: fee.code, qty: 1, unitPrice: fee.amount, currency: 'USD' });
    }
  });

  await test.step('6. Allocation AP xuống 2 Job theo CBM: FGL 1.204,23 / Danavi 2.050,77 USD', async () => {
    await new ConsolPage(ops).allocateAll();
    const jobs = docs['Freight Job'].split(', ');
    for (const code of jobs) {
      const job = new FreightJobPage(ops);
      await job.open(code);
      const ap = await job.apRows();
      const fromConsol = ap.filter((t) => t.includes(docs.Consol));
      expect(fromConsol.length, `Job ${code} phải có dòng AP phân bổ từ ${docs.Consol}`).toBeGreaterThan(0);
      note(`AP ${code}`, fromConsol.join(' / '));
    }
  });
});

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
