import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * QA Workbench – kho Test suite và Test plan.
 * Nguồn chính là 2 file JSON trong git (qa/suites.json, qa/plans.json), sửa qua giao diện hoặc tay đều được.
 */

/** Cách chọn test cho một suite. Các điều kiện cộng dồn (AND); trong mỗi danh sách là OR. */
export interface SuiteFilter {
  /** Đường dẫn spec, ví dụ tests/smoke/e2e-fcl.spec.ts hoặc tests/tc.spec.ts */
  files?: string[];
  /** Tag Playwright, ví dụ @smoke, @menu */
  tags?: string[];
  /** Mã TC ở đầu tiêu đề test, ví dụ TC-PRS-CS-008, E2E-FCL-01 */
  tcIds?: string[];
  /** Biểu thức grep tự do (regex) */
  grep?: string;
  /** Project Playwright, mặc định chromium */
  project?: string;
  /** File Excel testcase cho tests/tc.spec.ts (biến TC_FILE), ví dụ specs/workbench/TC-Quotation.xlsx */
  tcFile?: string;
}

export interface Suite {
  id: string;
  name: string;
  module?: string;
  priority?: 'P1' | 'P2' | 'P3' | '';
  description?: string;
  owner?: string;
  filter: SuiteFilter;
  updatedAt?: string;
}

export type PlanStatus = 'Draft' | 'Ready' | 'Running' | 'Done' | 'Cancelled';

export interface Plan {
  id: string;
  name: string;
  /** Build hoặc release được test, ví dụ release-0812 */
  build?: string;
  /** test | uat (TEST_ENV) */
  environment: string;
  suites: string[];
  /** Lịch chạy mô tả bằng chữ, ví dụ "Hằng ngày 20:00" (chưa tự lên lịch) */
  schedule?: string;
  owner?: string;
  status: PlanStatus;
  startDate?: string;
  endDate?: string;
  /** Tiêu chí đạt, ví dụ "Không còn fail ngoài bug đã biết" */
  exitCriteria?: string;
  notes?: string;
  updatedAt?: string;
}

const ROOT = process.cwd();
export const SUITES_FILE = path.join(ROOT, 'qa', 'suites.json');
export const PLANS_FILE = path.join(ROOT, 'qa', 'plans.json');

const ID_RE = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+$/;
const STATUSES: PlanStatus[] = ['Draft', 'Ready', 'Running', 'Done', 'Cancelled'];
const ENVS = ['test', 'uat'];

function readJson<T>(file: string, key: string): T[] {
  if (!fs.existsSync(file)) return [];
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  return Array.isArray(raw?.[key]) ? (raw[key] as T[]) : [];
}

function writeJson(file: string, key: string, items: unknown[]) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ [key]: items }, null, 2) + '\n', 'utf8');
}

export const loadSuites = () => readJson<Suite>(SUITES_FILE, 'suites');
export const loadPlans = () => readJson<Plan>(PLANS_FILE, 'plans');

const trimList = (v: unknown) =>
  Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : typeof v === 'string' ? v.split(/[\n,]/).map((x) => x.trim()).filter(Boolean) : [];

/** Chuẩn hóa dữ liệu nhập từ form */
export function normalizeSuite(input: any): Suite {
  const f = input?.filter ?? {};
  const filter: SuiteFilter = {};
  const files = trimList(f.files);
  const tags = trimList(f.tags).map((t) => (t.startsWith('@') ? t : '@' + t));
  const tcIds = trimList(f.tcIds);
  if (files.length) filter.files = files;
  if (tags.length) filter.tags = tags;
  if (tcIds.length) filter.tcIds = tcIds;
  if (typeof f.grep === 'string' && f.grep.trim()) filter.grep = f.grep.trim();
  if (typeof f.project === 'string' && f.project.trim()) filter.project = f.project.trim();
  if (typeof f.tcFile === 'string' && f.tcFile.trim()) filter.tcFile = f.tcFile.trim().replace(/\\/g, '/');
  return {
    id: String(input?.id ?? '').trim().toUpperCase(),
    name: String(input?.name ?? '').trim(),
    module: input?.module ? String(input.module).trim() : undefined,
    priority: ['P1', 'P2', 'P3'].includes(input?.priority) ? input.priority : undefined,
    description: input?.description ? String(input.description).trim() : undefined,
    owner: input?.owner ? String(input.owner).trim() : undefined,
    filter,
  };
}

export function normalizePlan(input: any): Plan {
  return {
    id: String(input?.id ?? '').trim().toUpperCase(),
    name: String(input?.name ?? '').trim(),
    build: input?.build ? String(input.build).trim() : undefined,
    environment: String(input?.environment ?? 'test').trim().toLowerCase(),
    suites: trimList(input?.suites).map((s) => s.toUpperCase()),
    schedule: input?.schedule ? String(input.schedule).trim() : undefined,
    owner: input?.owner ? String(input.owner).trim() : undefined,
    status: STATUSES.includes(input?.status) ? input.status : 'Draft',
    startDate: input?.startDate ? String(input.startDate).trim() : undefined,
    endDate: input?.endDate ? String(input.endDate).trim() : undefined,
    exitCriteria: input?.exitCriteria ? String(input.exitCriteria).trim() : undefined,
    notes: input?.notes ? String(input.notes).trim() : undefined,
  };
}

export interface Finding { kind: 'suite' | 'plan'; id: string; level: 'error' | 'warn'; message: string }

export function validateSuite(s: Suite, all: Suite[], isNew: boolean): Finding[] {
  const out: Finding[] = [];
  const e = (message: string, level: Finding['level'] = 'error') => out.push({ kind: 'suite', id: s.id, level, message });
  if (!ID_RE.test(s.id)) e('Mã suite phải dạng CHỮ-SỐ, ví dụ SUITE-SMOKE-01');
  if (!s.name) e('Thiếu tên suite');
  if (isNew && all.some((x) => x.id === s.id)) e('Trùng mã suite');
  const f = s.filter;
  if (!f.files?.length && !f.tags?.length && !f.tcIds?.length && !f.grep) e('Suite phải có ít nhất một điều kiện chọn test (file, tag, mã TC hoặc grep)');
  for (const file of f.files ?? []) {
    if (!/^tests\/.+\.spec\.ts$/.test(file)) e(`File "${file}" phải là spec trong thư mục tests/`);
    else if (!fs.existsSync(path.join(ROOT, file))) e(`Không thấy file ${file}`);
  }
  if (f.tcFile) {
    if (!/^specs\/.+\.xlsx$/.test(f.tcFile)) e(`File testcase "${f.tcFile}" phải là .xlsx trong thư mục specs/`);
    else if (!fs.existsSync(path.join(ROOT, f.tcFile))) e(`Không thấy file ${f.tcFile}`);
    if (f.files?.length && !f.files.includes('tests/tc.spec.ts')) e('Có file testcase Excel nhưng danh sách spec thiếu tests/tc.spec.ts', 'warn');
  }
  // Mã TC trong Excel (TC-…) chỉ chạy qua tests/tc.spec.ts, và runner chỉ đọc một file Excel mỗi lượt (TC_FILE)
  // Mã TC Excel trộn với tag/grep/file khác thì Workbench không tự tìm file được (chỉ tự tìm khi suite chỉ có mã TC)
  if (f.tcIds?.some((x) => /^TC-/i.test(x)) && !f.tcFile && (f.tags?.length || f.grep || (f.files ?? []).some((x) => x !== 'tests/tc.spec.ts'))) {
    e('Suite trộn mã TC Excel với tag/grep/file khác nên Workbench không tự tìm file Excel; chọn "File testcase Excel" hoặc chỉ giữ mã TC', 'warn');
  }
  if (f.grep) {
    try { new RegExp(f.grep); } catch { e(`Grep "${f.grep}" không phải regex hợp lệ`); }
  }
  return out;
}

export function validatePlan(p: Plan, all: Plan[], suites: Suite[], isNew: boolean): Finding[] {
  const out: Finding[] = [];
  const e = (message: string, level: Finding['level'] = 'error') => out.push({ kind: 'plan', id: p.id, level, message });
  if (!ID_RE.test(p.id)) e('Mã plan phải dạng CHỮ-SỐ, ví dụ PLAN-REL-0812');
  if (!p.name) e('Thiếu tên plan');
  if (isNew && all.some((x) => x.id === p.id)) e('Trùng mã plan');
  if (!ENVS.includes(p.environment)) e(`Môi trường phải là ${ENVS.join(' hoặc ')}`);
  if (!p.suites.length) e('Plan phải có ít nhất một suite');
  for (const s of p.suites) if (!suites.some((x) => x.id === s)) e(`Không có suite ${s}`);
  const d = /^\d{4}-\d{2}-\d{2}$/;
  if (p.startDate && !d.test(p.startDate)) e('Ngày bắt đầu dạng YYYY-MM-DD');
  if (p.endDate && !d.test(p.endDate)) e('Ngày kết thúc dạng YYYY-MM-DD');
  if (p.startDate && p.endDate && p.endDate < p.startDate) e('Ngày kết thúc trước ngày bắt đầu');
  if (!p.exitCriteria) e('Nên ghi tiêu chí đạt (exit criteria)', 'warn');
  return out;
}

export function lintAll(): Finding[] {
  const suites = loadSuites();
  const plans = loadPlans();
  const out: Finding[] = [];
  const seenS = new Set<string>();
  for (const s of suites) {
    if (seenS.has(s.id)) out.push({ kind: 'suite', id: s.id, level: 'error', message: 'Trùng mã suite' });
    seenS.add(s.id);
    out.push(...validateSuite(s, suites, false));
  }
  const seenP = new Set<string>();
  for (const p of plans) {
    if (seenP.has(p.id)) out.push({ kind: 'plan', id: p.id, level: 'error', message: 'Trùng mã plan' });
    seenP.add(p.id);
    out.push(...validatePlan(p, plans, suites, false));
  }
  return out;
}

export function upsertSuite(input: any, isNew: boolean): { ok: boolean; suite?: Suite; findings: Finding[] } {
  const all = loadSuites();
  const s = normalizeSuite(input);
  const findings = validateSuite(s, all, isNew);
  if (findings.some((f) => f.level === 'error')) return { ok: false, findings };
  s.updatedAt = new Date().toISOString();
  const i = all.findIndex((x) => x.id === s.id);
  if (i >= 0) all[i] = s; else all.push(s);
  all.sort((a, b) => a.id.localeCompare(b.id));
  writeJson(SUITES_FILE, 'suites', all);
  return { ok: true, suite: s, findings };
}

export function deleteSuite(id: string): { ok: boolean; message?: string } {
  const plans = loadPlans().filter((p) => p.suites.includes(id));
  if (plans.length) return { ok: false, message: `Suite đang dùng trong plan ${plans.map((p) => p.id).join(', ')}` };
  const all = loadSuites();
  const next = all.filter((x) => x.id !== id);
  if (next.length === all.length) return { ok: false, message: 'Không có suite này' };
  writeJson(SUITES_FILE, 'suites', next);
  return { ok: true };
}

export function upsertPlan(input: any, isNew: boolean): { ok: boolean; plan?: Plan; findings: Finding[] } {
  const all = loadPlans();
  const p = normalizePlan(input);
  const findings = validatePlan(p, all, loadSuites(), isNew);
  if (findings.some((f) => f.level === 'error')) return { ok: false, findings };
  p.updatedAt = new Date().toISOString();
  const i = all.findIndex((x) => x.id === p.id);
  if (i >= 0) all[i] = p; else all.push(p);
  all.sort((a, b) => a.id.localeCompare(b.id));
  writeJson(PLANS_FILE, 'plans', all);
  return { ok: true, plan: p, findings };
}

export function deletePlan(id: string): { ok: boolean; message?: string } {
  const all = loadPlans();
  const next = all.filter((x) => x.id !== id);
  if (next.length === all.length) return { ok: false, message: 'Không có plan này' };
  writeJson(PLANS_FILE, 'plans', next);
  return { ok: true };
}

/** Biến môi trường riêng của suite khi chạy hoặc liệt kê test */
export function suiteEnv(s: Suite): Record<string, string> {
  return s.filter.tcFile ? { TC_FILE: s.filter.tcFile } : {};
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Tham số dòng lệnh Playwright để chọn đúng test của suite (dùng cho xem trước và nút Run ở phần 3) */
export function playwrightArgs(s: Suite): string[] {
  const f = s.filter;
  const args: string[] = [...(f.files ?? [])];
  // Playwright gộp nhiều --grep thành OR, nên AND giữa tag và mã TC được ghép bằng lookahead trong một regex
  const parts: string[] = [];
  if (f.tags?.length) parts.push(`(?=.*(?:${f.tags.map(esc).join('|')})(?:\\s|$))`);
  if (f.tcIds?.length) parts.push(`(?=.*\\b(?:${f.tcIds.map(esc).join('|')})\\b)`);
  if (f.grep) parts.push(`(?=.*(?:${f.grep}))`);
  if (parts.length) args.push('--grep', parts.join('') + '.*');
  args.push(`--project=${f.project ?? 'chromium'}`);
  return args;
}
