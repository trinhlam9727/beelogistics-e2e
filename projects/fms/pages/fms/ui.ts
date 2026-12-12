import { expect, type Locator, type Page, type Response } from '@playwright/test';

/**
 * Thao tác dùng chung cho các màn FMS (OXEN ONE admin, giao diện English).
 *
 * Lưu ý giao diện (đã kiểm trên TEST 04/12/2026):
 * - Ô chọn là Radix combobox. Khi danh sách mở, Radix đặt aria-hidden cho phần còn lại của trang,
 *   nên sau khi mở phải gõ bằng bàn phím và chọn `page.getByRole('option')`, không tìm lại ô trong `main`.
 * - Nhãn trường không gắn `for` nên ô được tìm theo khối cha của nhãn (`field()`).
 * - Ô lookup (kính lúp) mở hộp thoại tìm kiếm có cột chọn dạng checkbox và nút Apply.
 * - Lưới danh sách (Order, BC…) chọn dòng bằng radio.
 */
export class Ui {
  readonly main: Locator;
  constructor(readonly page: Page) {
    this.main = page.locator('main');
  }

  /** Khối chứa nhãn `label` (nhãn đúng chữ, kể cả dấu *) */
  field(label: string, scope: Locator = this.main): Locator {
    return scope.getByText(label, { exact: true }).first().locator('xpath=ancestor::div[1]');
  }

  /**
   * Mở combobox rồi chọn tùy chọn theo tên. Danh sách có lúc mở chậm hoặc đóng ngay khi màn đang vẽ lại,
   * nên thử lại (Escape → mở → chọn) tới 30 giây.
   */
  async choose(combo: Locator, option: string | RegExp, typeFirst?: string) {
    const opt = typeof option === 'string'
      ? this.page.getByRole('option', { name: option, exact: true }).first()
      : this.page.getByRole('option', { name: option }).first();
    let attempt = 0;
    await expect(async () => {
      // Lần thử lại: đóng danh sách đang mở (kể cả khi chỉ có vòng tải) để ô combobox bấm được lại
      if (attempt++ > 0) await this.page.keyboard.press('Escape');
      await combo.click();
      if (typeFirst) {
        await this.page.keyboard.press('Control+A');
        await this.page.keyboard.type(typeFirst, { delay: 60 });
      }
      // Danh sách tải từ API code-define; trên TEST có lúc mất hơn 10 giây
      await opt.click({ timeout: 20_000 });
    }).toPass({ timeout: 60_000 });
  }

  /**
   * Ô gõ mã (location, charge code…) có gợi ý: gõ từng phím (điền nhanh bằng fill không ra gợi ý) rồi chọn
   * gợi ý bắt đầu bằng mã. Danh sách gợi ý đôi khi không mở ở lần gõ đầu nên thử lại tới 30 giây.
   */
  async typeAndPick(combo: Locator, code: string) {
    const opt = this.page.getByRole('option', { name: new RegExp('^' + escapeRe(code) + '\\b') }).first();
    // Không bấm Escape ở đây: Escape trong ô combobox của base-ui xóa giá trị ô đang focus (vd Origin vừa chọn)
    await expect(async () => {
      await combo.click();
      await this.page.keyboard.press('Control+A');
      await this.page.keyboard.type(code, { delay: 60 });
      // Danh sách gợi ý bị vẽ lại khi màn đang tự lưu nên click có thể trượt: thử click, không được thì chọn bằng bàn phím
      const clicked = await opt.click({ timeout: 5_000 }).then(() => true, () => false);
      if (!clicked) {
        await this.page.keyboard.press('ArrowDown');
        await this.page.keyboard.press('Enter');
      }
      // Chọn được thì danh sách gợi ý đóng lại và ô giữ giá trị bắt đầu bằng mã
      await expect(this.page.getByRole('option')).toHaveCount(0, { timeout: 3_000 });
      await expect(combo).toHaveValue(new RegExp('^' + escapeRe(code)), { timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
  }

  /** Giữ tên cũ cho chỗ gọi cần xóa giá trị sẵn có: typeAndPick đã luôn xóa trước khi gõ */
  async retypeAndPick(combo: Locator, code: string) {
    await this.typeAndPick(combo, code);
  }

  /** Hộp thoại lookup: (tùy chọn) lọc theo ô `searchBox`, tick dòng chứa `rowText`, bấm Apply */
  async lookup(opener: Locator, rowText: string, search?: { box: string; value: string }) {
    await opener.click();
    const d = this.page.getByRole('dialog').last();
    await expect(d).toBeVisible();
    if (search) {
      await d.getByRole('textbox', { name: search.box }).fill(search.value);
      await d.getByRole('button', { name: 'Search', exact: true }).click();
    }
    // rowText rỗng: lấy dòng dữ liệu đầu tiên (dòng 0 là tiêu đề)
    const row = rowText ? d.getByRole('row').filter({ hasText: rowText }).first() : d.getByRole('row').nth(1);
    await row.getByRole('checkbox').check();
    await d.getByRole('button', { name: 'Apply' }).click();
    await expect(d).toBeHidden();
  }

  /** Chờ phản hồi POST của một action-process (vd `inquiry/create`) và trả JSON */
  waitAction(pathEnd: string): Promise<Response> {
    return this.page.waitForResponse(
      (r) => r.request().method() === 'POST' && new URL(r.url()).pathname.endsWith('/action-process/' + pathEnd),
      { timeout: 60_000 },
    );
  }

  /** Đọc JSON phản hồi theo chuẩn {code, message[], response_data}; báo lỗi rõ nếu code != success */
  static async ok<T = Record<string, unknown>>(resp: Response, what: string): Promise<T> {
    const body = await resp.json().catch(() => ({}));
    const msg = (body?.errorMessage ? body.errorMessage + ' ' : '') + (body?.message ?? []).map((m: { message_code?: string; message_desc?: string }) => `${m.message_code}: ${m.message_desc}`).join('; ');
    expect(body?.code, `${what} thất bại (HTTP ${resp.status()}) ${msg}`).toBe('success');
    return body.response_data as T;
  }

  /**
   * Chọn ngày trong lịch (react-day-picker): bấm `opener`, chuyển tháng tới khi thấy ngày, bấm ngày.
   * Nút ngày có tên dạng "Friday, December 11th, 2026" (hôm nay có thêm "Today, ").
   */
  async pickDate(opener: Locator, d: Date) {
    await opener.click();
    const cal = this.page.getByRole('dialog').last();
    const name = new RegExp(`${MONTHS[d.getMonth()]} ${ordinal(d.getDate())}, ${d.getFullYear()}$`);
    const day = cal.getByRole('button', { name });
    for (let i = 0; i < 24 && (await day.count()) === 0; i++) {
      await cal.getByRole('button', { name: 'Go to the Next Month' }).click();
    }
    await day.click();
    if (await cal.isVisible()) await this.page.keyboard.press('Escape');
  }

  /** Hộp xác nhận (alertdialog) có tiêu đề `title`: bấm nút `button` */
  async confirm(title: string | RegExp, button: string | RegExp) {
    const d = this.page.getByRole('alertdialog', { name: title });
    await d.getByRole('button', { name: button }).click();
    await expect(d).toBeHidden();
  }

  /** Dòng trong lưới chứa `text` */
  row(text: string, scope: Locator = this.main): Locator {
    return scope.getByRole('row').filter({ hasText: text }).first();
  }

  /** Thông báo toast (sonner) mới nhất */
  toast(): Locator {
    return this.page.locator('[data-sonner-toast]').last();
  }
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/** Đọc số kiểu Việt Nam trên màn ("4.924.314" hoặc "1.664,00") thành number */
export function parseVn(text: string): number {
  return Number(text.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));
}

export function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
