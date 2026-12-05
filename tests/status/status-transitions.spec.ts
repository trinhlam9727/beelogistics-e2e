import { test, expect } from '@fixtures';
import { AppApi, ShipmentStatusPage, ConsolListPage } from '@pages/fms/StatusPages';

/**
 * Chuyển trạng thái Task / Event-Milestone / Job / Shipment / Consol (release 08/12).
 * Ma trận và kết quả lần chạy tay 04/12: docs/qa-release-0812/ma-tran-chuyen-trang-thai.md
 *
 * Dữ liệu: chỉ dùng bản ghi AUTO_ / AUTO_SMOKE trên TEST (Trinh duyệt 04/12). Mặc định:
 *   STATUS_SHIPMENT=SHP_2612_0017 (id 66, Job SEA-2612-0021 id 150)   – Task, Event, Milestone (đảo lại được)
 *   STATUS_CONSOL=CSL_2612_0006                                        – Lock ⇄ Unlock (đảo lại được)
 * Bước không đảo lại được chỉ chạy khi truyền mã dùng một lần:
 *   STATUS_CLOSE_CONSOL=<CSL_ DRAFT AUTO_>     – Close Consol
 *   STATUS_CANCEL_SHIPMENT=<id:SHP_ AUTO_>      – Cancel Shipment, ví dụ 79:SHP_2612_0030
 * Chạy: npx playwright test tests/status --project=chromium --no-deps --workers=1
 * (các test dùng chung SHP_2612_0017 và CSL_2612_0006 nên chạy một worker; mỗi test độc lập, một test đỏ không chặn test sau)
 *
 * Test đỏ khi app lệch quy tắc nghiệp vụ; mã lỗi ghi trong thông báo expect (docs/bugs/2026-12-04-status-transitions.md).
 */
const SHP = { id: Number(process.env.STATUS_SHIPMENT_ID ?? 66), code: process.env.STATUS_SHIPMENT ?? 'SHP_2612_0017', jobId: Number(process.env.STATUS_JOB_ID ?? 150) };
const CONSOL = process.env.STATUS_CONSOL ?? 'CSL_2612_0006';
const today = () => new Date().toISOString().slice(0, 10);

test.describe.configure({ mode: 'default' });

test.describe('Task (Pending ⇄ Completed)', { tag: ['@status', '@task'] }, () => {
  // Playwright bấm tab Tasks/Execution làm trang treo, Trinh mở tay thì không (05/12): tạm fixme, kiểm qua API ở ST-TSK-02A / ST-EVT-01A
  test.fixme('ST-TSK-01..03 Task chỉ có PENDING/COMPLETED, đổi hai chiều, deadline = ngày tạo + 2', async ({ as }) => {
    const page = await as('ops');
    const api = new AppApi(page);
    const ui = new ShipmentStatusPage(page);
    await ui.open(SHP.code);
    await ui.tab('Tasks');

    const task = (await api.tasks(SHP.id))[0];
    expect(task, 'Shipment phải có Task sinh từ Job').toBeTruthy();
    // BR-JOB-09: deadline = ngày tạo + 2 (so theo ngày)
    if (task.created_at) {
      const created = new Date(task.created_at.slice(0, 10));
      created.setDate(created.getDate() + 2);
      expect(task.deadline.slice(0, 10), 'BR-JOB-09 deadline = ngày tạo + 2').toBe(created.toISOString().slice(0, 10));
    }

    await ui.editRow(task.task_code);
    expect(await ui.statusOptions(), 'BR-JOB-09 Task chỉ Pending/Completed').toEqual(['PENDING', 'COMPLETED']);
    const from = task.task_status;
    const to = from === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    await ui.setStatus(to, /Task updated successfully/);
    expect((await api.tasks(SHP.id)).find((t) => t.job_task_id === task.job_task_id)?.task_status).toBe(to);

    // Đảo lại để dữ liệu về như cũ
    await ui.editRow(task.task_code);
    await ui.setStatus(from, /Task updated successfully/);
    expect((await api.tasks(SHP.id)).find((t) => t.job_task_id === task.job_task_id)?.task_status).toBe(from);
  });
});

test.describe('Task qua API (không cần mở tab)', { tag: ['@status', '@task'] }, () => {
  test('ST-TSK-02A..03A Task PENDING ⇄ COMPLETED qua API task/update', async ({ as }) => {
    const page = await as('ops');
    const api = new AppApi(page);
    await new ShipmentStatusPage(page).open(SHP.code);
    const task = (await api.tasks(SHP.id))[1];
    const from = task.task_status as 'PENDING' | 'COMPLETED';
    const to = from === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    expect((await api.updateTask(SHP.id, SHP.code, task, to)).code).toBe('success');
    expect((await api.tasks(SHP.id)).find((t) => t.job_task_id === task.job_task_id)?.task_status).toBe(to);
    expect((await api.updateTask(SHP.id, SHP.code, task, from)).code).toBe('success');
    expect((await api.tasks(SHP.id)).find((t) => t.job_task_id === task.job_task_id)?.task_status).toBe(from);
  });
});

test.describe('Event và Milestone của Shipment', { tag: ['@status', '@event'] }, () => {
  test.fixme('ST-EVT-01..03 Event NEW → PENDING → COMPLETED → NEW, milestone chính đi theo event', async ({ as }) => {
    const page = await as('ops');
    const api = new AppApi(page);
    const ui = new ShipmentStatusPage(page);
    await ui.open(SHP.code);
    await ui.tab('Execution');

    const ev = (await api.events(SHP.id)).find((e) => e.event_code === 'EVENT_1019')!; // Booking confirmed, primary
    expect(ev.is_primary).toBe('Y');
    await ui.editRow('EVENT_1019');
    expect(await ui.statusOptions()).toEqual(['NEW', 'PENDING', 'COMPLETED']);
    await ui.page.keyboard.press('Escape');

    for (const s of ['PENDING', 'COMPLETED', 'NEW'] as const) {
      await ui.editRow('EVENT_1019');
      await ui.setStatus(s, /Event updated successfully/);
      const now = (await api.events(SHP.id)).find((e) => e.job_event_id === ev.job_event_id)!;
      expect(now.event_status, `Event → ${s}`).toBe(s);
      const ms = (await api.milestones(SHP.id, SHP.code)).find((m) => m.milestone_code === 'EVENT_1019')!;
      expect(ms.milestone_status, `Milestone Booking confirmed theo event → ${s}`).toBe(s);
    }
  });

  test('ST-EVT-01A..03A Event NEW → PENDING → COMPLETED → NEW qua API, milestone đi theo', async ({ as }) => {
    const page = await as('ops');
    const api = new AppApi(page);
    await new ShipmentStatusPage(page).open(SHP.code);
    for (const s of ['PENDING', 'COMPLETED', 'NEW'] as const) {
      const ev = (await api.events(SHP.id)).find((e) => e.event_code === 'EVENT_1019')!;
      expect((await api.updateEvent(SHP.id, SHP.code, ev, s, s === 'COMPLETED' ? today() : null)).code).toBe('success');
      expect((await api.events(SHP.id)).find((e) => e.job_event_id === ev.job_event_id)!.event_status).toBe(s);
      expect((await api.milestones(SHP.id, SHP.code)).find((m) => m.milestone_code === 'EVENT_1019')!.milestone_status, `Milestone theo event → ${s}`).toBe(s);
    }
  });

  test('ST-EVT-04 Hoàn thành event không có Event date phải bị chặn', async ({ as }) => {
    const page = await as('ops');
    const api = new AppApi(page);
    await new ShipmentStatusPage(page).open(SHP.code);
    const ev = (await api.events(SHP.id)).find((e) => e.event_code === 'EVENT_1022')!; // Export customs clearance, phụ
    const r = await api.updateEvent(SHP.id, SHP.code, ev, 'COMPLETED', null);
    const after = (await api.events(SHP.id)).find((e) => e.job_event_id === ev.job_event_id)!;
    await api.updateEvent(SHP.id, SHP.code, after, 'NEW', null); // trả lại
    expect(r.code, 'BUG-STS-05: COMPLETED không có ngày thực tế vẫn lưu được').toBe('error');
  });

  test('ST-EVT-05 Đưa event COMPLETED về NEW thì xóa Event date', async ({ as }) => {
    const page = await as('ops');
    const api = new AppApi(page);
    await new ShipmentStatusPage(page).open(SHP.code);
    let ev = (await api.events(SHP.id)).find((e) => e.event_code === 'EVENT_1023')!; // Draft b/l sent, phụ
    await api.updateEvent(SHP.id, SHP.code, ev, 'COMPLETED', today());
    ev = (await api.events(SHP.id)).find((e) => e.job_event_id === ev.job_event_id)!;
    await api.updateEvent(SHP.id, SHP.code, ev, 'NEW', null);
    ev = (await api.events(SHP.id)).find((e) => e.job_event_id === ev.job_event_id)!;
    expect(ev.event_status).toBe('NEW');
    expect(ev.event_date, 'BUG-STS-06: về NEW vẫn giữ Event date cũ').toBeNull();
  });
});

test.describe('Shipment và Job do hệ thống cập nhật theo milestone', { tag: ['@status', '@shipment', '@job'] }, () => {
  test('ST-SHP-01..03 Hoàn thành milestone thì Job (ATD/ATA, milestone) và Shipment (stage) đổi theo', async ({ as }) => {
    const page = await as('ops');
    const api = new AppApi(page);
    await new ShipmentStatusPage(page).open(SHP.code);
    const evs = await api.events(SHP.id);
    const primary = evs.filter((e) => e.is_primary === 'Y');
    for (const e of primary) if (e.event_status !== 'COMPLETED') await api.updateEvent(SHP.id, SHP.code, e, 'COMPLETED', today());

    const ms = await api.milestones(SHP.id, SHP.code);
    expect(ms.every((m) => m.milestone_status === 'COMPLETED'), 'Mọi milestone chính phải COMPLETED').toBe(true);

    const job = await api.job(SHP.jobId);
    const shp = await api.shipment(SHP.id);
    expect.soft(job.atd, 'BUG-STS-03: Departure from POL hoàn thành nhưng ATD của Job trống').not.toBeNull();
    expect.soft(job.ata, 'BUG-STS-03: Arrival at POD hoàn thành nhưng ATA của Job trống').not.toBeNull();
    expect.soft(job.current_milestone, 'BUG-STS-02: Current milestone của Job kẹt ở MS_EXECUTING').toBe('MS_DELIVERED');
    expect.soft(job.job_status, 'BUG-STS-02: Job vẫn NEW sau khi giao hàng').not.toBe('NEW');
    expect.soft(shp.current_stage, 'BUG-STS-02: Shipment vẫn ở stage CREATED sau khi hoàn thành mọi milestone').not.toBe('CREATED');

    // Dọn: trả các event chính về NEW (ngày còn giữ do BUG-STS-06)
    for (const e of (await api.events(SHP.id)).filter((x) => x.is_primary === 'Y')) await api.updateEvent(SHP.id, SHP.code, e, 'NEW', null);
  });

  test('ST-JOB-01..03 Job có thao tác Close, Reopen, Cancel (BR vòng đời Job)', async ({ as }) => {
    const page = await as('ops');
    await page.goto('/freight/freight-job/' + SHP.jobId);
    await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
    const names = (await page.locator('main').getByRole('button').allInnerTexts()).map((x) => x.trim());
    for (const action of ['Close', 'Cancel']) {
      expect.soft(names.some((n) => new RegExp(`^${action}( Job)?$`, 'i').test(n)), `BUG-STS-04: màn Freight Job không có nút ${action} Job`).toBe(true);
    }
  });
});

test.describe('Consol (Draft → Lock → Close)', { tag: ['@status', '@consol'] }, () => {
  test('ST-CSL-01..04 Lock / Unlock và nút được bật theo trạng thái', async ({ as }) => {
    const page = await as('ops');
    const api = new AppApi(page);
    const list = new ConsolListPage(page);
    await list.open();
    let st = (await api.consol(CONSOL)).status;
    expect(['DRAFT', 'LOCKED'], `${CONSOL} phải ở DRAFT hoặc LOCKED`).toContain(st);

    // Đưa về DRAFT trước
    if (st === 'LOCKED') { await list.select(CONSOL); await list.act('Unlock', /Unlock consol successful/i); }
    await list.select(CONSOL);
    const draft = await list.enabledActions();
    expect(draft.Lock).toBe(true);
    expect(draft.Unlock).toBe(false);
    expect.soft(draft['Close Consol'], 'BUG-STS-01: Close được bật khi Consol còn DRAFT (BR-CSL-03 Draft → Lock → Close)').toBe(false);

    await list.act('Lock', /Lock consol successful/);
    expect((await api.consol(CONSOL)).status).toBe('LOCKED');
    await list.select(CONSOL);
    const locked = await list.enabledActions();
    expect(locked.Lock).toBe(false);
    expect(locked.Unlock).toBe(true);
    expect(locked['Edit Consol']).toBe(false);
    expect.soft(locked['Close Consol'], 'BUG-STS-01: Consol LOCKED không Close được').toBe(true);

    // Lock lần hai bị máy chủ chặn
    const twice = await api.post('action-process/consol/general/lock', { consol_code: CONSOL });
    expect(twice.code).toBe('error');
    expect(JSON.stringify(twice.message)).toContain('INVALID_STATUS');
  });

  test('ST-CSL-05 Consol LOCKED không sửa được (kể cả mở thẳng URL Edit)', async ({ as }) => {
    const page = await as('ops');
    const api = new AppApi(page);
    await page.goto('/freight/consol/edit/' + CONSOL);
    await expect(page.getByRole('button', { name: 'Update Consol' })).toBeVisible();
    if ((await api.consol(CONSOL)).status === 'DRAFT') {
      expect((await api.post('action-process/consol/general/lock', { consol_code: CONSOL })).code).toBe('success');
      await page.reload();
      await expect(page.getByRole('button', { name: 'Update Consol' })).toBeVisible();
    }
    expect((await api.consol(CONSOL)).status).toBe('LOCKED');
    const marker = `AUTO_LOCK_${Date.now()}`;
    const before = (await api.consol(CONSOL)).transport_ref;
    const field = page.getByRole('textbox', { name: 'Vessel/Voyage No' });
    const editable = await field.isEditable();
    if (editable) {
      await field.fill(marker);
      await page.getByRole('button', { name: 'Update Consol' }).click();
      await page.waitForTimeout(2_000);
    }
    const saved = (await api.consol(CONSOL)).transport_ref;
    // Dọn: nếu app lưu được marker (BUG-STS-07) thì trả Vessel/Voyage cũ, rồi Unlock về DRAFT
    if (saved === marker) {
      await page.reload();
      await field.fill(before ?? '');
      await page.getByRole('button', { name: 'Update Consol' }).click();
      await page.waitForTimeout(2_000);
    }
    await api.post('action-process/consol/general/unlock', { consol_code: CONSOL });
    expect.soft(editable, 'BUG-STS-07: Consol LOCKED vẫn mở form Edit cho sửa').toBe(false);
    expect(saved, 'BUG-STS-07: Consol LOCKED vẫn lưu được thay đổi').not.toBe(marker);
  });

  test('ST-CSL-06..07 Close Consol: chỉ từ LOCKED, sau Close không Lock/Unlock/sửa được', async ({ as }) => {
    const code = process.env.STATUS_CLOSE_CONSOL;
    test.skip(!code, 'Cần STATUS_CLOSE_CONSOL=<Consol DRAFT AUTO_ dùng một lần> (Close không đảo lại được)');
    const page = await as('ops');
    const api = new AppApi(page);
    const list = new ConsolListPage(page);
    await list.open();
    if ((await api.consol(code!)).status === 'DRAFT') { await list.select(code!); await list.act('Lock', /Lock consol successful/); }
    await list.select(code!);
    expect((await list.enabledActions())['Close Consol'], 'BUG-STS-01: Consol LOCKED không Close được').toBe(true);
    await list.act('Close Consol', /Close consol successful/);
    expect((await api.consol(code!)).status).toBe('CLOSED');
    for (const p of ['lock', 'unlock']) {
      const r = await api.post(`action-process/consol/general/${p}`, { consol_code: code });
      expect(r.code, `${p} Consol CLOSED phải bị chặn`).toBe('error');
    }
  });
});

test.describe('Cancel Shipment', { tag: ['@status', '@shipment'] }, () => {
  test('ST-SHP-04..06 Cancel bắt buộc lý do, Job tự detach, không hủy lần hai', async ({ as }) => {
    const arg = process.env.STATUS_CANCEL_SHIPMENT;
    test.skip(!arg, 'Cần STATUS_CANCEL_SHIPMENT=<id:SHP_ AUTO_ dùng một lần> (Cancel không đảo lại được)');
    const [idText, code] = arg!.split(':');
    const id = Number(idText);
    const page = await as('ops');
    const api = new AppApi(page);
    await page.goto('/shipment-management/shipments');
    await api.init();
    const card = page.locator('main').locator('div').filter({ hasText: code }).filter({ has: page.getByRole('button', { name: 'Action' }) }).last();
    await card.getByRole('button', { name: 'Action' }).click();
    await page.getByRole('menuitem', { name: 'Cancel', exact: true }).click();
    const dlg = page.getByRole('dialog');
    await expect(dlg).toContainText('All attached Jobs will be automatically detached');
    await expect(dlg.getByRole('button', { name: 'Confirm Cancel' }), 'Phải nhập lý do mới hủy được').toBeDisabled();
    await dlg.getByPlaceholder('Enter cancel reason').fill('AUTO_STATUS cancel test');
    await dlg.getByRole('button', { name: 'Confirm Cancel' }).click();
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Shipment cancelled successfully' }).last()).toBeVisible();

    const shp = await api.shipment(id);
    expect(shp.shipment_status).toBe('CANCELLED');
    expect(shp.current_stage).toBe('CLOSED');
    const again = await api.post('action-process/shipment/general/cancel', { shipment_id: id, cancel_reason: 'AUTO_STATUS twice' });
    expect(JSON.stringify(again.message)).toContain('SHIPMENT-ALREADY-CANCELLED');
    const jobs = await api.shipmentJobs(id);
    expect.soft(jobs.length, 'BUG-STS-08: hộp thoại báo tự detach Job nhưng Job vẫn gắn với Shipment đã hủy').toBe(0);
  });
});
