import type { Step } from './steps';

/**
 * Phân loại testcase có ghi/đổi dữ liệu trên môi trường test hay không, theo nội dung từng bước (sau khi mở rộng luồng).
 * Dùng cho chế độ người mới (G-01 của sổ giám sát 12/12): chỉ chạy testcase chỉ đọc.
 * Nguyên tắc an toàn: nút chưa phân loại được coi là CÓ ghi.
 */

/** Nút chỉ xem, tìm, mở form hoặc chuyển trang: không tự lưu gì */
const READ_BUTTONS = [
  /^(search|tìm( kiếm)?|reset|clear( all)?|filter|lọc|refresh|làm mới)$/i,
  /^(view( detail)?|xem( chi tiết)?|show\/hide column|ẩn\/hiện cột|columns?|export|xuất( excel)?|download|tải xuống)$/i,
  /^(trang (đầu|cuối|tiếp theo|trước)|next|previous|first|last|back|quay lại)$/i,
  /^(edit|sửa|create( a)?( new)?|tạo mới|new|add( line)?|thêm( dòng)?)\b/i,
  /^(expand|collapse|mở rộng|thu gọn|more|thêm bộ lọc|advanced search)$/i,
];
/** Nút ghi rõ ràng (để lý do dễ đọc); nút không thuộc READ_BUTTONS cũng bị coi là ghi */
const WRITE_HINT = /save|lưu|submit|gửi|activate|kích hoạt|clone|delete|xóa|confirm|xác nhận|approve|duyệt|reject|từ chối|issue|post|mark|send|import|upload|lock|unlock|transfer|assign|change status|update|cập nhật|calculate|validate|accept|refund|reverse|convert|split|merge|receive|attach|detach|cancel|hủy|close/i;

export function writeReasons(steps: Step[]): string[] {
  const out: string[] = [];
  for (const s of steps) {
    if (s.action !== 'Bấm') continue;
    const comp = (s.component ?? '').toLowerCase();
    const name = (s.name ?? '').trim();
    if (comp === 'tab' || comp === 'tab con') continue;
    // G-10: liên kết thường là mã bản ghi để mở chi tiết (chỉ đọc); liên kết mang tên hành động ghi (Delete, Approve…) là có ghi
    if (comp === 'liên kết' || comp === 'link') {
      if (WRITE_HINT.test(name) && !READ_BUTTONS.some((r) => r.test(name))) out.push(`Bấm liên kết "${name}"`);
      continue;
    }
    if (comp === 'menu item') { out.push(`Bấm mục menu "${name}"`); continue; }
    if (READ_BUTTONS.some((r) => r.test(name))) continue;
    out.push(WRITE_HINT.test(name) ? `Bấm nút "${name}"` : `Bấm nút "${name}" (chưa phân loại, coi là có ghi)`);
  }
  return [...new Set(out)];
}
