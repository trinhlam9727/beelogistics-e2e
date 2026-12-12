import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawn } from 'node:child_process';
import { loadCatalog, type Catalog } from '../runner/core/catalog';
import { ACTION_COMPONENTS, expandAndValidate, loadFlows } from '../runner/core/steps';
import { describeStep } from '../runner/core/describe';
import { acquireRunLock, releaseRunLock } from '../runner/run-lock';
import { writeReasons } from '../runner/core/impact';
import { loadModulesCfg, moduleUnits, modulesFile, type ModuleUnit } from './modules';
import { HEADERS, headOf, readAll, writeAll, nextIdIn, isEditableSheet, listCases, saveCase } from './tc-store';
import { FORM_STATES, SENTENCES, TABLE_CONDS, sentencesForProject, flowScreen, fromLine, screensByStep, toLine, type Sentence } from './sentences';
import { projectRoot } from '../paths';
import { defaultRole, excelRole, roleOptions } from '../project';
import { lastRunsByUnit } from './results';
import { audit } from './audit';
import { explainHarvestError } from './harvest-explain';

/**
 * Đợt 3 của file 07:
 * - U.6 testcase theo Module › Submodule: mỗi đơn vị một file Excel trong specs/modules/, mỗi chức năng một sheet TC-*.
 * - U.7 bước bằng câu tiếng Việt: danh mục nhãn theo màn của đơn vị, mẫu testcase, lỗi bằng câu thường.
 * - U.8 catalog theo module: trạng thái sẵn sàng, cập nhật nhãn từng submodule, testcase bị ảnh hưởng.
 */

const root = () => projectRoot();

export function getUnit(key: string): ModuleUnit {
  const u = moduleUnits().find((x) => x.key === key);
  if (!u) throw new Error('Không có module/submodule ' + key);
  return u;
}

// ---------------- U.8: độ sẵn sàng của catalog ----------------

export type Readiness = 'san-sang' | 'thieu-nhan' | 'chua-thu-thap';
export interface UnitReadiness {
  status: Readiness;
  label: string;
  screens: { name: string; elements: number; inCatalog: boolean; canHarvest: boolean }[];
  missing: string[];
}

function harvestCfg(): { screens: { name: string; url: string; kind: string }[] } {
  try { return JSON.parse(fs.readFileSync(path.join(root(), 'config', 'harvest.json'), 'utf8')); } catch { return { screens: [] }; }
}

export function unitReadiness(u: ModuleUnit, cat: Catalog = loadCatalog()): UnitReadiness {
  const hv = new Set(harvestCfg().screens.filter((s) => String(s.url ?? '').trim()).map((s) => s.name));
  const count = (n: string) => cat.elements.filter((e) => e.screen === n).length;
  const screens = [
    ...u.screens.map((n) => ({ name: n, elements: count(n), inCatalog: Boolean(cat.screens[n]), canHarvest: hv.has(n) })),
    ...u.planned.map((n) => ({ name: n, elements: 0, inCatalog: false, canHarvest: hv.has(n) })),
  ];
  const missing = screens.filter((s) => !s.inCatalog || s.elements === 0).map((s) => s.name);
  if (!u.screens.length || screens.every((s) => !s.elements)) {
    return { status: 'chua-thu-thap', label: 'Chưa thu thập nhãn: chưa viết được bước tự động', screens, missing };
  }
  if (missing.length) return { status: 'thieu-nhan', label: `Thiếu nhãn ${missing.length} màn: ${missing.join(', ')}`, screens, missing };
  return { status: 'san-sang', label: 'Sẵn sàng: đủ nhãn cho các màn của module', screens, missing };
}

// ---------------- U.6: danh sách đơn vị và file ----------------

export async function unitsOverview() {
  const cat = loadCatalog();
  const cfg = loadModulesCfg();
  const runs = lastRunsByUnit();
  const out = [];
  for (const u of moduleUnits(cfg)) {
    const abs = path.join(root(), u.file);
    let sheets: { name: string; cases: number; auto: number; editable: boolean }[] = [];
    if (fs.existsSync(abs)) {
      try {
        const all = await readAll(abs);
        const cases = await listCases(u.file);
        sheets = all.filter((s) => /^TC-/.test(s.sheet) && headOf(s).includes('Test Steps')).map((s) => ({
          name: s.sheet,
          cases: cases.filter((c) => c.sheet === s.sheet).length,
          auto: cases.filter((c) => c.sheet === s.sheet && c.auto === 'Yes').length,
          editable: isEditableSheet(s),
        }));
      } catch { /* file hỏng hoặc đang mở: hiện như chưa có sheet */ }
    }
    out.push({
      key: u.key, moduleId: u.moduleId, moduleName: u.moduleName, subId: u.subId ?? null, subName: u.subName ?? null,
      label: u.label, role: u.role, roleLabel: ROLE_LABEL(u.role), file: u.file, exists: fs.existsSync(abs), tcPrefix: u.tcPrefix,
      sheets, cases: sheets.reduce((a, s) => a + s.cases, 0), auto: sheets.reduce((a, s) => a + s.auto, 0),
      readiness: unitReadiness(u, cat),
      lastRun: runs[`${u.moduleName}›${u.subName ?? ''}`] ?? null,
    });
  }
  return { modules: cfg.modules.map((m) => ({ id: m.id, name: m.name, hasSub: Boolean(m.submodules?.length) })), units: out };
}

/** Tên sheet cho một chức năng: TC-<tên>, bỏ ký tự Excel không cho phép, tối đa 31 ký tự */
export function sheetNameFor(fn: string): string {
  const clean = fn.replace(/^TC-/i, '').replace(/[\[\]:*?/\\]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) throw new Error('Tên chức năng không được trống');
  return ('TC-' + clean).slice(0, 31).trim();
}

/** Thêm chức năng (sheet) vào file của đơn vị; file chưa có thì tạo với 17 cột chuẩn */
export async function addFunction(unitKey: string, fn: string) {
  const u = getUnit(unitKey);
  const abs = path.join(root(), u.file);
  const sheet = sheetNameFor(fn);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const sheets = fs.existsSync(abs) ? await readAll(abs) : [];
  if (sheets.some((s) => s.sheet.toLowerCase() === sheet.toLowerCase())) throw new Error(`Chức năng "${sheet}" đã có trong ${u.label}`);
  sheets.push({ sheet, data: [[...HEADERS]] });
  await writeAll(abs, sheets);
  return { ok: true, file: u.file, sheet, created: sheets.length === 1 };
}

export async function nextTcId(unitKey: string): Promise<string> {
  const u = getUnit(unitKey);
  const abs = path.join(root(), u.file);
  return nextIdIn(fs.existsSync(abs) ? await readAll(abs) : [], u.tcPrefix);
}

// ---------------- U.7: danh mục cho form câu ----------------

/** Nhãn của các màn thuộc đơn vị (và màn dùng chung), gom theo màn và component */
export function unitCatalog(unitKey: string) {
  const u = getUnit(unitKey);
  const cat = loadCatalog();
  const flows = loadFlows();
  const cfg = loadModulesCfg();
  const own = u.screens.filter((s) => cat.screens[s]);
  const shared = (cfg.shared?.screens ?? []).filter((s) => cat.screens[s] && !own.includes(s));
  const others = Object.keys(cat.screens).filter((s) => !own.includes(s) && !shared.includes(s)).sort();
  const screen = (n: string) => {
    const els: Record<string, string[]> = {};
    for (const e of cat.elements.filter((x) => x.screen === n)) (els[e.component] ??= []).includes(e.name) || els[e.component].push(e.name);
    return { name: n, menu: cat.screens[n]?.menu ?? '', elements: els };
  };
  return {
    unit: { key: u.key, label: u.label, tcPrefix: u.tcPrefix, role: u.role },
    screens: own.map(screen),
    shared: shared.map(screen),
    /** Màn của module khác: chỉ để mở lại testcase cũ dùng màn ngoài module, form không gợi ý */
    otherScreens: others,
    options: cat.options,
    flows: Object.fromEntries(Object.entries(flows).map(([k, f]) => [k, { description: f.description ?? '', params: f.params, optional: f.optional ?? [], screen: flowScreen(flows, k) }])),
    sentences: sentencesForProject(),
    formStates: FORM_STATES,
    tableConds: TABLE_CONDS.map(({ id, label }) => ({ id, label })),
    actionComponents: ACTION_COMPONENTS,
    roles: ROLE_OPTIONS(),
  };
}

/** Giá trị cho các cột chọn của form (giữ được giá trị cũ ngoài danh sách khi mở testcase cũ) */
/** G-13: vai mặc định của module (modules.json) → giá trị cột Role */
export const ROLE_LABEL = (id: string) => excelRole(id);
export const ROLE_OPTIONS = () => roleOptions();
export const CASE_OPTIONS = ['Positive', 'Negative', 'Permission', 'Boundary', 'Workflow'];
export const SEVERITY_OPTIONS = ['Critical', 'High', 'Medium', 'Low'];
export const PRIORITY_OPTIONS = ['P1', 'P2', 'P3'];
export const STATUS_OPTIONS = ['Pass', 'Fail', 'Blocked', 'Not run', 'Ngoài phạm vi'];

/** Test Steps (dòng Excel) → câu, kèm màn đang đứng ở từng bước */
export function linesToSentences(lines: string[]) {
  const cat = loadCatalog();
  const flows = loadFlows();
  const sentences = lines.map((l) => l.trim()).filter(Boolean).map((l) => fromLine(l, cat, flows));
  return { sentences, screens: screensByStep(sentences, flows) };
}

export interface PlainIssue { step: number; level: 'error' | 'warn'; message: string }

/**
 * Câu → dòng Excel và kiểm tra, lỗi báo tại bước bằng câu thường ("Bước 3: màn Order Search không có nút 'Export'").
 */
export function checkSentences(sentences: Sentence[], auto: 'Yes' | 'No', unitKey?: string) {
  const cat = loadCatalog();
  const flows = loadFlows();
  const issues: PlainIssue[] = [];
  const lines: string[] = [];
  const stepOfLine: number[] = [];
  sentences.forEach((s, i) => {
    const r = toLine(s);
    if (r.error) issues.push({ step: i + 1, level: 'error', message: `Bước ${i + 1}: ${r.error}` });
    else { lines.push(r.line!); stepOfLine.push(i + 1); }
  });
  const screens = screensByStep(sentences, flows);
  const manual = sentences.filter((s) => s.kind === 'tay').length;
  if (auto === 'Yes' && manual) issues.push({ step: 0, level: 'error', message: `Còn ${manual} bước làm tay: máy không chạy được. Đổi các bước đó sang câu có sẵn, hoặc tắt "Chạy tự động"` });
  // Kiểm tra cú pháp và nhãn bằng chính bộ kiểm của runner, chỉ với bước máy chạy
  const autoLines = lines.filter((_, k) => sentences[stepOfLine[k] - 1].kind !== 'tay');
  const autoSteps = stepOfLine.filter((n) => sentences[n - 1].kind !== 'tay');
  const { steps, issues: raw } = expandAndValidate(autoLines, cat, flows);
  for (const x of raw) {
    if (x.level === 'pending') { issues.push({ step: autoSteps[x.line - 1] ?? 0, level: auto === 'Yes' ? 'error' : 'warn', message: `Bước ${autoSteps[x.line - 1] ?? '?'}: ${x.message}` }); continue; }
    const n = autoSteps[x.line - 1] ?? 0;
    issues.push({ step: n, level: x.level === 'error' ? 'error' : 'warn', message: `Bước ${n}: ${plain(x.message, sentences[n - 1], screens[n - 1])}` });
  }
  // Nhãn có trong danh mục nhưng không thuộc màn đang đứng: nhắc kiểm tra đã mở đúng màn chưa
  sentences.forEach((s, i) => {
    const scr = screens[i];
    if (!scr || !cat.screens[scr] || !s.name || !['nhap', 'xoa-o', 'chon', 'tick', 'bo-tick', 'bam', 'kt-truong-gt'].includes(s.kind)) return;
    const comp = s.kind === 'kt-truong-gt' ? 'trường' : s.component;
    const onScreen = cat.elements.some((e) => e.screen === scr && e.name === s.name && (!comp || e.component === comp));
    const elsewhere = cat.elements.filter((e) => e.name === s.name && (!comp || e.component === comp)).map((e) => e.screen);
    if (!onScreen && elsewhere.length && !issues.some((x) => x.step === i + 1 && x.level === 'error')) {
      issues.push({ step: i + 1, level: 'warn', message: `Bước ${i + 1}: màn ${scr} không có ${comp ?? 'nhãn'} "${s.name}" (nhãn này ở màn ${[...new Set(elsewhere)].join(', ')}). Kiểm tra lại đã mở đúng màn chưa` });
    }
  });
  // Báo trước cho người mới: testcase có bước lưu/đổi dữ liệu thì chế độ Người mới không chạy (G-01)
  const writes = writeReasons(steps);
  if (auto === 'Yes' && writes.length) issues.push({ step: 0, level: 'warn', message: `Testcase có bước lưu/đổi dữ liệu trên môi trường test (${writes.slice(0, 3).join(', ')}): chế độ Người mới sẽ không chạy testcase này, Lead QA chạy ở chế độ Nâng cao` });
  if (auto === 'Yes' && !steps.some((s) => s.action === 'Kiểm tra')) issues.push({ step: 0, level: 'error', message: 'Testcase chạy tự động cần ít nhất một bước "Kiểm tra…" để máy biết thế nào là đạt' });
  if (!sentences.length) issues.push({ step: 0, level: 'error', message: 'Chưa có bước nào' });
  const unit = unitKey ? moduleUnits().find((u) => u.key === unitKey) : undefined;
  if (unit) {
    sentences.forEach((s, i) => {
      if (s.kind === 'mo-man' && s.name && cat.screens[s.name] && !unit.screens.includes(s.name) && !(loadModulesCfg().shared?.screens ?? []).includes(s.name)) {
        issues.push({ step: i + 1, level: 'warn', message: `Bước ${i + 1}: màn ${s.name} không thuộc ${unit.label}` });
      }
    });
  }
  return {
    ok: !issues.some((x) => x.level === 'error'),
    lines,
    issues: issues.sort((a, b) => a.step - b.step),
    preview: steps.map((s) => ({ text: describeStep(s), viaFlow: s.viaFlow ?? null })),
  };
}

/** Đổi câu báo lỗi kỹ thuật của runner sang câu thường, có tên màn đang đứng khi biết */
export function plain(message: string, s: Sentence | undefined, screen: string | null): string {
  let m: RegExpExecArray | null;
  if ((m = /^(.+?) '(.+?)' không có trong danh mục nhãn(.*)$/.exec(message))) {
    const what = m[1] === 'nhãn' ? 'nhãn' : m[1];
    const hint = m[3].replace(/^\s*\(có nhưng là: (.+?)\)/, ' (tên này có, nhưng là $1)').replace(/\. Có phải: (.+)\?$/, '. Có phải "$1"?');
    return (screen ? `màn ${screen} không có ${what} "${m[2]}"` : `không có ${what} "${m[2]}" trong danh mục nhãn`) + hint;
  }
  if ((m = /^màn hình '(.+?)' không có trong danh mục(.*)$/.exec(message))) return `chưa có màn "${m[1]}" trong danh mục nhãn${m[2]}`;
  if ((m = /^giá trị '(.+?)' không có trong danh sách của '(.+?)': (.+)$/.exec(message))) return `"${m[2]}" không có lựa chọn "${m[1]}". Các lựa chọn: ${m[3]}`;
  if ((m = /^tùy chọn '(.+?)' không có trong '(.+?)': (.+)$/.exec(message))) return `"${m[2]}" không có lựa chọn "${m[1]}". Các lựa chọn: ${m[3]}`;
  if ((m = /^luồng '(.+?)' thiếu tham số '(.+?)'$/.exec(message))) return `việc làm sẵn "${m[1]}" cần điền "${m[2]}"`;
  if ((m = /^luồng '(.+?)' không tồn tại/.exec(message))) return `không có việc làm sẵn "${m[1]}"`;
  if (/^\[luồng /.test(message)) return message.replace(/^\[luồng (.+?)\] /, 'trong việc làm sẵn "$1": ');
  if (/^còn chỗ chưa biết/.test(message)) return message.replace('còn chỗ chưa biết', 'còn chỗ chưa biết, cần hỏi lại');
  void s;
  return message;
}

// ---------------- U.7: mẫu testcase ----------------

export const TEMPLATES = [
  { id: 'mo-kiem-tra', label: 'Mở màn và kiểm tra cột, bộ lọc, nút', summary: 'Màn {màn} hiển thị đủ cột, bộ lọc và nút', coverage: 'UI Validation', caseType: 'Positive' },
  { id: 'tim-kiem', label: 'Tìm kiếm theo một điều kiện và kiểm tra kết quả', summary: 'Tìm kiếm trên {màn} theo một điều kiện trả đúng kết quả', coverage: 'Filter', caseType: 'Positive' },
  { id: 'chi-tiet', label: 'Mở chi tiết một bản ghi và kiểm tra trường', summary: 'Mở chi tiết từ {màn} hiển thị đúng thông tin', coverage: 'UI Validation', caseType: 'Positive' },
  { id: 'bat-buoc', label: 'Bỏ trống ô bắt buộc thì báo lỗi', summary: 'Bỏ trống ô bắt buộc trên {màn} thì báo lỗi, không lưu', coverage: 'Field Validation', caseType: 'Negative' },
  { id: 'nut-trang-thai', label: 'Kiểm tra nút theo trạng thái bản ghi', summary: 'Nút trên {màn} bấm được/không bấm được đúng theo trạng thái bản ghi', coverage: 'Business Validation', caseType: 'Positive' },
] as const;

/** Dựng các câu của mẫu cho một màn; chỗ trống để người dùng điền (form báo "Chưa điền …" đến khi đủ) */
export function buildTemplate(id: string, screen: string): { summary: string; coverage: string; caseType: string; sentences: Sentence[] } {
  const t = TEMPLATES.find((x) => x.id === id);
  if (!t) throw new Error('Không có mẫu ' + id);
  const cat = loadCatalog();
  if (!cat.screens[screen]) throw new Error(`Màn "${screen}" chưa có trong danh mục nhãn`);
  const of = (...comps: string[]) => [...new Set(cat.elements.filter((e) => e.screen === screen && comps.includes(e.component) && !e.scope).map((e) => e.name))];
  const open: Sentence = { kind: 'mo-man', component: 'màn hình', name: screen, data: '' };
  const btn = (name: string): Sentence => ({ kind: 'bam', component: 'nút', name, data: '', parts: { vung: '' } });
  const search = of('nút').find((n) => /^search$|^tìm/i.test(n)) ?? '';
  const save = of('nút').find((n) => /^save$|^lưu/i.test(n)) ?? '';
  const view = of('nút').find((n) => /view detail|xem chi tiết/i.test(n)) ?? '';
  const inputs = of('input text');
  let sentences: Sentence[] = [];
  switch (t.id) {
    case 'mo-kiem-tra':
      sentences = [
        open,
        { kind: 'kt-cot', component: 'cột', name: '', data: '', parts: { items: [...new Set(cat.elements.filter((e) => e.screen === screen && e.component === 'cột' && (!e.scope || e.scope === 'Result') && e.name !== '#').map((e) => e.name))] } },
        { kind: 'kt-bo-loc', component: 'bộ lọc', name: '', data: '', parts: { items: of('input text', 'dropdown').filter((n) => n !== 'Per page') } },
        { kind: 'kt-nut', component: 'nút', name: '', data: '', parts: { items: of('nút').filter((n) => !/^trang /.test(n)) } },
      ];
      break;
    case 'tim-kiem':
      sentences = [
        open,
        { kind: 'nhap', component: 'input text', name: inputs[0] ?? '', data: '' },
        btn(search),
        { kind: 'kt-bang', component: 'bảng', name: 'Result', data: '', parts: { table: { dk: 'chi-co', cot: inputs[0] ?? '', phep: 'chứa', giaTri: '' } } },
      ];
      break;
    case 'chi-tiet':
      sentences = [
        open,
        { kind: 'nhap', component: 'input text', name: inputs[0] ?? '', data: '' },
        btn(search),
        { kind: 'tick', component: 'checkbox', name: 'Select row', data: '', parts: { tick: { scope: 'dong', cot: inputs[0] ?? '', giaTri: '' } } },
        btn(view),
        { kind: 'kt-truong-ds', component: 'trường', name: '', data: '', parts: { items: [] } },
      ];
      break;
    case 'bat-buoc':
      sentences = [
        open,
        btn(save),
        { kind: 'kt-form', component: 'hiển thị', name: 'lỗi bắt buộc', data: '', parts: { items: [] } },
      ];
      break;
    case 'nut-trang-thai':
      sentences = [
        open,
        { kind: 'nhap', component: 'input text', name: inputs[0] ?? '', data: '' },
        btn(search),
        { kind: 'tick', component: 'checkbox', name: 'Select row', data: '', parts: { tick: { scope: 'dong', cot: inputs[0] ?? '', giaTri: '' } } },
        { kind: 'kt-nut-bam', component: 'nút khả dụng', name: '', data: '', parts: { items: [] } },
        { kind: 'kt-form', component: 'hiển thị', name: 'nút bị khóa', data: '', parts: { items: [] } },
      ];
      break;
  }
  return { summary: t.summary.replace('{màn}', screen), coverage: t.coverage, caseType: t.caseType, sentences };
}

// ---------------- U.8: testcase bị ảnh hưởng khi nhãn đổi ----------------

/** Testcase tự động của đơn vị có bước dùng nhãn không còn trong danh mục, hoặc nhãn harvest lần gần nhất không thấy */
export async function affectedTcs(unitKey: string) {
  const u = getUnit(unitKey);
  if (!fs.existsSync(path.join(root(), u.file))) return { unit: u.label, checked: 0, affected: [] as { id: string; sheet: string; problems: string[] }[], harvest: null };
  const cat = loadCatalog();
  const flows = loadFlows();
  let missing: { screen: string; component: string; name: string }[] = [];
  let harvestAt: string | null = null;
  try {
    const d = JSON.parse(fs.readFileSync(path.join(root(), 'results', 'labels-diff.json'), 'utf8')) as { at: string; screens: Record<string, { missing: { component: string; name: string }[] }> };
    harvestAt = d.at;
    for (const [screen, v] of Object.entries(d.screens)) if (u.screens.includes(screen)) missing.push(...v.missing.map((e) => ({ screen, component: e.component, name: e.name })));
  } catch { missing = []; }
  const affected: { id: string; sheet: string; problems: string[] }[] = [];
  let checked = 0;
  for (const c of await listCases(u.file)) {
    if (c.auto !== 'Yes') continue;
    checked++;
    const lines = (c.fields['Test Steps'] ?? '').split('\n').filter((x) => x.trim());
    const { steps, issues } = expandAndValidate(lines, cat, flows);
    const problems = issues.filter((x) => x.level === 'error').map((x) => `Bước ${x.line}: ${plain(x.message, undefined, null)}`);
    for (const st of steps) {
      const hit = missing.find((m) => m.name === st.name && (!st.component || m.component === st.component));
      if (hit) problems.push(`dùng ${hit.component} "${hit.name}" trên màn ${hit.screen}, lần thu thập nhãn gần nhất không thấy trên giao diện`);
    }
    if (problems.length) affected.push({ id: c.id, sheet: c.sheet, problems: [...new Set(problems)] });
  }
  return { unit: u.label, checked, affected, harvest: harvestAt };
}

// ---------------- U.8: thêm màn cần thu thập, chạy thu thập nhãn ----------------

const KINDS: Record<string, string> = { search: 'trang tìm kiếm (bộ lọc + bảng)', detail: 'trang chi tiết (có tab, trường)', form: 'biểu mẫu tạo/sửa', page: 'trang thường' };

/** Lead/Automation khai màn mới cần thu thập: thêm vào config/harvest.json và planned của đơn vị */
export function addHarvestScreen(unitKey: string, name: string, url: string, kind: string) {
  const u = getUnit(unitKey);
  const n = String(name ?? '').trim();
  const p = String(url ?? '').trim();
  if (!n || /[|;]/.test(n)) return { ok: false, error: 'Tên màn không được trống và không có ký tự | ;' };
  if (!/^\/[\w\-./%<>]*$/.test(p)) return { ok: false, error: 'Đường dẫn phải bắt đầu bằng / (phần sau tên miền, ví dụ /sales/orders)' };
  if (!KINDS[kind]) return { ok: false, error: 'Loại màn không hợp lệ' };
  const hfile = path.join(root(), 'config', 'harvest.json');
  const hv = JSON.parse(fs.readFileSync(hfile, 'utf8')) as { screens: { name: string; url: string; kind: string }[] };
  const ex = hv.screens.find((s) => s.name === n);
  if (ex) { ex.url = p; ex.kind = kind; } else hv.screens.push({ name: n, url: p, kind });
  fs.writeFileSync(hfile, JSON.stringify(hv, null, 2) + '\n', 'utf8');
  const cfg = loadModulesCfg();
  for (const m of cfg.modules) {
    const target = m.submodules?.length ? m.submodules.find((s) => `${m.id}.${s.id}` === u.key) : m.id === u.key ? m : undefined;
    if (!target) continue;
    if (!target.screens?.includes(n) && !(target.planned ?? []).includes(n)) (target.planned ??= []).push(n);
  }
  fs.writeFileSync(modulesFile(), JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  return { ok: true };
}

/** Sau khi thu thập: màn dự kiến đã có trong catalog thì chuyển sang screens của đơn vị */
export function promotePlanned(): string[] {
  const cat = loadCatalog();
  const cfg = loadModulesCfg();
  const moved: string[] = [];
  for (const m of cfg.modules) {
    for (const t of m.submodules?.length ? m.submodules : [m]) {
      const keep: string[] = [];
      for (const n of t.planned ?? []) {
        if (cat.screens[n]) { (t.screens ??= []).push(n); moved.push(n); } else keep.push(n);
      }
      t.planned = keep;
    }
  }
  if (moved.length) fs.writeFileSync(modulesFile(), JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  return moved;
}

export interface HarvestScreenProgress { name: string; status: 'cho' | 'dang' | 'xong' | 'loi'; elements?: number; error?: string }
interface HarvestJob { project?: string; unit: string; unitKey?: string; status: 'running' | 'done' | 'failed'; startedAt: string; endedAt?: string; log: string[]; screens: HarvestScreenProgress[]; skipped: string[]; moved?: string[]; error?: string }

/** Đọc một dòng của tools/harvest-labels.ts để biết tiến độ từng màn ("Đang lấy nhãn: X ... N phần tử" / "... LỖI: lý do") */
export function applyHarvestLine(j: Pick<HarvestJob, 'screens'>, line: string) {
  const m = /^Đang lấy nhãn: (.+?) \.\.\.\s*(?:(\d+) phần tử|LỖI: (.*))?\s*$/.exec(line.trim());
  if (!m) return;
  const sc = j.screens.find((x) => x.name === m[1]);
  if (!sc) return;
  if (m[2] !== undefined) { sc.status = 'xong'; sc.elements = Number(m[2]); }
  else if (m[3] !== undefined) { sc.status = 'loi'; sc.error = m[3]; }
  else sc.status = 'dang';
}
let job: HarvestJob | null = null;
const jobFile = () => path.join(root(), '.runner', 'harvest-job.json');
/** U.15.3: lưu lượt thu nhãn ra file để tải lại trang hoặc mở lại Workbench vẫn thấy trạng thái */
function saveJob(j: HarvestJob) {
  try { fs.mkdirSync(path.dirname(jobFile()), { recursive: true }); fs.writeFileSync(jobFile(), JSON.stringify(j), 'utf8'); } catch { /* không ghi được thì chỉ giữ trong bộ nhớ */ }
}

export function harvestStatus(): HarvestJob | null {
  if (job && job.project === root()) return job;
  try {
    const j = JSON.parse(fs.readFileSync(jobFile(), 'utf8')) as HarvestJob;
    // File ghi "đang chạy" mà bộ nhớ không có lượt nào: Workbench đã tắt giữa chừng
    if (j.status === 'running' && (!job || job.startedAt !== j.startedAt)) {
      j.status = 'failed'; j.error = 'Workbench đã tắt hoặc khởi động lại khi đang thu nhãn: bấm Thu lại nhãn.';
      for (const sc of j.screens ?? []) if (sc.status === 'cho' || sc.status === 'dang') { sc.status = 'loi'; sc.error = 'Bị dừng giữa chừng'; }
    }
    return j;
  } catch { return null; }
}

/** Chạy tools/harvest-labels.ts --merge cho các màn của đơn vị (chỉ đọc giao diện, không lưu dữ liệu trên TEST) */
/**
 * Thu nhãn các màn của một module/submodule. G-33: `only` = các màn người dùng tick; không gửi thì thu mọi màn có đường dẫn.
 * Màn không thuộc module hoặc chưa có đường dẫn thì từ chối cả lượt (báo bằng lời thường), không thu nửa vời.
 * Chỉ màn được chọn bị ghi lại nhãn (bộ thu chạy với --screen từng màn), màn khác trong labels.json giữ nguyên.
 */
export function startHarvest(unitKey: string, runner: (args: string[]) => ReturnType<typeof spawn> = defaultRunner, only?: string[], who = '') {
  if (job?.status === 'running') return { ok: false, error: `Đang cập nhật nhãn cho ${job.unit}, đợi xong` };
  const u = getUnit(unitKey);
  const r = unitReadiness(u);
  let names = r.screens.filter((s) => s.canHarvest).map((s) => s.name);
  let noUrl = r.screens.filter((s) => !s.canHarvest).map((s) => s.name);
  if (only) {
    const pick = [...new Set(only.map((x) => String(x ?? '').trim()).filter(Boolean))];
    if (!pick.length) return { ok: false, error: 'Chưa chọn màn nào để thu nhãn: tick ít nhất một màn.' };
    const notIn = pick.filter((n) => !r.screens.some((s) => s.name === n));
    if (notIn.length) return { ok: false, error: `Màn ${notIn.join(', ')} không thuộc ${u.label}: chọn lại trong danh sách màn của module này.` };
    const lack = pick.filter((n) => !names.includes(n));
    if (lack.length) return { ok: false, error: `Màn ${lack.join(', ')} chưa có đường dẫn nên chưa thu được: bấm Sửa để thêm đường dẫn trước.` };
    names = pick;
    noUrl = [];
  }
  if (!names.length) return { ok: false, error: `Chưa có màn nào của ${u.label} có đường dẫn để thu thập. Thêm màn (tên + đường dẫn) trước.` };
  const lock = acquireRunLock(`Workbench cập nhật nhãn ${u.label}`);
  if (!lock.ok) return { ok: false, error: lock.error };
  const cur: HarvestJob = { project: root(), unit: u.label, unitKey: u.key, status: 'running', startedAt: new Date().toISOString(), log: [`Thu thập nhãn ${names.length} màn${only ? ' đã chọn' : ''}: ${names.join(', ')}`], screens: names.map((name) => ({ name, status: 'cho' as const })), skipped: noUrl };
  if (noUrl.length) cur.log.push(`Bỏ qua (chưa có đường dẫn): ${noUrl.join(', ')}`);
  job = cur;
  saveJob(cur);
  // Vai của module chưa có phiên đăng nhập (TEST hiện chỉ có tài khoản admin/ops) thì dùng phiên ops
  const envName = (process.env.TEST_ENV ?? 'test').toLowerCase();
  const role = fs.existsSync(path.join(root(), '.auth', `${envName}-${u.role}.json`)) ? u.role : defaultRole();
  if (role !== u.role) cur.log.push(`Chưa có phiên đăng nhập vai ${u.role}, dùng phiên của vai ${role}`);
  const child = runner(['--merge', '--role', role, ...names.flatMap((n) => ['--screen', n])]);
  // "Đang lấy nhãn: X ... " in trước, số phần tử in sau trên cùng dòng: ghép theo dòng để biết màn đang chạy
  let partial = '';
  const onData = (b: Buffer) => {
    const parts = (partial + String(b)).split(/\r?\n/);
    partial = parts.pop() ?? '';
    for (const l of parts) if (l.trim()) { cur.log.push(l.trimEnd()); applyHarvestLine(cur, l); }
    if (partial.trim()) applyHarvestLine(cur, partial);
    saveJob(cur);
  };
  child.stdout?.on('data', onData);
  child.stderr?.on('data', onData);
  child.on('close', (code) => {
    releaseRunLock();
    if (partial.trim()) { cur.log.push(partial.trimEnd()); applyHarvestLine(cur, partial); }
    cur.endedAt = new Date().toISOString();
    for (const sc of cur.screens) if (sc.status === 'cho' || sc.status === 'dang') { sc.status = 'loi'; sc.error ??= 'Không chạy tới màn này (bộ thu thập dừng giữa chừng)'; }
    if (code === 0) {
      cur.moved = promotePlanned();
      if (cur.moved.length) cur.log.push(`Đã đưa vào module: ${cur.moved.join(', ')}`);
      cur.status = 'done';
    } else {
      cur.status = 'failed';
      const last = cur.log.slice(-6).join(' ');
      cur.error = explainHarvestError(last);
    }
    for (const sc of cur.screens) if (sc.status === 'loi' && sc.error) sc.error = explainHarvestError(sc.error);
    saveJob(cur);
    // U.15.4 (M6): kết quả lượt thu vào lịch sử trang Màn & nhãn
    const okN = cur.screens.filter((x) => x.status === 'xong');
    audit('labels', who, `Thu nhãn ${cur.unit}: ${cur.status === 'done' ? 'xong' : 'lỗi'}`, `${okN.length}/${cur.screens.length} màn xong${okN.length ? ' (' + okN.map((x) => `${x.name} ${x.elements ?? 0} nhãn`).join(', ') + ')' : ''}${cur.error ? '; ' + cur.error : ''}`);
  });
  return { ok: true, job: cur };
}

function defaultRunner(args: string[]) {
  const tsx = require.resolve('tsx/cli', { paths: [root(), __dirname] });
  return spawn(process.execPath, [tsx, path.join(__dirname, '..', 'tools', 'harvest-labels.ts'), ...args], { cwd: root(), env: process.env, windowsHide: true });
}

export const SCREEN_KINDS = KINDS;

// ---------------- U.6 + U.7: lưu testcase dựng bằng câu ----------------

export interface ModuleSaveInput {
  unit: string;
  sheet: string;
  originalId?: string;
  fields: Record<string, string>;
  sentences: Sentence[];
  auto: 'Yes' | 'No';
  bugKnown?: boolean;
  noteText?: string;
}

/** Lưu testcase của một Module › Submodule: mã tự sinh khi thêm mới, câu → cú pháp keyword, STT tự đánh */
export async function saveModuleCase(b: ModuleSaveInput): Promise<{ ok: boolean; id?: string; backup?: string; errors?: string[]; file?: string; check: ReturnType<typeof checkSentences> }> {
  const u = getUnit(String(b.unit ?? ''));
  const auto = b.auto === 'Yes' ? 'Yes' : 'No';
  const check = checkSentences(Array.isArray(b.sentences) ? b.sentences : [], auto, u.key);
  if (!check.ok) return { ok: false, errors: check.issues.filter((x) => x.level === 'error').map((x) => x.message), check };
  const fields = { ...(b.fields ?? {}) };
  // Mã do hệ thống quản: thêm mới thì tự sinh, sửa thì giữ nguyên mã cũ (người dùng không gõ, không đổi được mã)
  fields.TestcaseID = b.originalId ? String(b.originalId) : '';
  const r = await saveCase({ file: u.file, sheet: String(b.sheet ?? ''), originalId: b.originalId || undefined, fields, steps: check.lines, auto, bugKnown: Boolean(b.bugKnown), noteText: b.noteText, tcPrefix: u.tcPrefix });
  return { ...r, check, file: u.file };
}
