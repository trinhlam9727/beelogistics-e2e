import { expect, type Page } from '@playwright/test';
import { InquiryCreatePage, ManualReviewingPage, InquirySearchPage, type InquiryInput } from './InquiryPages';
import { QuotationPage } from './QuotationPage';
import { OrderPages } from './BookingPages';
import type { ChargeLine } from '@data/smoke-e2e';

/**
 * Chuỗi dùng lại giữa các smoke: Inquiry → Reviewing Accept → Quotation → Costing → Pricing
 * → Mark as Sent → khách Accept → Create Order (SUBMITTED) → Ops Receive (READY).
 * Mỗi bước kiểm trạng thái; trả các số chứng từ. `log(k, v)` để ghi annotation.
 */
export async function inquiryToReadyOrder(
  pages: { sales: Page; ops: Page; pricer: Page },
  d: { inquiry: InquiryInput; lines: ChargeLine[]; tag: string; crd: Date; etd: Date; eta: Date },
  log: (k: string, v: string) => void,
): Promise<{ inquiry: string; quotation: string; order: string }> {
  const create = new InquiryCreatePage(pages.sales);
  await create.open();
  const inq = await create.create(d.inquiry);
  expect(inq.status).toBe('NEW');
  log('Inquiry', inq.code);

  const rv = new ManualReviewingPage(pages.ops);
  await rv.open(inq.code);
  expect((await rv.accept(`${d.tag} - Accept cho smoke E2E`)).inquiryStatus).toBe('ACCEPTED');

  const search = new InquirySearchPage(pages.sales);
  await search.open();
  const q = await search.createQuotation(inq.code);
  expect(q.status).toBe('DRAFT');
  log('Quotation', q.code);

  const quote = new QuotationPage(pages.pricer);
  await quote.openEdit(q.code);
  expect((await quote.fillCosting(d.lines, d.inquiry.origin, d.inquiry.destination, d.inquiry.shippingType)).quotation_status).toBe('PRICING_PREPARE');
  const pr = await quote.fillPricing(d.lines);
  expect(pr.quotation_status).toBe('QUOTING');
  expect((await quote.markAsSent()).quotation_status).toBe('NEGOTIATION');
  expect((await quote.recordResponse('Accept', `${d.tag} - khách đồng ý báo giá`)).quotation_status).toBe('ACCEPTED');

  const o = await new OrderPages(pages.pricer).createFromQuotation(d.crd, { etd: d.etd, eta: d.eta });
  expect(o.status).toBe('SUBMITTED');
  log('Order', o.code);
  expect((await new OrderPages(pages.ops).receive(o.code)).status).toBe('READY');
  return { inquiry: inq.code, quotation: q.code, order: o.code };
}
