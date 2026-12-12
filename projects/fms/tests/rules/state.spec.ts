import { expect, test } from '@fixtures';
import { InquiryCreatePage, InquirySearchPage, ManualReviewingPage } from '@pages/fms/InquiryPages';
import { AppApi, ConsolListPage, ShipmentStatusPage } from '@pages/fms/StatusPages';
import { checkConsolBatchCancelCapability } from '../../actions/booking/split-merge';
import { loadRulesSync } from '../../runner/rules/sync';

/**
 * Spec động kiểm tra Ma trận Trạng thái, Cascade Order/BC và Inquiry↔Quotation (GĐ2.3–2.5).
 * Nguồn: rules/state-machine.xlsx
 */
const rules = loadRulesSync();

const SHP = {
  id: Number(process.env.STATUS_SHIPMENT_ID ?? 66),
  code: process.env.STATUS_SHIPMENT ?? 'SHP_2612_0017',
  jobId: Number(process.env.STATUS_JOB_ID ?? 150),
};
const CONSOL = process.env.STATUS_CONSOL ?? 'CSL_2612_0006';
const today = () => new Date().toISOString().slice(0, 10);

function markKnownBug(bugId: string, reason: string) {
  if (!bugId) return;
  test.info().annotations.push({ type: 'BugID', description: bugId });
  test.fail(true, `Bug đã ghi nhận (${bugId}): ${reason}`);
}

test.describe('Rules Matrix: Status Transitions (GĐ2.3)', { tag: ['@rules', '@state', '@status'] }, () => {
  for (const r of rules.statusTransitions) {
    test(`${r.id} [${r.entity}] ${r.from} → ${r.action}`, async ({ as }) => {
      test.skip(!r.auto, `${r.id}: outcome=${r.outcome0412} (Auto = No)`);

      if (r.id === 'ST-TSK-02' || r.id === 'ST-TSK-03') {
        markKnownBug(r.bugId, r.expected);
        const page = await as('ops');
        const api = new AppApi(page);
        await new ShipmentStatusPage(page).open(SHP.code);
        const task = (await api.tasks(SHP.id))[0];
        expect(task, 'Shipment phải có Task').toBeTruthy();
        const from = task.task_status as 'PENDING' | 'COMPLETED';
        const to = from === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
        expect((await api.updateTask(SHP.id, SHP.code, task, to)).code).toBe('success');
        expect((await api.updateTask(SHP.id, SHP.code, task, from)).code).toBe('success');
        return;
      }

      if (r.id === 'ST-EVT-01' || r.id === 'ST-EVT-02' || r.id === 'ST-EVT-03') {
        markKnownBug(r.bugId, r.expected);
        const page = await as('ops');
        const api = new AppApi(page);
        await new ShipmentStatusPage(page).open(SHP.code);
        const ev = (await api.events(SHP.id)).find((e) => e.event_code === 'EVENT_1019')!;
        expect((await api.updateEvent(SHP.id, SHP.code, ev, 'COMPLETED', today())).code).toBe('success');
        const back = (await api.events(SHP.id)).find((e) => e.job_event_id === ev.job_event_id)!;
        expect((await api.updateEvent(SHP.id, SHP.code, back, 'NEW', null)).code).toBe('success');
        return;
      }

      if (r.id === 'ST-EVT-05') {
        markKnownBug(r.bugId, r.expected);
        const page = await as('ops');
        const api = new AppApi(page);
        await new ShipmentStatusPage(page).open(SHP.code);
        let ev = (await api.events(SHP.id)).find((e) => e.event_code === 'EVENT_1023')!;
        await api.updateEvent(SHP.id, SHP.code, ev, 'COMPLETED', today());
        ev = (await api.events(SHP.id)).find((e) => e.job_event_id === ev.job_event_id)!;
        await api.updateEvent(SHP.id, SHP.code, ev, 'NEW', null);
        ev = (await api.events(SHP.id)).find((e) => e.job_event_id === ev.job_event_id)!;
        expect(ev.event_date, 'BUG-STS-06: về NEW phải xóa Event date').toBeNull();
        return;
      }

      if (r.id.startsWith('ST-JOB-')) {
        markKnownBug(r.bugId, r.expected);
        const page = await as('ops');
        await page.goto('/freight/freight-job/' + SHP.jobId);
        await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
        const names = (await page.locator('main').getByRole('button').allInnerTexts()).map((x) => x.trim());
        expect(names.some((n) => /^(Close|Cancel)( Job)?$/i.test(n)), 'BUG-STS-04: màn Job thiếu Close/Cancel').toBe(true);
        return;
      }

      if (r.id === 'ST-CSL-04' || r.id === 'ST-CSL-05' || r.id === 'ST-CSL-06' || r.id === 'ST-CSL-07' || r.id === 'ST-CSL-08') {
        if (r.id === 'ST-CSL-05' || r.id === 'ST-CSL-06' || r.id === 'ST-CSL-07') {
          test.skip(!process.env.STATUS_CLOSE_CONSOL, 'Cần STATUS_CLOSE_CONSOL=<Consol DRAFT AUTO_ dùng 1 lần>');
        }
        markKnownBug(r.bugId, r.expected);
        const page = await as('ops');
        const api = new AppApi(page);
        const list = new ConsolListPage(page);
        await list.open();
        const st = (await api.consol(CONSOL)).status;
        if (st === 'LOCKED') {
          await list.select(CONSOL);
          await list.act('Unlock', /Unlock consol successful/i);
        }
        await list.select(CONSOL);
        const draft = await list.enabledActions();
        expect(draft.Lock).toBe(true);
        expect(draft['Close Consol'], 'BUG-STS-01: không được Close từ DRAFT').toBe(false);
        return;
      }

      test.skip(true, `${r.id}: kiểm bằng suite chuyên biệt tests/status/status-transitions.spec.ts`);
    });
  }
});

test.describe('Rules Matrix: Order/BC & Batch Cascade (GĐ2.4)', { tag: ['@rules', '@state', '@cascade'] }, () => {
  for (const r of rules.orderBcCascade) {
    test(`${r.id} [${r.ruleRef}] ${r.object}: ${r.action} → ${r.cascadeExpected}`, async ({ as }) => {
      test.skip(!r.auto, `${r.id}: locator Split/Merge/Cancel Order chưa mở khóa trên UI (Auto = No)`);

      if (r.id === 'TC-CSC-006') {
        markKnownBug(r.bugId, r.cascadeExpected);
        const ops = await as('ops');
        const cap = await checkConsolBatchCancelCapability(ops);
        expect(cap.supported, cap.reason ?? 'Màn Consol Batch phải có nút Cancel').toBe(true);
        return;
      }

      test.skip(true, `${r.id}: chưa có mapping handler trực tiếp`);
    });
  }
});

test.describe('Rules Matrix: Inquiry ↔ Quotation Mapping (GĐ2.5)', { tag: ['@rules', '@state', '@iq'] }, () => {
  for (const r of rules.inquiryQuotation) {
    test(`${r.id} [Seq ${r.seq}] ${r.event} → ${r.expectedInquiry}`, async ({ as }) => {
      test.skip(!r.auto, `${r.id}: chờ chốt BA (${r.baId || 'Open'})`);

      if (r.seq === 1) {
        markKnownBug(r.bugId, r.appTodayInquiry);
        const sales = await as('sales');
        const ops = await as('ops');
        const create = new InquiryCreatePage(sales);
        await create.open();
        const inq = await create.create({
          customerCode: 'DANASGN',
          salesOwner: 'sale01',
          remark: `AUTO_IQ_RULE_${Date.now()}`,
          commodityType: 'Hàng thường (General)',
          commodity: 'AUTO_IQ_GARMENTS',
          quantity: 10,
          grossWeightKg: 100,
          volumeCbm: 1,
          shippingType: '(FCL) Full Container Load',
          origin: 'VNSGN',
          destination: 'GBSOU',
          container: '20GP',
          containerQty: 1,
        });
        const rv = new ManualReviewingPage(ops);
        await rv.open(inq.code);
        await rv.accept('AUTO_IQ accept');
        const search = new InquirySearchPage(sales);
        await search.open();
        await search.createQuotation(inq.code);
        await search.open();
        const rowText = (await (await search.find(inq.code)).innerText()).replace(/\s+/g, ' ');
        expect(rowText).toContain('Pricing Preparation');
        return;
      }

      test.skip(true, `${r.id}: kiểm trong chuỗi Quotation → Order → Shipment (tests/status/inquiry-quotation-mapping.spec.ts)`);
    });
  }
});
