/**
 * Thay token trong Dữ liệu lúc chạy:
 *   {rand}  chuỗi ngẫu nhiên 6 ký tự
 *   {ts}    mốc thời gian yyyymmddHHMMSS
 *   {today} ngày yyyy-mm-dd
 * '(để trống)' nghĩa là xóa nội dung ô.
 */
export function resolveTokens(value: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const ts = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return value
    .replace(/\{rand\}/g, () => Math.random().toString(36).slice(2, 8))
    .replace(/\{ts\}/g, ts)
    .replace(/\{today\}/g, date);
}

export function isBlankToken(value: string): boolean {
  return value.trim() === '(để trống)';
}
