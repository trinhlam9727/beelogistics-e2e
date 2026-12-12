/** Hàm chữ/số dùng chung cho page object (không gắn với ứng dụng nào) */

/** Thoát ký tự đặc biệt để dùng chuỗi trong RegExp */
export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Đọc số kiểu Việt Nam trên màn ("4.924.314" hoặc "1.664,00") thành number */
export function parseVn(text: string): number {
  return Number(text.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));
}

/** Đọc số kiểu Anh-Mỹ ("4,924,314.50") thành number */
export function parseEn(text: string): number {
  return Number(text.replace(/[^\d.-]/g, ''));
}
