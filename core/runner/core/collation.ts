/**
 * Thứ tự so sánh mã theo cách hệ thống sắp xếp (quan sát 2026-11-18 trên 52 bản ghi của ứng dụng đầu tiên):
 * chữ cái > chữ số > dấu gạch dưới, không phân biệt hoa thường; chuỗi ngắn hơn đứng trước khi giống phần đầu.
 * Ví dụ giảm dần: PACINTHPH đứng trước P_2610_0020.
 * Ký tự khác (dấu cách, gạch ngang, dấu chấm) chưa quan sát, tạm xếp trên chữ cái.
 */
const weight = (ch: string): number => {
  if (ch === '_') return 0;
  if (/[0-9]/.test(ch)) return 1 + Number(ch);
  if (/[a-z]/i.test(ch)) return 20 + ch.toLowerCase().charCodeAt(0) - 97;
  return 100 + ch.charCodeAt(0);
};

export function compareCodes(a: string, b: string): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = weight(a[i]) - weight(b[i]);
    if (d !== 0) return d;
  }
  return a.length - b.length;
}

/** Dãy giảm dần (không xét các cặp bằng nhau). Trả về cặp đầu tiên sai thứ tự, nếu có. */
export function firstOutOfOrderDesc(values: string[]): [string, string] | undefined {
  for (let i = 1; i < values.length; i++) {
    if (compareCodes(values[i - 1], values[i]) < 0) return [values[i - 1], values[i]];
  }
  return undefined;
}
