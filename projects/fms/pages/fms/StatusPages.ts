import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Kiểm chuyển trạng thái Task / Event / Milestone (Shipment), Job, Consol.
 * Khảo sát trên TEST 04/12/2026 (operator01). Thao tác qua giao diện, đọc kết quả qua API của app
 * (cùng token trong localStorage của phiên đã đăng nhập) để so chính xác trạng thái lưu trên máy chủ.
 *
 * API đã thấy:
 * - search-process/shipment/{general/view, task/list, event/list, milestone/list, job/list}
 * - action-process/shipment/{task/update, event/update, general/cancel}
 * - search-process/freight-job/detail
 * - search-process/consol/general/{search, detail}; action-process/consol/general/{lock, unlock, delete (= Close Consol)}
 */
export class AppApi {
  constructor(readonly page: Page) {}

  private base?: string;
  private token?: string;

  /**
   * Lấy địa chỉ API và token từ trang (một lần). Chờ trang đã gọi /sloop-admin/ (ngay sau goto thì chưa có).
   * Sau đó gọi API bằng APIRequestContext, không qua renderer: trang có treo (tab Tasks/Execution, 04/12) vẫn đọc được.
   */
  async init() {
    if (this.base) return;
    await expect.poll(() => this.page.evaluate(() => performance.getEntriesByType('resource').some((e) => e.name.includes('/sloop-admin/'))),
      { message: 'Trang chưa gọi API /sloop-admin/', timeout: 30_000 }).toBe(true);
    const r = await this.page.evaluate(() => ({
      base: performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes('/sloop-admin/'))!.split('/sloop-admin/')[0],
      token: localStorage.getItem('accessToken') ?? '',
    }));
    this.base = r.base;
    this.token = r.token;
  }

  /** Gọi API của app (POST JSON). Không ghi token ra log */
  async post<T = any>(path: string, body: unknown): Promise<{ status: number; code?: string; message?: any; data: T }> {
    await this.init();
    const r = await this.page.context().request.post(`${this.base}/sloop-admin/${path}`, {
      headers: { Authorization: 'Bearer ' + this.token, 'Content-Type': 'application/json', Accept: 'application/json' },
      data: body,
    });
    const j = await r.json().catch(() => null);
    return { status: r.status(), code: j?.code, message: j?.message ?? j?.errorMessage, data: j?.response_data };
  }

  async shipment(id: number) {
    const g = (await this.post('search-process/shipment/general/view', { shipment_id: id })).data.general;
    return g as { shipment_id: number; shipment_code: string; shipment_status: string; current_stage: string; cancelled_by: string | null };
  }
  async tasks(id: number) {
    return (await this.post('search-process/shipment/task/list', { shipment_id: id })).data.tasks as
      { job_task_id: number; task_code: string; job_code: string; deadline: string; created_at?: string; task_status: string }[];
  }
  async events(id: number) {
    return (await this.post('search-process/shipment/event/list', { shipment_id: id })).data.events as
      { job_event_id: number; event_code: string; event_name: string; milestone_code: string; is_primary: string; event_status: string; event_date: string | null; version_num: number }[];
  }
  async milestones(id: number, code: string) {
    return (await this.post('search-process/shipment/milestone/list', { shipment_id: id, shipment_code: code })).data.milestones as
      { milestone_code: string; milestone_name: string; milestone_status: string; event_date: string | null }[];
  }
  async shipmentJobs(id: number) {
    return (await this.post('search-process/shipment/job/list', { shipment_id: id })).data.jobs as
      { job_id: number; job_code: string; job_status: string; current_stage: string; linked: string | null }[];
  }
  async job(jobId: number) {
    const d = (await this.post('search-process/freight-job/detail', { job_id: jobId })).data;
    return { job_status: d.job_status as string, current_milestone: d.general?.current_milestone as string | null, atd: d.general?.atd as string | null, ata: d.general?.ata as string | null };
  }
  async updateTask(shipmentId: number, shipmentCode: string, t: { job_task_id: number; deadline: string }, status: 'PENDING' | 'COMPLETED', user = 'operator01') {
    return this.post('action-process/shipment/task/update', {
      shipment_id: shipmentId, shipment_code: shipmentCode,
      task: { job_task_id: t.job_task_id, deadline: t.deadline, assign_user: user, task_status: status, task_remark: 'AUTO_STATUS' },
    });
  }
  async updateEvent(shipmentId: number, shipmentCode: string, ev: { job_event_id: number; event_name: string; version_num: number }, status: 'NEW' | 'PENDING' | 'COMPLETED', date: string | null) {
    return this.post('action-process/shipment/event/update', {
      shipment_id: shipmentId, shipment_code: shipmentCode,
      event: { job_event_id: ev.job_event_id, event_name: ev.event_name, remark: 'AUTO_STATUS', event_date: date, event_time: null, event_status: status, hub_code: null, version_num: ev.version_num },
    });
  }
  async consol(code: string) {
    const d = (await this.post('search-process/consol/general/detail', { consol_code: code })).data;
    return { status: d.general.consol_status as string, can_edit: d.can_edit as string, transport_ref: d.general.transport_ref as string | null };
  }
}

/** Màn Edit Shipment: tab Tasks và Execution */
export class ShipmentStatusPage {
  constructor(readonly page: Page) {}
  get panel(): Locator { return this.page.locator('[role=tabpanel][data-state=active]'); }
  get dialog(): Locator { return this.page.getByRole('dialog'); }

  async open(code: string) {
    await this.page.goto('/shipment-management/shipments/edit/' + code);
    await expect(this.page.getByRole('heading', { name: new RegExp('Shipment - ' + code), level: 1 })).toBeVisible();
  }

  /**
   * Mở tab. Lần chạy 04/12 trên máy Trinh (operator01, 1600x1000): bấm tab Tasks/Execution làm trang treo hẳn
   * (renderer không phản hồi > 2 phút). Đợi tối đa 20 giây rồi báo rõ thay vì treo tới hết timeout.
   */
  async tab(name: 'Tasks' | 'Execution') {
    await this.page.getByRole('tab', { name, exact: true }).click({ timeout: 20_000 })
      .catch((e) => { throw new Error(`Automation: bấm tab ${name} của Shipment làm trang treo khi chạy Playwright (mở tay không treo, 05/12). ${String(e).split('\n')[0]}`); });
    await expect(this.panel.getByRole('button', { name: 'Edit', exact: true }).first()).toBeVisible();
  }

  /** Mở Edit của dòng có mã (task code hoặc event code) ở trang đang hiện của lưới */
  async editRow(code: string) {
    const row = this.panel.getByRole('row').filter({ hasText: code }).first();
    await row.getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(this.dialog).toBeVisible();
  }

  /** Các lựa chọn trạng thái trong hộp thoại Edit Task / Edit Event */
  async statusOptions(): Promise<string[]> {
    const names = await this.dialog.getByRole('button').allInnerTexts();
    return names.map((x) => x.trim()).filter((x) => /^[A-Z_]+$/.test(x));
  }

  /** Chọn trạng thái rồi Save, chờ toast */
  async setStatus(status: string, toast: RegExp) {
    await this.dialog.getByRole('button', { name: status, exact: true }).click();
    await this.dialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(this.page.locator('[data-sonner-toast]').filter({ hasText: toast }).last()).toBeVisible();
  }
}

/** Màn Consol Management: Lock / Unlock / Close Consol theo dòng chọn */
export class ConsolListPage {
  constructor(readonly page: Page) {}
  readonly actions = ['Generate SI', 'Submit SI', 'Lock', 'Unlock', 'Edit Consol', 'Close Consol'] as const;

  private async search() {
    const resp = this.page.waitForResponse((r) => r.url().includes('/consol/general/search'));
    await this.page.locator('main').getByRole('button', { name: 'Search', exact: true }).click();
    await resp;
    await this.page.waitForTimeout(500); // lưới vẽ lại sau khi nhận kết quả
  }

  async open() {
    await this.page.goto('/freight/consol');
    await this.search();
  }

  /** Chọn đúng một dòng Consol (lọc theo mã) */
  async select(code: string) {
    const main = this.page.locator('main');
    await main.getByText('Consol No', { exact: true }).first().locator('xpath=ancestor::div[1]').locator('input').fill(code);
    await this.search();
    const row = main.getByRole('row').filter({ hasText: code });
    await expect(row).toHaveCount(1);
    // Lưới có thể nạp lại sau cú bấm đầu và mất chọn: bấm lại tới khi giữ được trạng thái checked
    await expect(async () => {
      const cb = row.getByRole('checkbox');
      if ((await cb.getAttribute('data-state')) !== 'checked') await cb.click();
      await this.page.waitForTimeout(500);
      await expect(cb).toHaveAttribute('data-state', 'checked', { timeout: 1_000 });
    }).toPass({ timeout: 20_000 });
    return row;
  }

  /** Bật/tắt của các nút thao tác với dòng đang chọn */
  async enabledActions(): Promise<Record<string, boolean>> {
    const out: Record<string, boolean> = {};
    for (const n of this.actions) out[n] = await this.page.locator('main').getByRole('button', { name: n, exact: true }).isEnabled();
    return out;
  }

  /** Bấm nút, xác nhận hộp thoại, chờ toast */
  async act(name: 'Lock' | 'Unlock' | 'Close Consol', toast: RegExp) {
    await this.page.locator('main').getByRole('button', { name, exact: true }).click();
    const dlg = this.page.getByRole('alertdialog').or(this.page.getByRole('dialog')).first();
    await expect(dlg).toBeVisible();
    await dlg.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(this.page.locator('[data-sonner-toast]').filter({ hasText: toast }).last()).toBeVisible();
  }
}
