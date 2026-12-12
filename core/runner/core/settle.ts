import type { Page, Request } from '@playwright/test';

const API_TYPES = new Set(['xhr', 'fetch']);

/**
 * Theo dõi các request dữ liệu (xhr, fetch) của trang để biết thao tác đã xử lý xong.
 * Dùng sau khi bấm nút hoặc mở màn hình, thay cho chờ cố định.
 *
 * Cách hoạt động: lấy mốc trước thao tác, sau thao tác chờ (tối đa `startWaitMs`) thấy có request mới,
 * rồi chờ tới khi không còn request nào đang chạy và yên lặng `quietMs`.
 * Nếu thao tác không gọi dữ liệu (chỉ đổi giao diện) thì chờ hết `startWaitMs` rồi đi tiếp.
 */
export class NetTracker {
  private inflight = 0;
  private started = 0;

  constructor(page: Page) {
    const isApi = (r: Request) => API_TYPES.has(r.resourceType());
    page.on('request', (r) => {
      if (isApi(r)) {
        this.inflight++;
        this.started++;
      }
    });
    const done = (r: Request) => {
      if (isApi(r)) this.inflight = Math.max(0, this.inflight - 1);
    };
    page.on('requestfinished', done);
    page.on('requestfailed', done);
  }

  mark(): number {
    return this.started;
  }

  async settle(since: number, opts: { startWaitMs?: number; quietMs?: number; timeoutMs?: number } = {}): Promise<void> {
    const startWait = opts.startWaitMs ?? 600;
    const quiet = opts.quietMs ?? 300;
    const timeout = opts.timeoutMs ?? 15_000;
    const t0 = Date.now();
    const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    // 1. đợi thấy request mới (nếu có)
    while (this.started === since && Date.now() - t0 < startWait) await sleep(50);
    // 2. đợi hết request đang chạy và yên lặng một khoảng
    let quietSince = Date.now();
    while (Date.now() - t0 < timeout) {
      if (this.inflight > 0) quietSince = Date.now();
      else if (Date.now() - quietSince >= quiet) return;
      await sleep(50);
    }
  }
}
