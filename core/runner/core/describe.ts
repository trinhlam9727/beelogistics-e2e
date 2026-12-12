import type { Step } from './steps';
import { isFieldScope, loadCatalog } from './catalog';
import type { Catalog } from './catalog';

let catalog: Catalog | undefined;
const scoped = (name: string) => {
  try {
    catalog ??= loadCatalog();
    return isFieldScope(catalog, name);
  } catch {
    return false;
  }
};

const strip = (s: string) => s.replace(/\[\?:[^\]]*\]/g, '').trim();
const list = (s: string) => strip(s).split(';').map((x) => x.trim()).filter(Boolean).join('; ');

function table(cond: string): string {
  const d = strip(cond);
  let m: RegExpExecArray | null;
  if ((m = /^chỉ có dòng (.+?) (là|chứa) (.+)$/.exec(d))) return `Bảng chỉ có các dòng mà ${m[1]} ${m[2] === 'là' ? '=' : 'chứa'} "${m[3]}"`;
  if ((m = /^không có dòng (.+?) (là|chứa) (.+)$/.exec(d))) return `Bảng không có dòng nào mà ${m[1]} ${m[2] === 'là' ? '=' : 'chứa'} "${m[3]}"`;
  if (d === 'trống') return 'Bảng không có dòng dữ liệu (chỉ có thông báo không có kết quả)';
  if ((m = /^sắp xếp giảm dần (.+)$/.exec(d))) return `Các dòng sắp xếp giảm dần theo cột ${m[1]}`;
  if ((m = /^không có cột (.+)$/.exec(d))) return `Bảng không còn cột ${m[1]}`;
  if (d === 'số dòng không vượt Per page') return 'Số dòng trên trang không vượt quá số dòng mỗi trang đã chọn';
  if (d === 'tổng số kết quả khớp số dòng qua các trang') return 'Tổng số kết quả ở chân bảng bằng số dòng đếm được qua tất cả các trang';
  return `Bảng: ${d}`;
}

/** Câu hướng dẫn tiếng Việt cho một bước, dùng cho phiếu chạy tay, xem trước và bug nháp. */
export function describeStep(s: Step): string {
  const pending = /\[\?:[^\]]*\]/.exec(s.raw)?.[0];
  const tail = pending ? `  ${pending}` : '';
  const scope = (/^trong\s+(.+?)(\s*\[\?:.*)?$/.exec(s.data.trim()) ?? [])[1];
  const where = scope ? ` (trong ${scope})` : '';
  const c = s.component ?? '';
  const data = strip(s.data);
  switch (s.action) {
    case 'Mở':
      return (c === 'url' ? `Mở đường dẫn ${data}` : `Vào màn hình "${s.name}"`) + tail;
    case 'Nhập':
      return (/^\(để trống\)$/.test(data) ? `Xóa nội dung ô "${s.name}"` : `Nhập "${data}" vào ô "${s.name}"`) + tail;
    case 'Chọn':
      return `Chọn "${data}" trong dropdown "${s.name}"` + tail;
    case 'Tick':
    case 'Bỏ tick': {
      const verb = s.action === 'Tick' ? 'Tick' : 'Bỏ tick';
      const m = /^dòng (.+?) = (.+)$/.exec(data);
      return (m ? `${verb} ô chọn của dòng có ${m[1]} = "${m[2]}"` : `${verb} "${s.name}"${where}`) + tail;
    }
    case 'Bấm':
      return `Bấm ${c} "${s.name}"${where}` + tail;
    case 'Đóng':
      return `Đóng ${s.name || c}, không chọn gì` + tail;
    case 'Kiểm tra':
      switch (c) {
        case 'hiển thị':
          if (s.name === 'lỗi bắt buộc') return `Kiểm tra từng trường báo đúng câu "<Tên trường> is required.": ${list(s.data)}` + tail;
          if (s.name === 'có lỗi bắt buộc') return `Kiểm tra các trường có báo lỗi bắt buộc (bất kể câu chữ): ${list(s.data)}` + tail;
          if (s.name === 'không có lỗi bắt buộc') return `Kiểm tra các trường KHÔNG báo lỗi bắt buộc: ${list(s.data)}` + tail;
          if (s.name === 'số lỗi bắt buộc') return `Kiểm tra có đúng ${data} ô báo lỗi bắt buộc` + tail;
          if (s.name === 'thứ tự tab') return `Kiểm tra các tab theo đúng thứ tự: ${list(s.data).split('; ').join(' → ')}` + tail;
          if (s.name === 'tab bị khóa') return `Kiểm tra các tab bị khóa (không bấm được): ${list(s.data)}` + tail;
          if (s.name === 'trường bị khóa') return `Kiểm tra các trường bị khóa (không nhập được): ${list(s.data)}` + tail;
          if (s.name === 'nút bị khóa') return `Kiểm tra các nút bị khóa (không bấm được): ${list(s.data)}` + tail;
          if (s.name === 'chỉ báo trang') return `Kiểm tra đang ở trang ${data}` + tail;
          return (s.name ? `Kiểm tra mục "${s.name}" hiển thị "${data}"` : `Kiểm tra thấy "${data}" trên màn hình`) + tail;
        case 'bảng':
          return table(s.data) + tail;
        case 'trường':
          if (s.name && s.name !== 'General Info' && !data.includes(';') && !scoped(s.name)) return `Kiểm tra trường "${s.name}" có giá trị "${data === '(rỗng)' ? 'rỗng' : data}"` + tail;
          return `Kiểm tra có các trường${s.name ? ` trong ${s.name}` : ''}: ${list(s.data)}` + tail;
        case 'tùy chọn':
          return `Kiểm tra "${s.name}" có các tùy chọn: ${list(s.data)}` + tail;
        case 'nút khả dụng':
          return `Kiểm tra các nút bấm được: ${list(s.data)}` + tail;
        default:
          return `Kiểm tra có ${c}${s.name ? ` (${s.name})` : ''}: ${list(s.data)}` + tail;
      }
    default:
      return s.raw;
  }
}
