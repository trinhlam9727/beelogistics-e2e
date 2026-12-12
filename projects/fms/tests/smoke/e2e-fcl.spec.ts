import { test, expect } from '@fixtures';
import { InquiryCreatePage, ManualReviewingPage, InquirySearchPage } from '@pages/fms/InquiryPages';
import { QuotationPage } from '@pages/fms/QuotationPage';
import { OrderPages, BookingConfirmPages } from '@pages/fms/BookingPages';
import { ShipmentPage, FreightJobPage } from '@pages/fms/ShipmentJobPages';
import { parseVn } from '@pages/fms/ui';
import { PARTIES as P, smokeTag, dates, vnd } from '@data/smoke-e2e';
import { FCL_SAMPLES } from '@data/e2e-samples';

/**
 * E2E-FCL-01: Inquiry → Reviewing Accept → Quotation (Costing → Pricing → Mark as Sent) → khách Accept
 * → Order Submit → Ops Receive → Create Booking confirm → Confirm BC → Convert to shipment → Freight Job
 * → Parties → kiểm AR/AP → Mark Billable (quy tắc chốt 04/12: BC tạo tay sau Receive; AR dùng Billable thay Lock/Unlock).
 *
 * Dữ liệu theo sample C00001193 (DN S00001197 Danavi), xem test-data/smoke-e2e.ts. Ngày dời về hiện tại.
 * Tạo dữ liệu thật trên TEST (Trinh duyệt 04/12/2026); mọi bản ghi gắn tiền tố AUTO_SMOKE.
 *
 * Vai trò (phiên lưu sẵn: npm run setup:auth, setup:auth:sales, setup:auth:test1):
 *   sales (sale01): tạo Inquiry, Create Quotation từ Inquiry
 *   ops (operator01): Manual Reviewing, Receive Order, Booking confirm, Convert, Freight Job, AR/AP
 *   test1: Costing, Pricing, Mark as Sent, phản hồi khách, Create Order. Trên TEST 04/12 sale01 bị
 *          NO_PERMISSION ở quotation/cost/upsert và operator01 ở quotation/create-by-inq.
 *
 * Quy tắc nghiệp vụ không đạt trên TEST được kiểm bằng expect.soft để test vẫn đỏ, ghi rõ mã BR,
 * nhưng vẫn đi tiếp phần còn lại của luồng (bước thay thế ghi trong annotation "Đi tiếp").
 */
for (const S of FCL_SAMPLES) {
test(`${S.id} Luồng FCL từ Inquiry đến Billable AR theo ${S.sample}`, { tag: ['@smoke', '@e2e', '@fcl'] }, async ({ as }) => {
  test.setTimeout(20 * 60_000);
  const tag = smokeTag('FCL');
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

  await test.step('1. Sales tạo Inquiry Sea FCL VNSGN → GBSOU (NEW)', async () => {
    const p = new InquiryCreatePage(sales);
    await p.open();
    const inq = await p.create({
      customerCode: S.customerCode,
      salesOwner: 'sale01',
      remark: `${tag} - smoke E2E FCL theo sample ${S.sample}`,
      commodityType: S.commodityType,
      commodity: `${tag}_${S.commodity}`,
      quantity: S.packages,
      grossWeightKg: S.grossWeightKg,
      volumeCbm: S.volumeCbm,
      shippingType: S.shippingType,
      origin: S.origin,
      destination: S.destination,
      container: S.container,
      containerQty: S.containerQty,
    });
    expect(inq.code).toMatch(/^INQ-\d{4}-\d{4}$/);
    expect(inq.status).toBe('NEW');
    note('Inquiry', inq.code);
  });

  await test.step('2. Ops Manual Reviewing → Accept (Inquiry ACCEPTED)', async () => {
    const p = new ManualReviewingPage(ops);
    await p.open(docs.Inquiry);
    const rv = await p.accept(`${tag} - Accept cho smoke E2E`);
    expect(rv.inquiryStatus).toBe('ACCEPTED');
    note('Review', rv.reviewCode);
  });

  await test.step('3. Sales Create Quotation từ Inquiry (DRAFT, version 1)', async () => {
    const p = new InquirySearchPage(sales);
    await p.open();
    const q = await p.createQuotation(docs.Inquiry);
    expect(q.code).toMatch(/^Q-\d{4}-\d{4}$/);
    expect(q.status).toBe('DRAFT');
    expect(q.version).toBe(1);
    note('Quotation', q.code);
    // Binding Inquiry → Quotation: khách, tuyến, dịch vụ, cargo, link về Inquiry
    const main = sales.locator('main');
    await expect.soft(main.getByRole('button', { name: docs.Inquiry }), 'Quotation hiện link về Inquiry').toBeVisible();
    await expect.soft(main.getByText(`SEA FCL ${S.origin} → ${S.destination}`), 'Tuyến và dịch vụ').toBeVisible();
    const cargo = main.getByRole('table').filter({ hasText: 'Gross Weight' }).first();
    // Lấy mọi ô input (ô số có thể là spinbutton chứ không phải textbox), bỏ dấu phân cách nghìn
    const cargoValues = await cargo.locator('input').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value.replace(/,/g, '')));
    expect.soft(cargoValues, `Cargo Quantity ${S.packages}`).toContain(String(S.packages));
    expect.soft(cargoValues, `Cargo Gross Weight ${S.grossWeightKg}`).toContain(String(S.grossWeightKg));
    const comboValues = await main.getByRole('combobox').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value ?? e.textContent ?? ''));
    expect.soft(comboValues.some((v) => v.startsWith(S.container)), `Equipment ${S.container}`).toBe(true);
  });

  const quote = new QuotationPage(pricer);
  // Cước chính (bắt buộc khi Validate Costing) + 4 phí local của DN S00001197
  const lines = [S.freight, ...S.charges];
  await test.step('4. Costing (cước + 4 phí local) → Validate → Send to Pricing (PRICING_PREPARE)', async () => {
    await quote.openEdit(docs.Quotation);
    const r = await quote.fillCosting(lines, S.origin, S.destination, S.shippingType);
    expect(r.quotation_status).toBe('PRICING_PREPARE');
    expect(r.selling_count).toBe(lines.length);
    expect(r.total_buying_cost).toBeGreaterThan(0);
  });

  await test.step('5. Pricing: giá bán theo DN S00001197 → Calculate → Send to Quoting (QUOTING)', async () => {
    const r = await quote.fillPricing(lines);
    expect(r.quotation_status).toBe('QUOTING');
    // Tổng bán = 4 phí local (4.924.314 VND gồm VAT) + cước 1.150 USD quy đổi, nên phải lớn hơn tổng DN
    expect(r.selling_price, `Tổng giá bán phải lớn hơn tổng phí local ${vnd(S.expected.total)}`).toBeGreaterThan(S.expected.total);
    expect(r.actual_margin).toBeGreaterThanOrEqual(r.minimum_margin);
    note('Selling price', `${vnd(r.selling_price)} VND, margin ${r.actual_margin}%`);
  });

  await test.step('6. Mark as Sent → khách Accept (Quotation ACCEPTED)', async () => {
    const sent = await quote.markAsSent();
    expect(sent.quotation_status).toBe('NEGOTIATION');
    const acc = await quote.recordResponse('Accept', `${tag} - khách đồng ý báo giá`);
    expect(acc.response_type).toBe('ACCEPT');
    expect(acc.quotation_status).toBe('ACCEPTED');
  });

  await test.step('7. Create Order từ Quotation → Submit (SUBMITTED)', async () => {
    const o = await new OrderPages(pricer).createFromQuotation(new Date(day.crd), { etd: new Date(day.etd), eta: new Date(day.eta), carrierSearch: 'Ocean Network', carrierName: P.oneCarrier.match });
    expect(o.status).toBe('SUBMITTED');
    expect(o.quotation).toBe(docs.Quotation);
    note('Order', o.code);
  });

  await test.step('8. Ops Receive Order (READY) → Create Booking confirm → Confirm BC (CONFIRMED)', async () => {
    const orders = new OrderPages(ops);
    const r = await orders.receive(docs.Order);
    expect(r.status).toBe('READY');
    const row = await orders.rowText(docs.Order);
    expect(row, 'Received by phải là operator01 (BR-ORD-02)').toContain('operator01');
    // Binding Quotation → Order trên lưới Order
    for (const v of [docs.Quotation, S.customerCode, 'SEA / FCL', S.origin, S.destination]) expect.soft(row, `Order phải mang ${v}`).toContain(v);

    // Quy tắc đã chốt (Trinh 04/12): Receive KHÔNG tự sinh Booking confirm; Ops bấm Create Booking Confirm
    // trên Order rồi Confirm BC. Kiểm Receive chưa sinh BC, rồi tạo BC.
    const bc = new BookingConfirmPages(ops);
    expect(await bc.findByOrder(docs.Order), 'Receive chưa sinh Booking confirm').toHaveLength(0);
    const created = await bc.createFromOrder(docs.Order, { etd: new Date(day.etd), eta: new Date(day.eta), carrierSearch: 'Ocean Network', carrierName: /OCEAN NETWORK EXPRESS/ });
    expect(created.status, 'BC mới tạo ở DRAFT').toBe('DRAFT');
    note('Booking confirm', created.bcNo);
    // Binding Order → BC: ETD/ETA tuyến của Order phải sang BC
    expect.soft(created.etd, 'BC nhận ETD từ Order').toBe(day.etd);
    expect.soft(created.eta, 'BC nhận ETA từ Order').toBe(day.eta);
    const c = await bc.confirm(created.bcNo);
    expect(c.bc_status).toBe('CONFIRMED');
    expect(c.order_no).toBe(docs.Order);
    expect(c.order_status, 'Confirm BC chuyển Order sang CONFIRMED').toBe('CONFIRMED');
  });

  await test.step('9. Convert to shipment → Shipment NEW, tự sinh Freight Job SEA FCL (BR-BKG-04)', async () => {
    const s = await new BookingConfirmPages(ops).convertToShipment(docs['Booking confirm']);
    expect(s.status).toBe('NEW');
    note('Shipment', s.shipmentNo);
    const jobs = await new ShipmentPage(ops).jobs();
    const main = jobs.filter((j) => /SEA FCL/.test(j.text));
    expect(main, 'Shipment phải có đúng 1 Freight Job SEA FCL: ' + jobs.map((j) => j.text).join(' / ')).toHaveLength(1);
    note('Freight Job', main[0].code);
    const row = await new OrderPages(ops).rowText(docs.Order);
    expect(row, 'BR-ORD-05: Order hiển thị số BC, Shipment, Job').toContain(docs.Shipment);
    expect(row).toContain(docs['Freight Job']);
  });

  await test.step('9b. Binding Shipment/BC/Order → Freight Job; nhập Parties theo HBL S00001197', async () => {
    const job = new FreightJobPage(ops);
    await job.open(docs['Freight Job']);
    const b = await job.binding();
    const expectField = (k: keyof typeof b, v: unknown, what: string) => expect.soft(b[k], `Job ${what}`).toBe(v);
    expectField('shipment_no', docs.Shipment, 'Shipment No');
    expectField('booking_confirmation_no', docs['Booking confirm'], 'Booking Confirmation No');
    expectField('quotation_no', docs.Quotation, 'Quotation No');
    expectField('customer_id', S.customerCode, 'Customer');
    expectField('service_type', 'SEA', 'Service type');
    expectField('shipping_type', 'FCL', 'Shipping type');
    expectField('pol', S.origin, 'POL');
    expectField('pod', S.destination, 'POD');
    expectField('etd', day.etd, 'ETD (kế thừa từ Shipment/BC)');
    expectField('eta', day.eta, 'ETA (kế thừa từ Shipment/BC)');
    const cg = b.cargo[0] ?? {};
    expect.soft(cg.package_quantity, 'Cargo số kiện').toBe(S.packages);
    expect.soft(cg.gross_weight, 'Cargo Gross Weight (KG)').toBe(S.grossWeightKg);
    expect.soft(cg.volume, 'Cargo Volume (CBM)').toBe(S.volumeCbm);
    note('Binding Job', JSON.stringify({ etd: b.etd, eta: b.eta, pol: b.pol, pod: b.pod, cargo: b.cargo.map((x) => [x.package_quantity, x.gross_weight, x.volume]) }));

    const saved = await job.fillParties({
      shipper: P[S.parties.shipper], consignee: P[S.parties.consignee], hblAgent: P[S.parties.agent], handlingAgent: P[S.parties.agent],
      billingAgent: P[S.parties.agent], creditor: P.oneVendor, carrier: P.oneCarrier, etd: new Date(day.etd), eta: new Date(day.eta),
    });
    const role = (r: string) => saved.find((x) => x.party_role === r)?.partner_id;
    expect.soft(role('CUSTOMER')).toBe(S.customerCode);
    expect.soft(role('SHIPPER'), 'Shipper = SANME').toBe('SANVNSGN');
    expect.soft(role('CONSIGNEE'), 'Consignee = SANA TRADING').toBe('SANMNC');
    expect.soft(role('NOTIFY_PARTY'), 'Notify = Consignee').toBe('SANMNC');
    expect.soft(role('BILL_TO'), 'Bill-to = Customer').toBe(S.customerCode);
    expect.soft(role('HBL_AGENT'), 'HBL agent = EWL').toBe('EDGWORMNC');
    note('Parties', saved.map((x) => `${x.party_role}=${x.partner_id}`).join(', '));
  });

  await test.step('10. Freight Job: AR kế thừa 4 dòng phí theo sample, trạng thái WIP; có AP', async () => {
    const job = new FreightJobPage(ops);
    await job.open(docs['Freight Job']);
    const ar = await job.arRows(lines.length);
    expect.soft(ar.length, 'Số dòng AR').toBe(lines.length);
    for (const l of S.charges) {
      const r = ar.find((x) => x.charge === l.code);
      expect.soft(r, `AR thiếu dòng ${l.code}`).toBeTruthy();
      if (!r) continue;
      expect.soft(parseVn(r.unitPrice), `Đơn giá ${l.code}`).toBe(l.selling);
      expect.soft(parseVn(r.taxAmount), `VAT ${l.code}`).toBe(Math.round(l.selling * l.qty * l.tax / 100));
      expect.soft(r.status, `Trạng thái ${l.code}`).toBe('WIP');
    }
    const locals = ar.filter((r) => S.charges.some((l) => l.code === r.charge));
    const total = locals.reduce((s, r) => s + parseVn(r.total), 0);
    expect.soft(total, `Tổng 4 phí local gồm VAT phải bằng DN S00001197 (${vnd(S.expected.total)})`).toBe(S.expected.total);
    const fr = ar.find((x) => x.charge === S.freight.code);
    expect.soft(fr, 'AR thiếu dòng cước SEA_FREIGHT').toBeTruthy();
    if (fr) {
      expect.soft(fr.currency, 'Tiền tệ cước').toBe('USD');
      // Pricing làm tròn giá bán khi tính lại Margin (1.150 → 1.149,98): cho lệch tối đa 0,05 USD
      expect.soft(Math.abs(parseVn(fr.unitPrice) - S.freight.selling), `Cước bán ${fr.unitPrice} USD`).toBeLessThanOrEqual(0.05);
    }
    note('AR', ar.map((r) => `${r.charge} ${r.currency} ${r.total} ${r.status}`).join('; '));
    const ap = await job.apRows();
    expect.soft(ap.length, 'AP phải kế thừa dòng giá mua từ Order').toBe(lines.length);
    note('AP', `${ap.length} dòng`);
  });

  if (!process.env.SKIP_BILLABLE) await test.step('11. Mark Billable dòng phí AR (quy tắc 04/12: thay cho Lock/Unlock) → WIP → Billable', async () => {
    const job = new FreightJobPage(ops);
    await job.open(docs['Freight Job']);
    const n = await job.markBillable(docs['Freight Job']);
    expect(n, 'Số dòng AR được Mark Billable').toBe(lines.length);
    await job.open(docs['Freight Job']);
    const after = await job.arRows(lines.length);
    expect(after.map((r) => r.status), 'Mọi dòng AR chuyển Billable').toEqual(after.map(() => 'Billable'));
    note('AR sau Mark Billable', after.map((r) => `${r.charge}=${r.status}`).join(', '));
  });

  console.log(`${S.id} số chứng từ:`, JSON.stringify(docs));
});
}
