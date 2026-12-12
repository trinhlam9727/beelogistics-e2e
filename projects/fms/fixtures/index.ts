import { test as base, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { authFile, env } from '@utils/env';

export type Role = 'ops' | 'sales' | 'test1' | 'pricing' | 'manager';

/**
 * Fixture dùng chung. Import `test` và `expect` từ đây:
 *   import { test, expect } from '@fixtures';
 *
 * `as(role)`: trang đã đăng nhập bằng một vai trò (dùng cho luồng E2E đi qua nhiều người: Sales → Ops).
 * Mỗi test đăng nhập mới bằng tài khoản trong biến môi trường (ví dụ SALES_USER/SALES_PASS) và lưu lại phiên
 * vào `.auth/<env>-<role>.json`.
 * Mỗi vai trò mở một lần trong một test, đóng tự động khi test xong.
 */
export const test = base.extend<{ as: (role: Role) => Promise<Page> }>({
  as: async ({ browser }, use) => {
    const pages = new Map<Role, Page>();
    await use(async (role) => {
      const existing = pages.get(role);
      if (existing) return existing;
      const page = await openAs(browser, role);
      pages.set(role, page);
      return page;
    });
    for (const p of pages.values()) await p.context().close();
  },
});
export { expect };

async function newPage(browser: Browser, storageState?: string) {
  const ctx = await browser.newContext({ baseURL: env.baseUrl, storageState, locale: 'en-US', viewport: { width: 1600, height: 1000 } });
  const page = await ctx.newPage();
  // Context tự tạo không nhận actionTimeout trong config: đặt riêng để một thao tác hỏng không treo cả test
  page.setDefaultTimeout(30_000);
  return page;
}

async function openAs(browser: Browser, role: Role): Promise<Page> {
  // Luôn đăng nhập mới: phiên lưu sẵn có thể còn vào được Dashboard nhưng token gọi API đã hết hạn
  // (thấy 04/12: màn đứng ở vòng tải). Phiên mới được lưu lại vào .auth/ cho lần chạy sau.
  // Đăng nhập TEST có lúc đứng ở màn Login không báo gì (thấy 04/12 với sale01): thử lại một lần.
  let page: Page;
  try {
    page = await login(browser, role, authFile(role));
  } catch {
    page = await login(browser, role, authFile(role));
  }
  recordApi(page, role);
  return page;
}

/**
 * RECORD_API_DIR=<thư mục>: lưu request/response JSON của các API nghiệp vụ (sau đăng nhập, không lưu header/token)
 * để kiểm số liệu (vd kiểm chi phí). Bỏ qua mọi URL login/auth/token.
 */
let apiSeq = 0;
function recordApi(page: Page, role: Role) {
  const dir = process.env.RECORD_API_DIR;
  if (!dir) return;
  fs.mkdirSync(dir, { recursive: true });
  page.on('response', async (r) => {
    try {
      const url = new URL(r.url());
      if (r.request().method() !== 'POST' || /login|logout|token|auth|iam/i.test(url.pathname)) return;
      if (!/(action-process|\/list|\/detail|preview|search)/.test(url.pathname)) return;
      const ct = r.headers()['content-type'] ?? '';
      if (!ct.includes('json')) return;
      const body = await r.json().catch(() => undefined);
      let req: unknown = r.request().postData();
      try { req = JSON.parse(String(req)); } catch { /* giữ chuỗi */ }
      const n = String(++apiSeq).padStart(4, '0');
      const name = url.pathname.replace(/^.*action-process\//, '').replace(/^\/+/, '').replace(/[^\w-]+/g, '_').slice(-80);
      fs.writeFileSync(path.join(dir, `${n}-${role}-${name}.json`), JSON.stringify({ t: new Date().toISOString(), role, url: url.pathname, status: r.status(), request: req, response: body }, null, 1));
    } catch { /* trang đã đóng */ }
  });
}

/** Đăng nhập như tests/setup/*.setup.ts (chọn English trước). Mật khẩu chỉ lấy từ biến môi trường, không ghi log */
async function login(browser: Browser, role: Role, file: string): Promise<Page> {
  const { user, password } = env.users[role];
  if (!user || !password) throw new Error(`Thiếu tài khoản ${role} trong config/.env.${env.name} (hoặc Secrets trên CI)`);
  const page = await newPage(browser);
  await page.goto('/login');
  await page.getByRole('combobox').first().click();
  await page.getByRole('listbox').getByText(/^(ANH|ENG)$/).click();
  await page.getByPlaceholder(/username/i).fill(user);
  await page.getByPlaceholder(/password/i).fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
  const ok = await page.waitForURL(/\/dashboard/, { timeout: 30_000 }).then(() => true, () => false);
  if (!ok) {
    // Xóa mật khẩu trên form trước khi báo lỗi để ảnh chụp/error-context không chứa mật khẩu
    await page.getByPlaceholder(/password/i).fill('').catch(() => undefined);
    throw new Error(`Không đăng nhập được tài khoản ${role} (${user})`);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.context().storageState({ path: file });
  return page;
}
