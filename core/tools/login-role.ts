/**
 * Đăng nhập lại một vai và lưu phiên (.auth/<môi trường>-<vai>.json). Workbench trang 1.4 gọi lệnh này.
 *   npx tsx <lõi>/tools/login-role.ts --role <vai>
 * Đọc tài khoản từ config/.env.<TEST_ENV> của project đang chạy; không in tên đăng nhập hay mật khẩu.
 * In "OK <vai>" khi xong, "LỖI: <lý do>" khi hỏng (mã thoát 1).
 */
import { chromium } from '@playwright/test';
import { loginRole } from '../pages/login';
import { defaultRole } from '../project';

async function main() {
  const i = process.argv.indexOf('--role');
  const role = i > 0 ? process.argv[i + 1] : defaultRole();
  const exe = process.env.WB_TEST_CHROMIUM || undefined;
  const browser = await chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : {}) });
  try {
    // G-42: trang có baseURL của môi trường (giống Playwright test), để mọi goto đường tương đối đều đúng
    const { env } = await import('../env');
    const page = await browser.newPage({ baseURL: env.baseUrl });
    console.log(`Đang đăng nhập vai ${role}…`);
    await loginRole(page, role);
    console.log(`OK ${role}`);
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.log('LỖI: ' + String((e as Error)?.message ?? e).split('\n')[0]);
  process.exit(1);
});
