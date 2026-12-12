import { find, type Catalog } from '../runner/core/catalog';
import { parseLine, type Flows } from '../runner/core/steps';
import { loadProject } from '../project';

/**
 * U.7 – Bước testcase viết bằng câu tiếng Việt.
 * Người dùng dựng mỗi bước bằng cách chọn loại câu và điền chỗ trống; Workbench tự ghi cú pháp keyword
 * `Hành động | Component | Tên | Dữ liệu` xuống Excel. Không thêm keyword mới: mỗi loại câu ứng với một
 * cặp (hành động, component) của runner.
 *
 * Nguyên tắc: mở lại testcase cũ phải hiện đúng thành câu và lưu lại không đổi nghĩa. fromLine → toLine
 * cho ra dòng mà runner hiểu y như dòng gốc (kiểm bằng test trên mọi dòng của specs/modules).
 */

export type FieldKind =
  | 'screen' // chọn màn hình trong danh mục
  | 'label' // chọn nhãn trên màn đang đứng (theo component)
  | 'labels' // chọn nhiều nhãn, ghi "a; b"
  | 'option' // chọn giá trị trong danh sách tùy chọn của nhãn
  | 'options' // chọn nhiều tùy chọn
  | 'text' // gõ tự do (không được có ký tự |)
  | 'number'
  | 'flow'; // chọn luồng con

export interface SentenceField {
  key: 'name' | 'data' | 'component';
  label: string;
  kind: FieldKind;
  /** component của danh mục dùng để lọc nhãn */
  components?: string[];
  optional?: boolean;
  placeholder?: string;
}

export interface SentenceDef {
  id: string;
  group: 'Mở' | 'Nhập liệu' | 'Bấm' | 'Kiểm tra' | 'Khác';
  /** Câu mẫu, chỗ trống ghi trong ngoặc vuông */
  label: string;
  action: string;
  /** Component cố định; nếu có nhiều thì người dùng chọn (field key component) */
  components: string[];
  /** Tên cố định (ví dụ 'lỗi bắt buộc'); undefined thì lấy từ ô name */
  fixedName?: string;
  /** Dữ liệu cố định (ví dụ '(để trống)') */
  fixedData?: string;
  fields: SentenceField[];
  /** Câu có ghi dữ liệu trên môi trường test (để báo người mới) */
  note?: string;
  /** U.13: ví dụ chung hiện dưới bước trên form; project ghi đè bằng project.json examples (S.2.5) */
  example?: string;
}

const INPUTS = ['input text', 'input number', 'input date', 'textarea'];
const LIST_KINDS: Record<string, string[]> = {
  'bộ lọc': ['input text', 'dropdown'],
  nút: ['nút'],
  'nút khả dụng': ['nút'],
  cột: ['cột'],
  tab: ['tab'],
  'tab con': ['tab con'],
  trường: ['trường'],
};

/** Các trạng thái form của "Kiểm tra | hiển thị" (theo validateStep của runner) */
export const FORM_STATES: { name: string; label: string; components: string[]; number?: boolean }[] = [
  { name: 'lỗi bắt buộc', label: 'Kiểm tra các ô báo lỗi bắt buộc đúng câu "<Tên ô> is required." [các ô]', components: ['input text', 'dropdown'] },
  { name: 'có lỗi bắt buộc', label: 'Kiểm tra các ô có báo lỗi bắt buộc (không xét câu chữ) [các ô]', components: ['input text', 'dropdown'] },
  { name: 'không có lỗi bắt buộc', label: 'Kiểm tra các ô KHÔNG báo lỗi bắt buộc [các ô]', components: ['input text', 'dropdown'] },
  { name: 'số lỗi bắt buộc', label: 'Kiểm tra có đúng [số] ô báo lỗi bắt buộc', components: [], number: true },
  { name: 'trường bị khóa', label: 'Kiểm tra các ô bị khóa, không nhập được [các ô]', components: ['input text', 'dropdown'] },
  { name: 'nút bị khóa', label: 'Kiểm tra nút KHÔNG bấm được [các nút]', components: ['nút'] },
  { name: 'tab bị khóa', label: 'Kiểm tra các tab bị khóa [các tab]', components: ['tab'] },
  { name: 'thứ tự tab', label: 'Kiểm tra các tab theo đúng thứ tự [các tab]', components: ['tab', 'tab con'] },
];

export const SENTENCES: SentenceDef[] = [
  { id: 'mo-man', example: 'Mở màn hình "Customer List"', group: 'Mở', label: 'Mở màn hình [màn]', action: 'Mở', components: ['màn hình'], fields: [{ key: 'name', label: 'màn', kind: 'screen' }] },
  { id: 'mo-url', example: 'Mở đường dẫn "/customers/C_0001" (khi cần mở thẳng một bản ghi)', group: 'Mở', label: 'Mở đường dẫn [đường dẫn]', action: 'Mở', components: ['url'], fields: [{ key: 'data', label: 'đường dẫn', kind: 'text', placeholder: '/customers/C_0001' }] },
  { id: 'nhap', example: 'Nhập vào ô "Customer Name" giá trị "Công ty ABC"', group: 'Nhập liệu', label: 'Nhập vào ô [ô] giá trị [giá trị]', action: 'Nhập', components: INPUTS, fields: [{ key: 'name', label: 'ô', kind: 'label', components: INPUTS }, { key: 'data', label: 'giá trị', kind: 'text' }] },
  { id: 'xoa-o', example: 'Xóa trống ô "Customer Name" (để kiểm lỗi bắt buộc)', group: 'Nhập liệu', label: 'Xóa trống ô [ô]', action: 'Nhập', components: INPUTS, fixedData: '(để trống)', fields: [{ key: 'name', label: 'ô', kind: 'label', components: INPUTS }] },
  { id: 'chon', example: 'Chọn ở "Status" giá trị "Inactive"', group: 'Nhập liệu', label: 'Chọn ở [danh sách] giá trị [giá trị]', action: 'Chọn', components: ['dropdown', 'radio'], fields: [{ key: 'name', label: 'danh sách', kind: 'label', components: ['dropdown', 'radio'] }, { key: 'data', label: 'giá trị', kind: 'option' }] },
  { id: 'tick', example: 'Tick "Select row" ở dòng có Customer Code là C_0001', group: 'Nhập liệu', label: 'Tick [ô chọn] [ở đâu]', action: 'Tick', components: ['checkbox'], fields: [{ key: 'name', label: 'ô chọn', kind: 'label', components: ['checkbox'] }, { key: 'data', label: 'ở đâu', kind: 'text', optional: true }] },
  { id: 'bo-tick', example: 'Bỏ tick "Tax Code" trong "Show/Hide column"', group: 'Nhập liệu', label: 'Bỏ tick [ô chọn] [ở đâu]', action: 'Bỏ tick', components: ['checkbox'], fields: [{ key: 'name', label: 'ô chọn', kind: 'label', components: ['checkbox'] }, { key: 'data', label: 'ở đâu', kind: 'text', optional: true }] },
  { id: 'bam', example: 'Bấm nút "Search"', group: 'Bấm', label: 'Bấm [nút / tab / liên kết / mục menu] [tên] [ở đâu]', action: 'Bấm', components: ['nút', 'tab', 'tab con', 'link', 'menu item'], fields: [{ key: 'component', label: 'loại', kind: 'text' }, { key: 'name', label: 'tên', kind: 'label' }, { key: 'data', label: 'ở đâu', kind: 'text', optional: true }] },
  { id: 'kt-chu', example: 'Kiểm tra thấy chữ "No data" ở bảng kết quả', group: 'Kiểm tra', label: 'Kiểm tra thấy chữ [nội dung] [ở vị trí]', action: 'Kiểm tra', components: ['hiển thị'], fields: [{ key: 'data', label: 'nội dung', kind: 'text' }, { key: 'name', label: 'ở vị trí', kind: 'text', optional: true }] },
  { id: 'kt-trang', example: 'Kiểm tra đang ở trang 2 (sau khi bấm trang tiếp theo)', group: 'Kiểm tra', label: 'Kiểm tra đang ở trang [số]', action: 'Kiểm tra', components: ['hiển thị'], fixedName: 'chỉ báo trang', fields: [{ key: 'data', label: 'số trang', kind: 'number' }] },
  { id: 'kt-form', example: 'Kiểm tra các ô báo lỗi bắt buộc: Customer Name; Email (sau khi bấm Save trên form trống)', group: 'Kiểm tra', label: 'Kiểm tra ô báo lỗi / bị khóa / thứ tự tab [loại] [các mục]', action: 'Kiểm tra', components: ['hiển thị'], fields: [{ key: 'name', label: 'loại kiểm tra', kind: 'text' }, { key: 'data', label: 'các mục', kind: 'labels' }] },
  { id: 'kt-cot', example: 'Kiểm tra bảng có các cột: Customer Code; Customer Name; Status', group: 'Kiểm tra', label: 'Kiểm tra bảng có các cột [các cột] [ở vùng]', action: 'Kiểm tra', components: ['cột'], fields: [{ key: 'data', label: 'các cột', kind: 'labels', components: ['cột'] }, { key: 'name', label: 'ở vùng', kind: 'text', optional: true }] },
  { id: 'kt-nut', example: 'Kiểm tra có các nút: Search; Create', group: 'Kiểm tra', label: 'Kiểm tra có các nút [các nút] [ở vùng]', action: 'Kiểm tra', components: ['nút'], fields: [{ key: 'data', label: 'các nút', kind: 'labels', components: ['nút'] }, { key: 'name', label: 'ở vùng', kind: 'text', optional: true }] },
  { id: 'kt-nut-bam', example: 'Kiểm tra các nút bấm được: Search', group: 'Kiểm tra', label: 'Kiểm tra các nút bấm được [các nút]', action: 'Kiểm tra', components: ['nút khả dụng'], fields: [{ key: 'data', label: 'các nút', kind: 'labels', components: ['nút'] }, { key: 'name', label: 'ở vùng', kind: 'text', optional: true }] },
  { id: 'kt-bo-loc', example: 'Kiểm tra có các bộ lọc: Customer Code; Customer Name; Status', group: 'Kiểm tra', label: 'Kiểm tra có các bộ lọc [các ô lọc]', action: 'Kiểm tra', components: ['bộ lọc'], fields: [{ key: 'data', label: 'các ô lọc', kind: 'labels', components: ['input text', 'dropdown'] }, { key: 'name', label: 'ở vùng', kind: 'text', optional: true }] },
  { id: 'kt-tab', example: 'Kiểm tra có các tab: General; Contact (màn chi tiết một bản ghi)', group: 'Kiểm tra', label: 'Kiểm tra có các tab [các tab]', action: 'Kiểm tra', components: ['tab'], fields: [{ key: 'data', label: 'các tab', kind: 'labels', components: ['tab'] }, { key: 'name', label: 'ở vùng', kind: 'text', optional: true }] },
  { id: 'kt-tab-con', example: 'Kiểm tra tab "General" có các tab con …', group: 'Kiểm tra', label: 'Kiểm tra tab [tab] có các tab con [các tab con]', action: 'Kiểm tra', components: ['tab con'], fields: [{ key: 'name', label: 'tab', kind: 'label', components: ['tab'], optional: true }, { key: 'data', label: 'các tab con', kind: 'labels', components: ['tab con'] }] },
  { id: 'kt-truong-ds', example: 'Kiểm tra có các trường: Customer Code; Customer Name; Email', group: 'Kiểm tra', label: 'Kiểm tra có các trường [các trường] [ở vùng]', action: 'Kiểm tra', components: ['trường'], fields: [{ key: 'data', label: 'các trường', kind: 'labels', components: ['trường'] }, { key: 'name', label: 'ở vùng', kind: 'text', optional: true }] },
  { id: 'kt-truong-gt', example: 'Kiểm tra trường "Status" có giá trị "Active"', group: 'Kiểm tra', label: 'Kiểm tra trường [trường] có giá trị [giá trị]', action: 'Kiểm tra', components: ['trường'], fields: [{ key: 'name', label: 'trường', kind: 'label', components: ['trường'] }, { key: 'data', label: 'giá trị (ghi (rỗng) nếu phải trống)', kind: 'text' }] },
  { id: 'kt-tuy-chon', example: 'Kiểm tra danh sách "Status" có các lựa chọn: Active; Inactive; Blacklisted', group: 'Kiểm tra', label: 'Kiểm tra danh sách [danh sách] có các lựa chọn [các lựa chọn]', action: 'Kiểm tra', components: ['tùy chọn'], fields: [{ key: 'name', label: 'danh sách', kind: 'label', components: ['dropdown', 'nút'] }, { key: 'data', label: 'các lựa chọn', kind: 'options' }] },
  { id: 'kt-bang', example: 'Kiểm tra bảng "Result" chỉ có các dòng mà Status là "Inactive"', group: 'Kiểm tra', label: 'Kiểm tra bảng [bảng] [điều kiện]', action: 'Kiểm tra', components: ['bảng'], fields: [{ key: 'name', label: 'bảng', kind: 'text', placeholder: 'Result' }, { key: 'data', label: 'điều kiện', kind: 'text' }] },
  { id: 'dong', example: 'Đóng menu "Change Status" mà không chọn gì', group: 'Khác', label: 'Đóng [menu / hộp thoại] [tên] mà không chọn gì', action: 'Đóng', components: ['menu', 'hộp thoại'], fields: [{ key: 'component', label: 'loại', kind: 'text' }, { key: 'name', label: 'tên', kind: 'text' }, { key: 'data', label: 'ghi chú', kind: 'text', optional: true }] },
  { id: 'goi', example: 'Làm sẵn việc "tạo khách hàng" với Customer Name = AUTO_KH', group: 'Khác', label: 'Làm sẵn việc [việc] với [thông tin]', action: 'Gọi', components: ['luồng'], fields: [{ key: 'name', label: 'việc', kind: 'flow' }, { key: 'data', label: 'thông tin', kind: 'text', optional: true }] },
  { id: 'tay', example: 'Bước làm tay: "Kiểm tra email thông báo gửi tới khách" (máy không chạy bước này)', group: 'Khác', label: 'Bước làm tay (mô tả, máy không chạy) [mô tả]', action: '', components: [], fields: [{ key: 'data', label: 'mô tả', kind: 'text' }] },
];

const byId = new Map(SENTENCES.map((d) => [d.id, d]));

/** Điều kiện bảng, đúng TABLE_CONDS của runner */
export const TABLE_CONDS: { id: string; label: string; re: RegExp; make: (p: TableParts) => string }[] = [
  { id: 'chi-co', label: 'chỉ có các dòng mà [cột] [là/chứa] [giá trị]', re: /^chỉ có dòng (.+?) (là|chứa) (.+)$/, make: (p) => `chỉ có dòng ${p.cot} ${p.phep} ${p.giaTri}` },
  { id: 'khong-co', label: 'không có dòng nào mà [cột] [là/chứa] [giá trị]', re: /^không có dòng (.+?) (là|chứa) (.+)$/, make: (p) => `không có dòng ${p.cot} ${p.phep} ${p.giaTri}` },
  { id: 'trong', label: 'không có dòng dữ liệu nào', re: /^trống$/, make: () => 'trống' },
  { id: 'giam-dan', label: 'sắp xếp giảm dần theo [cột]', re: /^sắp xếp giảm dần (.+)$/, make: (p) => `sắp xếp giảm dần ${p.cot}` },
  { id: 'khong-cot', label: 'không còn cột [cột]', re: /^không có cột (.+)$/, make: (p) => `không có cột ${p.cot}` },
  { id: 'per-page', label: 'số dòng không vượt số dòng mỗi trang', re: /^số dòng không vượt Per page$/, make: () => 'số dòng không vượt Per page' },
  { id: 'tong-khop', label: 'tổng số kết quả bằng số dòng đếm qua các trang', re: /^tổng số kết quả khớp số dòng qua các trang$/, make: () => 'tổng số kết quả khớp số dòng qua các trang' },
];

export interface TableParts { dk: string; cot?: string; phep?: 'là' | 'chứa'; giaTri?: string }
export interface TickParts { scope: 'khong' | 'vung' | 'dong'; vung?: string; cot?: string; giaTri?: string }
export interface FlowParts { params: [string, string][]; bare: boolean }

export interface Sentence {
  kind: string;
  component?: string;
  name: string;
  data: string;
  /** Dữ liệu tách nhỏ cho ô chọn; chỉ có khi ghép lại ra đúng data */
  parts?: { items?: string[]; table?: TableParts; tick?: TickParts; flow?: FlowParts; vung?: string };
  /** Dòng gốc khi là bước làm tay */
  raw?: string;
}

const splitItems = (s: string) => s.split(';').map((x) => x.trim()).filter(Boolean);
const joinItems = (a: string[]) => a.map((x) => x.trim()).filter(Boolean).join('; ');

function tableParts(data: string): TableParts | undefined {
  for (const c of TABLE_CONDS) {
    const m = c.re.exec(data);
    if (!m) continue;
    if (c.id === 'chi-co' || c.id === 'khong-co') return { dk: c.id, cot: m[1], phep: m[2] as 'là' | 'chứa', giaTri: m[3] };
    if (c.id === 'giam-dan' || c.id === 'khong-cot') return { dk: c.id, cot: m[1] };
    return { dk: c.id };
  }
  return undefined;
}

export function tableData(p: TableParts): string {
  const c = TABLE_CONDS.find((x) => x.id === p.dk);
  if (!c) throw new Error('Điều kiện bảng không hợp lệ');
  return c.make({ ...p, cot: (p.cot ?? '').trim(), giaTri: (p.giaTri ?? '').trim(), phep: p.phep ?? 'chứa' });
}

function tickParts(data: string): TickParts | undefined {
  if (!data) return { scope: 'khong' };
  let m = /^trong (.+)$/.exec(data);
  if (m) return { scope: 'vung', vung: m[1] };
  m = /^dòng (.+?) = (.+)$/.exec(data);
  if (m) return { scope: 'dong', cot: m[1], giaTri: m[2] };
  return undefined;
}

export function tickData(p: TickParts): string {
  if (p.scope === 'vung') return `trong ${(p.vung ?? '').trim()}`;
  if (p.scope === 'dong') return `dòng ${(p.cot ?? '').trim()} = ${(p.giaTri ?? '').trim()}`;
  return '';
}

function flowParts(data: string, flows: Flows, name: string): FlowParts | undefined {
  const d = data.trim();
  if (!d) return { params: [], bare: false };
  if (d.includes(' = ')) {
    const params: [string, string][] = [];
    for (const part of d.split(';')) {
      const i = part.indexOf(' = ');
      if (i < 0) return undefined;
      params.push([part.slice(0, i).trim(), part.slice(i + 3).trim()]);
    }
    return { params, bare: false };
  }
  const f = flows[name];
  return f && f.params.length >= 1 ? { params: [[f.params[0], d]], bare: true } : undefined;
}

export function flowData(p: FlowParts): string {
  const ps = p.params.filter(([, v]) => String(v ?? '').trim() !== '');
  if (p.bare && ps.length === 1) return ps[0][1].trim();
  return ps.map(([k, v]) => `${k.trim()} = ${String(v).trim()}`).join('; ');
}

/** Component thật của nhãn khi dòng viết rút gọn (không ghi component) */
function inferComponent(action: string, name: string, cat: Catalog, allowed: string[]): string | undefined {
  const kinds = [...new Set(find(cat, name, allowed).map((e) => e.component))];
  return kinds.length === 1 ? kinds[0] : undefined;
}

/** Một dòng Test Steps → câu. Dòng không theo cú pháp keyword thành "Bước làm tay". */
export function fromLine(raw: string, cat: Catalog, flows: Flows): Sentence {
  const text = raw.replace(/^\s*\d+\.\s*/, '').trim();
  const { step } = parseLine(text, 1);
  if (!step) return { kind: 'tay', name: '', data: text, raw: text };
  let comp = step.component;
  const { action, name, data } = step;
  if (!comp) {
    if (action === 'Mở') comp = name.startsWith('/') ? 'url' : 'màn hình';
    else comp = inferComponent(action, name, cat, ({ Nhập: INPUTS, Chọn: ['dropdown', 'radio'], Tick: ['checkbox'], 'Bỏ tick': ['checkbox'], Bấm: ['nút', 'tab', 'tab con', 'link', 'menu item'] } as Record<string, string[]>)[action] ?? []);
    // Không suy ra được component: giữ nguyên dòng gốc để không đổi nghĩa
    if (!comp) return { kind: 'tay', name: '', data: text, raw: text };
  }
  const s: Sentence = { kind: '', component: comp, name, data };
  const pending = /\[\?:/.test(text);
  switch (action) {
    case 'Mở':
      if (comp === 'url') return { ...s, kind: 'mo-url', name: '', data: step.inferred ? name : data };
      return { ...s, kind: 'mo-man' };
    case 'Nhập':
      return { ...s, kind: data === '(để trống)' ? 'xoa-o' : 'nhap' };
    case 'Chọn':
      return { ...s, kind: 'chon' };
    case 'Tick':
    case 'Bỏ tick': {
      const t = pending ? undefined : tickParts(data);
      return { ...s, kind: action === 'Tick' ? 'tick' : 'bo-tick', parts: t && tickData(t) === data ? { tick: t } : undefined };
    }
    case 'Bấm': {
      const m = /^trong (.+)$/.exec(data);
      return { ...s, kind: 'bam', parts: m && !pending ? { vung: m[1] } : undefined };
    }
    case 'Đóng':
      return { ...s, kind: 'dong' };
    case 'Gọi': {
      const f = pending ? undefined : flowParts(data, flows, name);
      return { ...s, kind: 'goi', parts: f && flowData(f) === data ? { flow: f } : undefined };
    }
    case 'Kiểm tra': {
      const items = !pending ? splitItems(data) : [];
      const listOk = items.length > 0 && joinItems(items) === data;
      if (comp === 'hiển thị') {
        if (name === 'chỉ báo trang') return { ...s, kind: 'kt-trang' };
        if (FORM_STATES.some((f) => f.name === name)) return { ...s, kind: 'kt-form', parts: listOk ? { items } : undefined };
        return { ...s, kind: 'kt-chu' };
      }
      if (comp === 'bảng') {
        const t = pending ? undefined : tableParts(data);
        return { ...s, kind: 'kt-bang', parts: t && tableData(t) === data ? { table: t } : undefined };
      }
      if (comp === 'trường') {
        // cùng luật với runner/describe: có tên trường, không phải vùng, dữ liệu không phải danh sách → so giá trị
        const scope = !name || name === 'General Info' || data.includes(';') || isScope(cat, name);
        if (!scope) return { ...s, kind: 'kt-truong-gt' };
        return { ...s, kind: 'kt-truong-ds', parts: listOk ? { items } : undefined };
      }
      const id = ({ cột: 'kt-cot', nút: 'kt-nut', 'nút khả dụng': 'kt-nut-bam', 'bộ lọc': 'kt-bo-loc', tab: 'kt-tab', 'tab con': 'kt-tab-con', 'tùy chọn': 'kt-tuy-chon' } as Record<string, string>)[comp];
      if (id) return { ...s, kind: id, parts: listOk ? { items } : undefined };
      return { kind: 'tay', name: '', data: text, raw: text };
    }
  }
  return { kind: 'tay', name: '', data: text, raw: text };
}

function isScope(cat: Catalog, name: string) {
  return cat.elements.some((e) => e.scope === name) || cat.elements.some((e) => e.name === name && (e.component === 'tab' || e.component === 'tab con'));
}

export interface ToLineResult { line?: string; error?: string }

/** Câu → dòng Test Steps (dạng đầy đủ). Báo lỗi bằng câu thường khi thiếu chỗ trống hoặc có ký tự |. */
export function toLine(s: Sentence): ToLineResult {
  const def = byId.get(s.kind);
  if (!def) return { error: 'Chưa chọn loại bước' };
  if (s.kind === 'tay') {
    const t = String(s.raw ?? s.data ?? '').trim();
    return t ? { line: t } : { error: 'Bước làm tay chưa có mô tả' };
  }
  let data = String(s.data ?? '').trim();
  const p = s.parts ?? {};
  if (p.items) data = joinItems(p.items);
  if (p.table) data = tableData(p.table);
  if (p.tick) data = tickData(p.tick);
  if (p.flow) data = flowData(p.flow);
  if (p.vung !== undefined) data = p.vung.trim() ? `trong ${p.vung.trim()}` : '';
  if (def.fixedData) data = def.fixedData;
  const name = def.fixedName ?? String(s.name ?? '').trim();
  const component = def.components.length === 1 ? def.components[0] : String(s.component ?? '').trim();
  for (const [what, v] of [['tên', name], ['dữ liệu', data]] as const) {
    if (v.includes('|')) return { error: `Không gõ ký tự | trong ${what} ("${v}"): Workbench tự thêm khi lưu` };
    if (/[\r\n]/.test(v)) return { error: `${what} không được xuống dòng` };
  }
  if (!def.components.includes(component)) return { error: `Chưa chọn loại (${def.components.join(', ')})` };
  for (const f of def.fields) {
    if (f.optional || f.key === 'component') continue;
    const v = f.key === 'name' ? name : data;
    if (!v) return { error: `Chưa điền "${f.label}"` };
  }
  if (s.kind === 'kt-form' && !FORM_STATES.some((f) => f.name === name)) return { error: 'Chưa chọn loại kiểm tra' };
  if (s.kind === 'kt-trang' || (s.kind === 'kt-form' && name === 'số lỗi bắt buộc')) {
    if (!/^\d+$/.test(data)) return { error: 'Phải là một số nguyên' };
  }
  if (s.kind === 'mo-url' && !data.startsWith('/')) return { error: 'Đường dẫn phải bắt đầu bằng /' };
  const parts = [def.action, component, name, data];
  while (parts.length > 2 && parts[parts.length - 1] === '') parts.pop();
  return { line: parts.join(' | ') };
}

/** Màn hình đang đứng ở từng bước: màn mở gần nhất, hoặc màn cuối cùng mà luồng con mở */
export function screensByStep(sentences: Sentence[], flows: Flows): (string | null)[] {
  let cur: string | null = null;
  const out: (string | null)[] = [];
  for (const s of sentences) {
    out.push(cur);
    if (s.kind === 'mo-man') cur = s.name || cur;
    else if (s.kind === 'mo-url') cur = null;
    else if (s.kind === 'goi') cur = flowScreen(flows, s.name) ?? cur;
  }
  return out;
}

/** Màn cuối mà luồng mở (để lọc nhãn cho các bước sau lời gọi luồng) */
export function flowScreen(flows: Flows, name: string): string | null {
  const f = flows[name];
  if (!f) return null;
  let last: string | null = null;
  for (const st of f.steps) {
    const line = typeof st === 'string' ? st : st.line;
    const m = /^Mở \| màn hình \| (.+)$/.exec(line.trim());
    if (m) last = m[1].trim();
  }
  return last;
}

/** Danh sách loại bước kèm ví dụ của project đang chọn (project.json examples, không có thì ví dụ chung) */
export function sentencesForProject(): SentenceDef[] {
  const ex = loadProject().examples ?? {};
  return SENTENCES.map((d) => (ex[d.id] ? { ...d, example: ex[d.id] } : d));
}
