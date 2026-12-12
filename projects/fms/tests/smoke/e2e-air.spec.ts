import { test, expect } from '@fixtures';
import { InquiryCreatePage, CargoAcceptancePage, ManualReviewingPage, InquirySearchPage } from '@pages/fms/InquiryPages';
import { QuotationPage } from '@pages/fms/QuotationPage';
import { OrderPages, BookingConfirmPages } from '@pages/fms/BookingPages';
import { ShipmentPage, FreightJobPage } from '@pages/fms/ShipmentJobPages';
import { dates, SMOKE_PREFIX } from '@data/smoke-e2e';
import { AIR_SAMPLES } from '@data/e2e-samples';

/**
 * E2E Air dạng kịch bản bảng (P1):
 * Inquiry (Air) → kiểm Cargo Acceptance (/sale-management/cargo-acceptance) → Manual Reviewing Accept
 * → Quotation → Order → Booking Confirm → Convert to Shipment → Freight Job.
 *
 * Các dòng chưa đủ chi tiết phí/partner (`readyToRun: false`) được test.skip kèm lý do, không đoán dữ liệu.
 */
for (const S of AIR_SAMPLES) {
  test(`${S.id} Luồng Air: ${S.sample}`, { tag: ['@smoke', '@e2e', '@air'] }, async ({ as }) => {
    test.skip(!S.readyToRun, S.pendingNote ?? 'Chưa đủ dữ liệu chi tiết để chạy tự động');
    test.setTimeout(20 * 60_000);

    const day = dates();
    const tag = `${SMOKE_PREFIX}_AIR_${day.crd.replace(/-/g, '')}`;
    const admin = await as('test1');
    const sales = await as('sales');
    const ops = await as('ops');

    let inqCode = '';
    let quoteCode = '';
    let orderCode = '';
    let bcNo = '';
    let shipmentNo = '';

    await test.step('0. Kiểm tra cấu hình rule Air ở Cargo Acceptance', async () => {
      await new CargoAcceptancePage(admin).expectAirRuleConfigured();
    });

    await test.step(`1. Sales tạo Inquiry Air ${S.origin} → ${S.destination}`, async () => {
      const inq = await new InquiryCreatePage(sales).create({
        transportMode: 'Air',
        customerCode: S.customerCode,
        salesOwner: 'sale01',
        remark: `${tag} - ${S.sample}`,
        commodityType: S.commodityType,
        commodity: `${tag}_${S.commodity}`,
        quantity: S.packages,
        grossWeightKg: S.grossWeightKg,
        volumeCbm: S.volumeCbm,
        shippingType: S.shippingType,
        origin: S.origin,
        destination: S.destination,
      });
      expect(inq.status).toBe('NEW');
      inqCode = inq.code;
    });

    await test.step('2. Manual Reviewing (sau bước kiểm Cargo Acceptance) → Accept', async () => {
      const rv = new ManualReviewingPage(ops);
      await rv.open(inqCode);
      const res = await rv.accept(`${tag} - Accept Air Inquiry`);
      expect(res.inquiryStatus).toBe('ACCEPTED');
    });

    await test.step('3. Tạo Quotation từ Inquiry Air → Costing → Pricing → Accept', async () => {
      const search = new InquirySearchPage(sales);
      await search.open();
      const q = await search.createQuotation(inqCode, /^Air/);
      quoteCode = q.code;
      const quote = new QuotationPage(admin);
      await quote.openEdit(quoteCode);
      await quote.fillCosting(S.charges, S.origin, S.destination, S.shippingType);
      await quote.fillPricing(S.charges);
      await quote.markAsSent();
      const acc = await quote.recordResponse('Accept', `${tag} - khách Accept Air Quotation`);
      expect(acc.quotation_status).toBe('ACCEPTED');
    });

    await test.step('4. Order → BC → Shipment → Freight Job Air', async () => {
      const o = await new OrderPages(admin).createFromQuotation(new Date(day.crd), {
        etd: new Date(day.etd),
        eta: new Date(day.eta),
        carrierSearch: S.carrierSearch,
        carrierName: S.carrierName,
      });
      orderCode = o.code;
      await new OrderPages(ops).receive(orderCode);
      const bc = new BookingConfirmPages(ops);
      const created = await bc.createFromOrder(orderCode, {
        etd: new Date(day.etd),
        eta: new Date(day.eta),
        carrierSearch: S.carrierSearch,
        carrierName: S.carrierName,
      });
      bcNo = created.bcNo;
      await bc.confirm(bcNo);
      const s = await bc.convertToShipment(bcNo);
      shipmentNo = s.shipmentNo;
      const jobs = await new ShipmentPage(ops).jobs();
      const airJob = jobs.find((j) => /AIR/i.test(j.text));
      expect(airJob, `Shipment ${shipmentNo} phải sinh Freight Job Air`).toBeTruthy();
      if (airJob) {
        const jobPage = new FreightJobPage(ops);
        await jobPage.open(airJob.code);
        const b = await jobPage.binding();
        expect.soft(b.shipping_type).toBe('AIR');
      }
    });
  });
}
