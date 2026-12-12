import { type Page } from '@playwright/test';

export interface MenuEntry {
  group: string;
  label: string;
  path: string;
}

/**
 * Tự dò toàn bộ mục menu trong thanh điều hướng bên trái (SideMenu) của ứng dụng (thanh bên dạng aside/nav, mục là thẻ a[href]).
 * Mở tất cả các nhóm đang thu gọn rồi đọc các thẻ `a[href]`, không viết tay danh sách route.
 */
export class SideMenu {
  constructor(private readonly page: Page) {}

  async discoverAll(): Promise<MenuEntry[]> {
    const sidebar = this.page.locator('aside, [data-slot="sidebar"], nav').first();
    await sidebar.waitFor({ state: 'visible', timeout: 20_000 });

    // Mở lần lượt các nút nhóm đang đóng (tối đa vài vòng cho menu lồng nhiều cấp)
    for (let pass = 0; pass < 4; pass++) {
      const closed = sidebar.locator('button[aria-expanded="false"], [data-state="closed"] > button');
      const count = await closed.count();
      if (count === 0) break;
      for (let i = 0; i < count; i++) {
        await closed.nth(i).click().catch(() => undefined);
      }
      await this.page.waitForTimeout(150);
    }

    const raw = await sidebar.evaluate((root) => {
      const txt = (el: Element | null | undefined) => ((el as HTMLElement | null)?.innerText || el?.textContent || '').replace(/\s+/g, ' ').trim();
      const out: { group: string; label: string; path: string }[] = [];
      const seen = new Set<string>();
      const links = root.querySelectorAll('a[href]');
      links.forEach((a) => {
        const href = a.getAttribute('href') || '';
        if (!href || href === '#' || /^https?:|^mailto:|^javascript:/i.test(href)) return;
        const path = href.startsWith('/') ? href : `/${href}`;
        if (seen.has(path)) return;
        seen.add(path);
        const label = txt(a);
        const groupContainer = a.closest('[data-slot="sidebar-group"], [data-slot="collapsible"], li');
        const groupBtn = groupContainer?.parentElement?.closest('li, [data-slot="sidebar-group"]');
        const group = txt(groupBtn?.querySelector('button, [data-slot="sidebar-group-label"]')) || 'Root';
        out.push({ group, label: label || path, path });
      });
      return out;
    });

    return raw;
  }
}
