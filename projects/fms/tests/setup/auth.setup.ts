import { test as setup } from '@playwright/test';
import { env } from '@utils/env';
import { fmsLogin } from '@pages/auth/legacy-login';

/**
 * Đăng nhập vai Operation một lần và lưu phiên vào `.auth/<env>-ops.json`.
 * Cách đăng nhập (chọn English trước, ô Username/Password, nút Login, kiểm Dashboard và ENG) khai ở project.json → login,
 * lõi chạy bằng ConfiguredLogin (S.3). Đặt FMS_LEGACY_LOGIN=1 để quay về cách viết tay cũ.
 * Mật khẩu chỉ lấy từ biến môi trường (OPS_USER, OPS_PASS), không ghi vào mã hay log.
 */
setup('Đăng nhập Operation và đặt giao diện English', async ({ page }) => {
  setup.skip(env.uiLang !== 'en', 'Bước này mới hỗ trợ UI_LANG=en');
  await fmsLogin(page, 'ops');
});
