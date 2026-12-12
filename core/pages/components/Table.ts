import type { Locator, Page } from '@playwright/test';
import { colIndex, columns, dataRowCount, readTable, resolveTable, type TableData } from '../../runner/adapters/table';

/**
 * Bảng dữ liệu trên màn (lớp nền, S.3). Dùng chung cách đọc bảng với bộ chạy keyword (runner/adapters/table.ts),
 * nên page object của project và testcase Excel đọc bảng giống hệt nhau.
 */
export class Table {
  private constructor(readonly root: Locator) {}

  /** Bảng trong `zone` (tên vùng/tiêu đề gần bảng) hoặc bảng chính của màn */
  static async find(page: Page, zone?: string): Promise<Table> { return new Table(await resolveTable(page, zone)); }
  static of(root: Locator): Table { return new Table(root); }

  columns(): Promise<string[]> { return columns(this.root); }
  read(): Promise<TableData> { return readTable(this.root); }
  rowCount(): Promise<number> { return dataRowCount(this.root); }

  /** Dòng có chứa chữ `text` */
  row(text: string | RegExp): Locator { return this.root.getByRole('row').filter({ hasText: text }).first(); }

  /** Giá trị cột `column` của mọi dòng dữ liệu */
  async column(column: string): Promise<string[]> {
    const d = await this.read();
    const i = colIndex(d.columns, column); // không có cột thì báo lỗi kèm danh sách cột
    return d.rows.map((r) => r[i] ?? '');
  }

  /** Ô ở cột `column` của dòng chứa `rowText` */
  async cell(rowText: string | RegExp, column: string): Promise<string> {
    const d = await this.read();
    const i = colIndex(d.columns, column);
    const r = d.rows.find((x) => x.some((c) => (typeof rowText === 'string' ? c.includes(rowText) : rowText.test(c))));
    if (!r) throw new Error(`Bảng không có dòng chứa "${rowText}"`);
    return r[i] ?? '';
  }
}
