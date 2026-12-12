import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { loadProject } from '../../project';
import { locateCfg } from '../../locator-cfg';

/**
 * Giữ ngôn ngữ giao diện theo project.json (languageGuard). Có ứng dụng lưu ngôn ngữ phía máy chủ theo tài khoản,
 * nên ai đăng nhập cùng tài khoản với ngôn ngữ khác đều có thể đổi; runner kiểm tra và tự đổi lại mỗi lần mở màn.
 * Project không khai languageGuard thì bỏ qua.
 */
export async function ensureUiLanguage(page: Page, timeout = 15_000): Promise<void> {
  const g = loadProject().languageGuard;
  if (!g) return;
  const trigger = locateCfg(page, g.trigger);
  await trigger.waitFor({ state: 'visible', timeout });
  if ((await trigger.innerText()).trim() === g.current) return;
  await trigger.click();
  await locateCfg(page, g.option).click();
  await expect(trigger, g.message ?? `Không đổi được giao diện về ${g.current}`).toHaveText(g.current, { timeout });
}

/** Tên cũ, giữ để mã cũ còn chạy */
export const ensureEnglish = ensureUiLanguage;
