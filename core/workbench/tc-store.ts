import * as fs from 'node:fs';
import * as path from 'node:path';
import readXlsxFile from 'read-excel-file/node';
import writeXlsxFile from 'write-excel-file/node';
import { loadCatalog, namesOf } from '../runner/core/catalog';
import { ACTION_COMPONENTS, ACTIONS, expandAndValidate, loadFlows } from '../runner/core/steps';
import { describeStep } from '../runner/core/describe';
import { projectRoot } from '../paths';

/**
 * QA Workbench W.2 – đọc/ghi testcase keyword trong file Excel ở specs/.
 * File được ghi lại toàn bộ (mọi sheet giữ dữ liệu, không giữ màu/định dạng), nên trước mỗi lần ghi
 * có bản sao lưu ở .runner/backup/. Chỉ sửa sheet TC-* có đúng bộ cột chuẩn.
 */

// Tính theo thư mục đang chạy lúc gọi (test đơn vị chạy trong thư mục tạm được)
const root = () => projectRoot();
const specsDir = () => path.join(root(), 'specs');
const backupDir = () => path.join(root(), '.runner', 'backup');

export const HEADERS = [
  'STT', 'TestcaseID', 'Function', 'Coverage Category', 'Case', 'Summary', 'Role', 'Severity', 'Priority',
  'Requirement Ref', 'Precondition', 'Test Steps', 'Input Data', 'Expected Results', 'Status', 'Note', 'BugID',
] as const;
const WIDTHS = [6, 16, 18, 16, 12, 42, 12, 10, 9, 14, 30, 60, 28, 36, 10, 30, 14];

export type TcFields = Partial<Record<(typeof HEADERS)[number], string>>;

export interface TcCase {
  sheet: string;
  row: number;
  id: string;
  summary: string;
  priority: string;
  auto: 'Yes' | 'No' | '';
  bugKnown: boolean;
  fields: TcFields;
}

export type Cell = string | number | boolean | Date | null;
export type SheetData = { sheet: string; data: Cell[][] };

export const txt = (v: unknown) => (v === null || v === undefined ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : String(v));

/** Đường dẫn tương đối trong specs/ → đường dẫn tuyệt đối; chặn ra ngoài specs/ */
export function resolveSpec(rel: string): string {
  const abs = path.resolve(root(), rel);
  if (!abs.startsWith(specsDir() + path.sep) || !/\.xlsx$/i.test(abs) || path.basename(abs).startsWith('~$')) {
    throw new Error('Chỉ làm việc với file .xlsx trong thư mục specs/');
  }
  return abs;
}

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('~$') || e.name === '_archive') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (/\.xlsx$/i.test(e.name)) out.push(p);
  }
  return out;
}

export async function readAll(abs: string): Promise<SheetData[]> {
  return (await readXlsxFile(abs)) as unknown as SheetData[];
}

export function headOf(ws: SheetData) {
  return (ws.data[0] ?? []).map((v) => txt(v).trim());
}

/** Sheet TC-* có đủ cột chuẩn theo đúng thứ tự thì sửa được */
export function isEditableSheet(ws: SheetData) {
  if (!/^TC-/.test(ws.sheet)) return false;
  const h = headOf(ws);
  return HEADERS.every((c, i) => h[i] === c);
}

export async function listTcFiles() {
  const out = [];
  for (const abs of walk(specsDir())) {
    try {
      const sheets = await readAll(abs);
      const tcSheets = sheets.filter((s) => /^TC-/.test(s.sheet) && headOf(s).includes('Test Steps'));
      if (!tcSheets.length) continue;
      out.push({
        file: path.relative(root(), abs).replace(/\\/g, '/'),
        sheets: tcSheets.map((s) => ({ name: s.sheet, editable: isEditableSheet(s), cases: s.data.slice(1).filter((r) => txt(r[headOf(s).indexOf('TestcaseID')]).trim()).length })),
      });
    } catch {
      // file Excel hỏng hoặc đang khóa: bỏ qua
    }
  }
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

export async function listCases(rel: string): Promise<TcCase[]> {
  const sheets = await readAll(resolveSpec(rel));
  const out: TcCase[] = [];
  for (const ws of sheets) {
    if (!/^TC-/.test(ws.sheet)) continue;
    const h = headOf(ws);
    if (!h.includes('Test Steps') || !h.includes('TestcaseID')) continue;
    for (let r = 1; r < ws.data.length; r++) {
      const row = ws.data[r];
      const fields: TcFields = {};
      h.forEach((name, i) => { if ((HEADERS as readonly string[]).includes(name)) (fields as any)[name] = txt(row[i]); });
      const id = (fields.TestcaseID ?? '').trim();
      if (!id) continue;
      const note = fields.Note ?? '';
      const m = /^\s*\[Auto:\s*(Yes|No)/i.exec(note);
      out.push({
        sheet: ws.sheet, row: r + 1, id, summary: fields.Summary ?? '', priority: fields.Priority ?? '',
        auto: m ? ((m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()) as 'Yes' | 'No') : '',
        bugKnown: /^\s*\[Auto:[^\]]*\|\s*Bug-known/i.test(note),
        fields,
      });
    }
  }
  return out;
}

/** Danh mục cho dropdown của form */
export function catalogForForm() {
  const cat = loadCatalog();
  const flows = loadFlows();
  const names: Record<string, string[]> = {};
  for (const comps of Object.values(ACTION_COMPONENTS)) for (const c of comps) names[c] = [...new Set(namesOf(cat, [c]))].sort();
  names['màn hình'] = Object.keys(cat.screens).sort();
  names['luồng'] = Object.keys(flows).sort();
  return {
    actions: ACTIONS,
    actionComponents: ACTION_COMPONENTS,
    names,
    flows: Object.fromEntries(Object.entries(flows).map(([k, f]) => [k, { description: f.description ?? '', params: f.params, optional: f.optional ?? [] }])),
    options: cat.options,
    screens: Object.keys(cat.screens).length,
  };
}

/** Kiểm tra các dòng bước như lint-tc, kèm diễn giải từng bước */
export function validateSteps(lines: string[], auto: string) {
  const cat = loadCatalog();
  const flows = loadFlows();
  const clean = lines.map((l) => l.trim()).filter(Boolean);
  const { steps, issues } = expandAndValidate(clean, cat, flows);
  const extra: { line: number; level: 'error' | 'warn'; message: string }[] = [];
  if (auto === 'Yes') {
    if (!steps.some((s) => s.action === 'Kiểm tra')) extra.push({ line: 0, level: 'error', message: 'TC [Auto: Yes] cần ít nhất một bước Kiểm tra' });
    if (steps.some((s) => s.pending)) extra.push({ line: 0, level: 'error', message: 'Còn chỗ [?: …]: đổi Auto thành No hoặc trả lời chỗ đó' });
  }
  if (!clean.length) extra.push({ line: 0, level: 'error', message: 'Chưa có bước nào' });
  return {
    issues: [...issues, ...extra],
    steps: steps.map((s) => ({ line: s.line, viaFlow: s.viaFlow ?? null, text: describeStep(s) })),
    ok: ![...issues, ...extra].some((i) => i.level === 'error'),
  };
}

export function backup(abs: string) {
  fs.mkdirSync(backupDir(), { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = path.join(backupDir(), `${path.basename(abs, '.xlsx')}-${stamp}.xlsx`);
  fs.copyFileSync(abs, dest);
  return path.relative(root(), dest).replace(/\\/g, '/');
}

export function lockedByExcel(abs: string) {
  return fs.existsSync(path.join(path.dirname(abs), '~$' + path.basename(abs)));
}

export async function writeAll(abs: string, sheets: SheetData[]) {
  const toCell = (v: Cell) => {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return { value: v, type: Number };
    if (typeof v === 'boolean') return { value: v, type: Boolean };
    if (v instanceof Date) return { value: v, type: Date, format: 'yyyy-mm-dd' };
    return { value: String(v), type: String, wrap: true };
  };
  await (writeXlsxFile as any)(
    sheets.map((s) => ({
      sheet: s.sheet,
      data: s.data.map((r, i) => r.map((c) => (i === 0 && c != null ? { value: String(c), fontWeight: 'bold', backgroundColor: '#DCE6F1' } : toCell(c)))),
      columns: isEditableSheet(s) ? WIDTHS.map((width) => ({ width })) : undefined,
      stickyRowsCount: 1,
    })),
  ).toFile(abs);
}

const ID_RE = /^[A-Z][A-Z0-9]*(?:[-_][A-Z0-9]+)+$/;

export interface SaveInput {
  file: string;
  sheet: string;
  /** Mã cũ khi sửa; bỏ trống khi thêm mới */
  originalId?: string;
  fields: TcFields;
  steps: string[];
  auto: 'Yes' | 'No';
  bugKnown?: boolean;
  noteText?: string;
  /** U.6: tiền tố mã tự sinh của Module › Submodule (vd TC-SALES-QUO). Có thì TC mới không cần gõ mã. */
  tcPrefix?: string;
}

/** U.6: mã kế tiếp TC-<MOD>[-<SUB>]-NNN, tính trên mọi sheet của file (mã cũ không theo tiền tố thì bỏ qua) */
export function nextIdIn(sheets: SheetData[], prefix: string): string {
  const re = new RegExp('^' + prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-(\\d{3,})$');
  let max = 0;
  for (const ws of sheets) {
    if (!/^TC-/.test(ws.sheet)) continue;
    const col = headOf(ws).indexOf('TestcaseID');
    if (col < 0) continue;
    for (const r of ws.data.slice(1)) { const m = re.exec(txt(r[col]).trim()); if (m) max = Math.max(max, Number(m[1])); }
  }
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

/** U.6: STT tự đánh lại 1..n theo thứ tự dòng (dòng trống mã không đánh) */
function renumber(ws: SheetData) {
  const col = HEADERS.indexOf('TestcaseID');
  let n = 0;
  for (let i = 1; i < ws.data.length; i++) if (txt(ws.data[i][col]).trim()) ws.data[i][0] = ++n;
}

export async function saveCase(input: SaveInput) {
  const abs = resolveSpec(input.file);
  if (!fs.existsSync(abs)) throw new Error('Không thấy file ' + input.file);
  if (lockedByExcel(abs)) throw new Error('File đang mở trong Excel: đóng file rồi lưu lại');
  const sheets = await readAll(abs);
  const ws = sheets.find((s) => s.sheet === input.sheet);
  if (!ws) throw new Error('Không có sheet ' + input.sheet);
  if (!isEditableSheet(ws)) throw new Error(`Sheet ${input.sheet} không đúng bộ cột chuẩn (${HEADERS.join(', ')}), không sửa từ Workbench được`);

  let id = (input.fields.TestcaseID ?? '').trim();
  if (!id && !input.originalId && input.tcPrefix) id = nextIdIn(sheets, input.tcPrefix);
  const errors: string[] = [];
  if (input.bugKnown && !(input.fields.BugID ?? '').trim()) errors.push('Đã tick "Lỗi đã biết" thì cần điền BugID');
  if (!ID_RE.test(id)) errors.push('Mã TC phải dạng CHỮ-SỐ, ví dụ TC-QUO-VIEW-001');
  if (!(input.fields.Summary ?? '').trim()) errors.push('Thiếu Summary');
  if (input.fields.Priority && !['P1', 'P2', 'P3'].includes(input.fields.Priority)) errors.push('Priority phải là P1, P2 hoặc P3');
  const idCol = HEADERS.indexOf('TestcaseID');
  const rowIdx = input.originalId ? ws.data.findIndex((r, i) => i > 0 && txt(r[idCol]).trim() === input.originalId) : -1;
  if (input.originalId && rowIdx < 0) errors.push(`Không thấy TC ${input.originalId} trong sheet ${input.sheet}`);
  const dup = sheets.some((s) => /^TC-/.test(s.sheet) && s.data.some((r, i) => {
    if (i === 0) return false;
    const h = headOf(s);
    const same = txt(r[h.indexOf('TestcaseID')]).trim() === id;
    return same && !(s === ws && i === rowIdx);
  }));
  if (dup) errors.push(`Mã ${id} đã có trong file`);
  const check = validateSteps(input.steps, input.auto);
  if (!check.ok) errors.push('Test Steps còn lỗi: xem danh sách kiểm tra');
  if (errors.length) return { ok: false, errors, check };

  const tag = `[Auto: ${input.auto}${input.bugKnown ? ' | Bug-known' : ''}]`;
  const note = [tag, (input.noteText ?? '').trim()].filter(Boolean).join(' ');
  const steps = input.steps.map((l) => l.trim()).filter(Boolean).map((l, i) => `${i + 1}. ${l.replace(/^\s*\d+\.\s*/, '')}`).join('\n');
  const values: Record<string, string> = { ...(input.fields as Record<string, string>), TestcaseID: id, 'Test Steps': steps, Note: note };
  const row: Cell[] = HEADERS.map((h) => (h === 'STT' ? null : values[h]?.trim() ? values[h].trim() : null));

  const bak = backup(abs);
  // G-14: bỏ cột thừa sau 17 cột chuẩn khi cột đó không có dữ liệu (vd "Cột 1" do Excel tự thêm)
  const extra = ws.data[0].slice(HEADERS.length).map((_, k) => HEADERS.length + k)
    .filter((c) => ws.data.every((r, ri) => ri === 0 ? !txt(r[c]).trim() || /^Cột \d+$/.test(txt(r[c]).trim()) : !txt(r[c]).trim()));
  if (extra.length === ws.data[0].length - HEADERS.length) for (const r of ws.data) r.length = Math.min(r.length, HEADERS.length);
  if (rowIdx > 0) ws.data[rowIdx] = row;
  else ws.data.push(row);
  renumber(ws);
  await writeAll(abs, sheets);
  return { ok: true, id, backup: bak, check };
}

export async function deleteCase(rel: string, sheet: string, id: string) {
  const abs = resolveSpec(rel);
  if (lockedByExcel(abs)) throw new Error('File đang mở trong Excel: đóng file rồi thử lại');
  const sheets = await readAll(abs);
  const ws = sheets.find((s) => s.sheet === sheet);
  if (!ws || !isEditableSheet(ws)) throw new Error('Sheet không sửa được từ Workbench');
  const idCol = HEADERS.indexOf('TestcaseID');
  const i = ws.data.findIndex((r, k) => k > 0 && txt(r[idCol]).trim() === id);
  if (i < 0) throw new Error('Không thấy TC ' + id);
  const bak = backup(abs);
  ws.data.splice(i, 1);
  renumber(ws);
  await writeAll(abs, sheets);
  return { ok: true, backup: bak };
}

/** Tạo file keyword mới specs/workbench/TC-<Module>.xlsx với một sheet TC-<Module> rỗng */
export async function createFile(module: string) {
  const m = module.trim().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!m) throw new Error('Tên module chỉ gồm chữ, số');
  const rel = `specs/workbench/TC-${m}.xlsx`;
  const abs = resolveSpec(rel);
  if (fs.existsSync(abs)) throw new Error('File đã có: ' + rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  await writeAll(abs, [{ sheet: `TC-${m}`.slice(0, 31), data: [[...HEADERS]] }]);
  return { ok: true, file: rel, sheet: `TC-${m}`.slice(0, 31) };
}

/**
 * Đợt 2 (K2): tìm mã TC nằm ở file Excel nào, để suite chỉ cần ghi mã TC, không phải chọn file.
 * Ưu tiên file trong specs/modules/; mã có ở nhiều file thì lấy file module, còn lại báo trùng.
 */
export async function locateTcIds(ids: string[]): Promise<{ byFile: Map<string, string[]>; missing: string[]; duplicates: string[] }> {
  const want = new Set(ids.map((x) => x.trim()).filter(Boolean));
  const where = new Map<string, string[]>();
  for (const abs of walk(specsDir())) {
    let sheets;
    try { sheets = await readAll(abs); } catch { continue; }
    const rel = path.relative(root(), abs).replace(/\\/g, '/');
    for (const ws of sheets) {
      if (!/^TC-/.test(ws.sheet)) continue;
      const h = headOf(ws);
      const col = h.indexOf('TestcaseID');
      if (col < 0 || !h.includes('Test Steps')) continue;
      for (const row of ws.data.slice(1)) {
        const id = txt(row[col]).trim();
        if (want.has(id)) where.set(id, [...new Set([...(where.get(id) ?? []), rel])]);
      }
    }
  }
  const byFile = new Map<string, string[]>();
  const duplicates: string[] = [];
  for (const id of want) {
    const files = where.get(id);
    if (!files) continue;
    const pick = files.find((f) => f.startsWith('specs/modules/')) ?? files[0];
    if (files.length > 1) duplicates.push(`${id} (${files.join(', ')})`);
    byFile.set(pick, [...(byFile.get(pick) ?? []), id]);
  }
  return { byFile, missing: [...want].filter((id) => !where.has(id)), duplicates };
}
