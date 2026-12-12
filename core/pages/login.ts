import { expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { defaultRole, loadProject, type LoginStep } from '../project';
import { inProject } from '../paths';
import { describeCfg, locateCfg } from '../locator-cfg';

/**
 * Đăng nhập theo cấu hình project.json (login): mở trang, làm các bước trước (ví dụ chọn ngôn ngữ),
 * nhập tài khoản, bấm nút, chờ dấu hiệu đã vào, làm các bước kiểm sau. Lõi không biết giao diện riêng của ứng dụng (S.2.4).
 */
export class ConfiguredLogin {
  /**
   * @param baseUrl địa chỉ môi trường. G-42: ngoài Playwright test (Workbench gọi login-role.ts, thu nhãn tự đăng nhập), trang có thể
   * không có baseURL nên `goto('/login')` hỏng ("Cannot navigate to invalid URL"). Có baseUrl thì luôn ghép thành địa chỉ đầy đủ.
   */
  constructor(private readonly page: Page, private readonly baseUrl?: string) {}

  private get cfg() {
    const c = loadProject().login;
    if (!c) throw new Error('project.json chưa khai cách đăng nhập (login)');
    return c;
  }

  /** Địa chỉ trang đăng nhập: path tuyệt đối (http…) giữ nguyên; path tương đối ghép với baseUrl nếu có */
  loginUrl(): string {
    const p = this.cfg.path;
    if (/^https?:\/\//i.test(p) || !this.baseUrl) return p;
    return new URL(p, this.baseUrl).href;
  }

  async goto() {
    const url = this.loginUrl();
    try {
      await this.page.goto(url);
    } catch (e) {
      if (/invalid URL/i.test(String((e as Error)?.message))) throw new Error(`Chưa có địa chỉ môi trường để mở trang đăng nhập "${url}": điền địa chỉ môi trường (BASE_URL) rồi thử lại`);
      throw e;
    }
    await this.steps(this.cfg.before);
  }

  async login(user: string, password: string) {
    const c = this.cfg;
    await locateCfg(this.page, c.username).fill(user);
    await locateCfg(this.page, c.password).fill(password);
    await locateCfg(this.page, c.submit).click();
  }

  /** Chờ đã vào được ứng dụng rồi làm các bước kiểm sau đăng nhập */
  async expectLoggedIn() {
    const c = this.cfg;
    if (c.successUrl) await this.page.waitForURL((u) => u.pathname.includes(c.successUrl!));
    if (c.successVisible) await expect(locateCfg(this.page, c.successVisible), `Đăng nhập xong nhưng không thấy "${describeCfg(c.successVisible)}"`).toBeVisible();
    await this.steps(c.after);
  }

  private async steps(list: LoginStep[] | undefined) {
    for (const s of list ?? []) {
      if (s.click) await locateCfg(this.page, s.click).click();
      if (s.expectVisible) await expect(locateCfg(this.page, s.expectVisible), s.message ?? `Không thấy "${describeCfg(s.expectVisible)}"`).toBeVisible();
    }
  }
}

/**
 * Đăng nhập một vai khai ở project.json và lưu phiên vào `.auth/<môi trường>-<vai>.json` của project.
 * Thiếu tài khoản thì báo đúng tên biến cần điền (không bao giờ in mật khẩu).
 */
export async function loginRole(page: Page, role: string = defaultRole()): Promise<string> {
  const p = loadProject();
  const cfg = p.roles.find((r) => r.id === role);
  if (!cfg) throw new Error(`Vai "${role}" không có trong project.json (roles): ${p.roles.map((r) => r.id).join(', ')}`);
  // Nạp env lúc gọi, không lúc import: ConfiguredLogin dùng được ở nơi không có file .env (test lõi, project mới)
  const { env, authFile } = await import('../env');
  const acc = env.users[role];
  if (!acc?.user || !acc?.password) throw new Error(`Thiếu ${cfg.userVar} hoặc ${cfg.passVar} trong config/.env.${env.name} (Workbench: Kiểm tra máy → Tài khoản đăng nhập)`);
  const login = new ConfiguredLogin(page, env.baseUrl);
  await login.goto();
  await login.login(acc.user, acc.password);
  await login.expectLoggedIn();
  const file = inProject(authFile(role));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.context().storageState({ path: file });
  return file;
}
