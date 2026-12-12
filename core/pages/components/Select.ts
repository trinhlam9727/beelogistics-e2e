import type { Locator, Page } from '@playwright/test';
import { readOptions, selectOption } from '../../runner/adapters/select';

/**
 * Ô chọn (dropdown/combobox) theo chuẩn ARIA: bấm ô, chọn `role=option` theo tên (lớp nền, S.3).
 * Dùng chung cách chọn với bộ chạy keyword (runner/adapters/select.ts).
 */
export class Select {
  constructor(private readonly page: Page, readonly control: Locator) {}
  choose(value: string): Promise<void> { return selectOption(this.page, this.control, value); }
  options(): Promise<string[]> { return readOptions(this.page, this.control); }
}
