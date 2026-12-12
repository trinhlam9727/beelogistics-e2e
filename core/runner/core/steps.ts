import * as fs from 'node:fs';
import * as path from 'node:path';
import { Catalog, find, isFieldScope, namesOf, suggest } from './catalog';
import { projectRoot } from '../../paths';

export const ACTIONS = ['Mở', 'Nhập', 'Chọn', 'Tick', 'Bỏ tick', 'Bấm', 'Kiểm tra', 'Đóng', 'Gọi'] as const;

export const ACTION_COMPONENTS: Record<string, string[]> = {
  Mở: ['màn hình', 'url'],
  Nhập: ['input text', 'input number', 'input date', 'textarea'],
  Chọn: ['dropdown', 'radio'],
  Tick: ['checkbox'],
  'Bỏ tick': ['checkbox'],
  Bấm: ['nút', 'link', 'tab', 'tab con', 'menu item'],
  'Kiểm tra': ['hiển thị', 'bộ lọc', 'nút', 'cột', 'tab', 'tab con', 'trường', 'tùy chọn', 'nút khả dụng', 'bảng'],
  Đóng: ['menu', 'hộp thoại'],
  Gọi: ['luồng'],
};

const ALL_COMPONENTS = new Set(Object.values(ACTION_COMPONENTS).flat());
const SHORT_OK = new Set(['Mở', 'Nhập', 'Chọn', 'Tick', 'Bỏ tick', 'Bấm']);

export interface Step {
  action: string;
  component?: string;
  name: string;
  data: string;
  raw: string;
  line: number; // dòng trong ô Test Steps (1 là dòng đầu)
  inferred?: boolean;
  pending?: boolean;
  viaFlow?: string;
}

export interface Issue {
  line: number;
  level: 'error' | 'warn' | 'pending';
  message: string;
}

export interface FlowStep {
  if?: string;
  line: string;
}
export interface Flow {
  description?: string;
  params: string[];
  optional?: string[];
  steps: (string | FlowStep)[];
}
export type Flows = Record<string, Flow>;

export function loadFlows(file?: string): Flows {
  const p = file ?? process.env.TC_FLOWS ?? path.resolve(projectRoot(), 'config/flows.json');
  // Project chỉ có cấu hình (demo) có thể chưa khai luồng nào: coi như không có luồng
  if (!file && !process.env.TC_FLOWS && !fs.existsSync(p)) return {} as Flows;
  return (JSON.parse(fs.readFileSync(p, 'utf8')) as { flows: Flows }).flows;
}

export function parseLine(raw: string, line: number): { step?: Step; error?: string } {
  const text = raw.replace(/^\s*\d+\.\s*/, '').trim();
  if (!text) return {};
  const f = text.split('|').map((s) => s.trim());
  const action = f[0];
  if (!(ACTIONS as readonly string[]).includes(action)) {
    return { error: `hành động '${action}' không hợp lệ. Dùng một trong: ${ACTIONS.join(', ')}` };
  }
  const pending = /\[\?:/.test(text);
  const allowed = ACTION_COMPONENTS[action];
  const f1 = f[1];
  const base = { action, raw: text, line, pending };
  if (f1 !== undefined && allowed.includes(f1)) {
    return { step: { ...base, component: f1, name: f[2] ?? '', data: f.slice(3).join(' | ') } };
  }
  if (f1 !== undefined && ALL_COMPONENTS.has(f1)) {
    return { error: `component '${f1}' không dùng được với hành động '${action}' (dùng: ${allowed.join(', ')})` };
  }
  if (action === 'Gọi') return { error: `'Gọi' cần dạng: Gọi | luồng | <tên luồng> | <tham số>` };
  if (!SHORT_OK.has(action)) {
    return { error: `'${action}' cần khai báo Component (${allowed.join(', ')})` };
  }
  if (f1 === undefined || f1 === '') return { error: `thiếu tên sau hành động '${action}'` };
  return { step: { ...base, name: f1, data: f.slice(2).join(' | '), inferred: true } };
}

export function toFullForm(s: Step): string {
  const parts = [s.action, s.component ?? '?', s.name, s.data];
  while (parts.length > 2 && parts[parts.length - 1] === '') parts.pop();
  return parts.join(' | ');
}

function stripPending(s: string): string {
  return s.replace(/\[\?:[^\]]*\]/g, '').trim();
}

function splitList(s: string): string[] {
  return stripPending(s)
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean);
}

const TABLE_CONDS: { re: RegExp; cols: number[] }[] = [
  { re: /^chỉ có dòng (.+?) (là|chứa) (.+)$/, cols: [1] },
  { re: /^không có dòng (.+?) (là|chứa) (.+)$/, cols: [1] },
  { re: /^trống$/, cols: [] },
  { re: /^sắp xếp giảm dần (.+)$/, cols: [1] },
  { re: /^không có cột (.+)$/, cols: [1] },
  { re: /^số dòng không vượt Per page$/, cols: [] },
  { re: /^tổng số kết quả khớp số dòng qua các trang$/, cols: [] },
];

function unknownMsg(kind: string, name: string, cat: Catalog, comps: string[]): string {
  const other = (cat.byName.get(name) ?? []).map((e) => e.component);
  const sg = suggest(name, namesOf(cat, comps));
  let m = `${kind} '${name}' không có trong danh mục nhãn`;
  if (other.length) m += ` (có nhưng là: ${[...new Set(other)].join(', ')})`;
  if (sg.length) m += `. Có phải: ${sg.join(' / ')}?`;
  return m;
}

/** Kiểm tra một bước đã tách; có thể điền component suy ra từ danh mục. */
export function validateStep(step: Step, cat: Catalog, flows: Flows): Issue[] {
  const out: Issue[] = [];
  const err = (message: string) => out.push({ line: step.line, level: 'error', message });
  if (step.pending) out.push({ line: step.line, level: 'pending', message: `còn chỗ chưa biết: ${step.raw.match(/\[\?:[^\]]*\]/)?.[0] ?? '[?:]'}` });
  const a = step.action;
  const comps = ACTION_COMPONENTS[a];

  if (a === 'Gọi') {
    if (!flows[step.name]) err(`luồng '${step.name}' không tồn tại. Có: ${Object.keys(flows).join(', ')}`);
    return out;
  }

  if (a === 'Mở') {
    const isUrl = step.component === 'url' || step.name.startsWith('/') || (step.component === 'url' && step.data.startsWith('/'));
    if (step.component === 'url') {
      if (!step.data.startsWith('/')) err(`url phải bắt đầu bằng '/'`);
    } else if (isUrl) {
      step.component = 'url';
    } else {
      step.component = 'màn hình';
      if (!cat.screens[step.name]) {
        const sg = suggest(step.name, Object.keys(cat.screens));
        err(`màn hình '${step.name}' không có trong danh mục${sg.length ? '. Có phải: ' + sg.join(' / ') + '?' : ''}`);
      }
    }
    return out;
  }

  if (['Nhập', 'Chọn', 'Tick', 'Bỏ tick', 'Bấm'].includes(a)) {
    if (step.pending && step.name.startsWith('[?:')) return out;
    const found = find(cat, step.name, step.component ? [step.component] : comps);
    if (!step.component) {
      const kinds = [...new Set(found.map((e) => e.component))];
      if (kinds.length === 1) {
        step.component = kinds[0];
      } else if (kinds.length > 1) {
        err(`nhãn '${step.name}' có ở nhiều loại (${kinds.join(', ')}): ghi rõ Component`);
      } else {
        err(unknownMsg('nhãn', step.name, cat, comps));
      }
    } else if (!found.length) {
      err(unknownMsg(`${step.component}`, step.name, cat, [step.component]));
    }
    if (a === 'Nhập' && step.data === '') err(`thiếu dữ liệu để nhập (dùng '(để trống)' để xóa ô)`);
    if (a === 'Chọn') {
      if (step.data === '') err('thiếu giá trị để chọn');
      else if (!step.pending && cat.options[step.name] && !cat.options[step.name].includes(step.data) && !/^\(.*\)$/.test(step.data)) {
        err(`giá trị '${step.data}' không có trong danh sách của '${step.name}': ${cat.options[step.name].join('; ')}`);
      }
    }
    if ((a === 'Tick' || a === 'Bỏ tick') && step.name === 'Select row') {
      const m = /^dòng (.+?) = (.+)$/.exec(step.data);
      if (!m) err(`Select row cần Dữ liệu dạng 'dòng <Cột> = <giá trị>'`);
      else if (!find(cat, m[1], ['cột']).length) err(unknownMsg('cột', m[1], cat, ['cột']));
    }
    return out;
  }

  if (a === 'Đóng') {
    if (!step.name) err(`thiếu tên menu hoặc hộp thoại`);
    return out;
  }

  // Kiểm tra
  const c = step.component!;
  if (step.pending) return out;
  const data = stripPending(step.data);
  const FORM_STATE = ['lỗi bắt buộc', 'có lỗi bắt buộc', 'không có lỗi bắt buộc', 'số lỗi bắt buộc', 'tab bị khóa', 'trường bị khóa', 'nút bị khóa', 'thứ tự tab'];
  const needList = ['bộ lọc', 'nút', 'cột', 'tab', 'tab con', 'nút khả dụng', 'tùy chọn'];
  if (c === 'hiển thị' && FORM_STATE.includes(step.name)) {
    const items = splitList(step.data);
    if (!items.length) err('thiếu danh sách cần kiểm tra');
    if (step.name === 'số lỗi bắt buộc' && !/^\d+$/.test(data)) err('số lỗi phải là một số nguyên');
    const kinds: Record<string, string[]> = { 'tab bị khóa': ['tab'], 'nút bị khóa': ['nút'], 'lỗi bắt buộc': ['input text', 'dropdown'], 'có lỗi bắt buộc': ['input text', 'dropdown'], 'không có lỗi bắt buộc': ['input text', 'dropdown'], 'trường bị khóa': ['input text', 'dropdown'], 'thứ tự tab': ['tab', 'tab con'] };
    if (kinds[step.name]) for (const it of items) if (!find(cat, it, kinds[step.name]).length) err(unknownMsg(kinds[step.name][0], it, cat, kinds[step.name]));
  } else if (c === 'hiển thị') {
    if (!data) err('thiếu văn bản phải thấy');
  } else if (c === 'bảng') {
    const m = TABLE_CONDS.map((t) => ({ t, r: t.re.exec(data) })).find((x) => x.r);
    if (!m) err(`điều kiện bảng '${data}' không hợp lệ. Xem handbook mục 4`);
    else for (const i of m.t.cols) {
      const col = m.r![i];
      if (!find(cat, col, ['cột']).length) err(unknownMsg('cột', col, cat, ['cột']));
    }
  } else if (c === 'trường' && step.name && !['General Info'].includes(step.name) && !data.includes(';') && !isFieldScope(cat, step.name)) {
    if (!find(cat, step.name, ['trường']).length) err(unknownMsg('trường', step.name, cat, ['trường']));
    if (!data) err('thiếu giá trị mong đợi');
  } else if (needList.includes(c) || c === 'trường') {
    const items = splitList(step.data);
    if (!items.length) err('thiếu danh sách cần kiểm tra');
    const kindMap: Record<string, string[]> = {
      'bộ lọc': ['input text', 'dropdown'],
      nút: ['nút'],
      'nút khả dụng': ['nút'],
      cột: ['cột'],
      tab: ['tab'],
      'tab con': ['tab con'],
      trường: ['trường'],
    };
    if (c === 'tùy chọn') {
      const opts = cat.options[step.name];
      if (!opts) err(`'${step.name}' không có danh sách tùy chọn trong danh mục`);
      else for (const it of items) if (!opts.includes(it)) err(`tùy chọn '${it}' không có trong '${step.name}': ${opts.join('; ')}`);
    } else {
      for (const it of items) {
        if (!find(cat, it, kindMap[c]).length) err(unknownMsg(c, it, cat, kindMap[c]));
      }
    }
  }
  return out;
}

function parseParams(data: string, flow: Flow): { params: Record<string, string>; error?: string } {
  const params: Record<string, string> = {};
  const d = data.trim();
  if (d.includes(' = ')) {
    for (const part of d.split(';')) {
      const i = part.indexOf(' = ');
      if (i < 0) return { params, error: `tham số '${part.trim()}' phải có dạng 'Khóa = giá trị'` };
      params[part.slice(0, i).trim()] = part.slice(i + 3).trim();
    }
  } else if (d && flow.params.length >= 1) {
    params[flow.params[0]] = d;
  }
  return { params };
}

/** Mở rộng luồng và kiểm tra từng bước. Trả về các bước đã mở rộng và danh sách vấn đề. */
export function expandAndValidate(lines: string[], cat: Catalog, flows: Flows): { steps: Step[]; issues: Issue[] } {
  const steps: Step[] = [];
  const issues: Issue[] = [];
  lines.forEach((raw, idx) => {
    const lineNo = idx + 1;
    const { step, error } = parseLine(raw, lineNo);
    if (error) return void issues.push({ line: lineNo, level: 'error', message: error });
    if (!step) return;
    if (step.action !== 'Gọi') {
      issues.push(...validateStep(step, cat, flows));
      steps.push(step);
      return;
    }
    const vi = validateStep(step, cat, flows);
    issues.push(...vi);
    const flow = flows[step.name];
    if (!flow) return;
    const { params, error: pe } = parseParams(step.data, flow);
    if (pe) return void issues.push({ line: lineNo, level: 'error', message: pe });
    const known = new Set([...flow.params, ...(flow.optional ?? [])]);
    for (const k of Object.keys(params)) {
      if (!known.has(k)) issues.push({ line: lineNo, level: 'error', message: `luồng '${step.name}' không có tham số '${k}'. Có: ${[...known].join('; ')}` });
    }
    for (const k of flow.params) {
      if (!(k in params)) issues.push({ line: lineNo, level: 'error', message: `luồng '${step.name}' thiếu tham số '${k}'` });
    }
    for (const fs of flow.steps) {
      const tpl = typeof fs === 'string' ? fs : fs.line;
      if (typeof fs !== 'string' && fs.if && !(fs.if in params)) continue;
      const text = tpl.replace(/\{([^}]+)\}/g, (_, k) => params[k] ?? `{${k}}`);
      const r = parseLine(text, lineNo);
      if (r.error) {
        issues.push({ line: lineNo, level: 'error', message: `trong luồng '${step.name}': ${r.error}` });
        continue;
      }
      if (!r.step) continue;
      r.step.viaFlow = step.name;
      const sub = validateStep(r.step, cat, flows).map((i) => ({ ...i, message: `[luồng ${step.name}] ${i.message}` }));
      issues.push(...sub.filter((i) => i.level !== 'pending' || !issues.some((x) => x.level === 'pending' && x.line === lineNo && x.message === i.message)));
      steps.push(r.step);
    }
  });
  return { steps, issues };
}
