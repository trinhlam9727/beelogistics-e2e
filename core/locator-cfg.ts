import type { Locator, Page } from '@playwright/test';
import type { LocatorCfg } from './project';

/**
 * Tìm phần tử theo mô tả trong project.json (LocatorCfg): theo vai + tên, nhãn, placeholder, chữ hoặc selector CSS.
 * Dùng cho đăng nhập cấu hình được và giữ ngôn ngữ giao diện, để lõi không gắn cứng giao diện của một ứng dụng.
 */
export function locateCfg(page: Page, cfg: LocatorCfg, scope?: Locator): Locator {
  const base = cfg.within ? locateCfg(page, cfg.within, scope) : scope;
  const root: Page | Locator = base ?? page;
  const val = (v: string) => (cfg.regex ? new RegExp(v, 'i') : v);
  let loc: Locator;
  if (cfg.css) loc = root.locator(cfg.css);
  else if (cfg.role) loc = root.getByRole(cfg.role as Parameters<Page['getByRole']>[0], cfg.name !== undefined ? { name: val(cfg.name), exact: cfg.exact } : undefined);
  else if (cfg.label !== undefined) loc = root.getByLabel(val(cfg.label), { exact: cfg.exact });
  else if (cfg.placeholder !== undefined) loc = root.getByPlaceholder(val(cfg.placeholder), { exact: cfg.exact });
  else if (cfg.text !== undefined) loc = root.getByText(val(cfg.text), { exact: cfg.exact });
  else throw new Error('Mô tả phần tử trong project.json cần một trong: css, role, label, placeholder, text');
  if (cfg.css && cfg.text !== undefined) loc = loc.filter({ hasText: val(cfg.text) });
  return loc.first();
}

/** Mô tả ngắn để báo lỗi bằng câu thường */
export function describeCfg(cfg: LocatorCfg): string {
  return cfg.name ?? cfg.label ?? cfg.placeholder ?? cfg.text ?? cfg.css ?? cfg.role ?? '?';
}
