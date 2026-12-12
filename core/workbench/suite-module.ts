import * as fs from 'node:fs';
import * as path from 'node:path';
import { listCases } from './tc-store';
import { moduleUnits, type ModuleUnit } from './modules';
import { allSuites, scopeChoices, type Suite, type SuiteScope } from './store';
import { fileWriteMap, selectTcIds } from './impact';
import { tcOnlySuite } from './mode';
import { locateTcIds } from './tc-store';
import { projectRoot } from '../paths';

/**
 * U.9 (file 07 mục 7.4) – suite theo Module › Submodule.
 * Người dùng chọn module/submodule, lọc theo Priority/Case/Role, có thể tick từng testcase; không nhập ô kỹ thuật nào.
 * Runner đọc một file Excel mỗi lượt, nên suite gồm nhiều submodule được tách thành nhiều lượt (mỗi file một lượt)
 * và Workbench gộp kết quả lại thành một lần chạy (workbench/run.ts).
 * Số testcase "sẽ chạy" tính bằng đúng hàm chọn mã mà lượt chạy dùng (selectTcIds), nên con số trên form khớp runner.
 */

export interface ScopeCase {
  id: string;
  summary: string;
  priority: string;
  case: string;
  role: string;
  auto: string;
  sheet: string;
  file: string;
  unit: string;
  unitLabel: string;
}

/** Đơn vị (file Excel) thuộc phạm vi: mã module = mọi submodule; MOD.SUB hoặc MOD (module không có submodule) = một file */
export function unitsOfScope(unit: string): ModuleUnit[] {
  const u = unit.toUpperCase();
  return moduleUnits().filter((x) => x.key === u || (!u.includes('.') && x.moduleId === u));
}

const caseCache = new Map<string, { mtime: number; cases: Awaited<ReturnType<typeof listCases>> }>();
/** Đọc testcase của file, nhớ theo thời điểm sửa file (form suite/plan gọi nhiều lần) */
async function casesOf(file: string) {
  const abs = path.join(projectRoot(), file);
  const mtime = fs.statSync(abs).mtimeMs;
  const hit = caseCache.get(abs);
  if (hit && hit.mtime === mtime) return hit.cases;
  const cases = await listCases(file);
  caseCache.set(abs, { mtime, cases });
  return cases;
}

/** Mọi testcase trong các file của phạm vi (chưa lọc) */
export async function scopeCases(unit: string): Promise<ScopeCase[]> {
  const out: ScopeCase[] = [];
  for (const u of unitsOfScope(unit)) {
    if (!fs.existsSync(path.join(projectRoot(), u.file))) continue;
    for (const c of await casesOf(u.file)) {
      out.push({
        id: c.id, summary: c.summary, priority: c.priority, case: c.fields.Case ?? '', role: c.fields.Role ?? '',
        auto: c.auto, sheet: c.sheet, file: u.file, unit: u.key, unitLabel: u.label,
      });
    }
  }
  return out;
}

const norm = (v: string) => v.trim().toLowerCase();
export const splitRoles = (v: string) => v.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);

/** Testcase khớp bộ lọc Priority/Case/Role của suite (trong mỗi bộ lọc là HOẶC, giữa các bộ lọc là VÀ) */
export function matchesScope(c: ScopeCase, sc: Omit<SuiteScope, 'unit' | 'tcIds'>): boolean {
  if (sc.priority?.length && !sc.priority.some((p) => norm(p) === norm(c.priority))) return false;
  if (sc.case?.length && !sc.case.some((p) => norm(p) === norm(c.case))) return false;
  // Ô Role có thể ghi nhiều vai ("Operation, Manager"): khớp khi có một vai được chọn
  if (sc.role?.length && !sc.role.some((p) => splitRoles(c.role).some((r) => norm(r) === norm(p)))) return false;
  return true;
}

export interface ScopePart { file: string; unit: string; unitLabel: string; run: string[]; excluded: { id: string; reason: string }[] }
export interface ScopeSelection { parts: ScopePart[]; total: number; excluded: { id: string; reason: string; unitLabel: string }[]; missing: string[]; cases: number }

/**
 * Mã nào của suite theo module sẽ chạy, theo từng file. novice = chế độ người mới (bỏ testcase có bước lưu/đổi dữ liệu).
 * Mã đã tick nhưng không còn trong file (bị xóa hoặc đổi mã) trả trong missing.
 */
export async function selectScope(s: Suite, novice: boolean): Promise<ScopeSelection> {
  const sc = s.scope!;
  const all = await scopeCases(sc.unit);
  const filtered = all.filter((c) => matchesScope(c, sc));
  const ticked = sc.tcIds?.length ? new Set(sc.tcIds) : null;
  const chosen = ticked ? filtered.filter((c) => ticked.has(c.id)) : filtered;
  const missing = ticked ? [...ticked].filter((id) => !all.some((c) => c.id === id)) : [];
  // Mã tick vẫn có trong file nhưng không còn khớp bộ lọc: báo, không chạy
  const notMatching = ticked ? all.filter((c) => ticked.has(c.id) && !filtered.includes(c)) : [];
  const parts: ScopePart[] = [];
  const excluded: ScopeSelection['excluded'] = [];
  for (const c of notMatching) excluded.push({ id: c.id, reason: 'không còn khớp bộ lọc Priority/Case/Role của suite', unitLabel: c.unitLabel });
  for (const u of unitsOfScope(sc.unit)) {
    const ids = chosen.filter((c) => c.file === u.file).map((c) => c.id);
    if (!ids.length) continue;
    const sel = await selectTcIds(u.file, ids, s, novice);
    for (const x of sel.excluded) excluded.push({ ...x, unitLabel: u.label });
    parts.push({ file: u.file, unit: u.key, unitLabel: u.label, run: sel.run, excluded: sel.excluded });
  }
  return { parts, total: parts.reduce((a, p) => a + p.run.length, 0), excluded, missing, cases: chosen.length };
}

/** Suite theo module chỉ đọc khi không testcase nào được chọn có bước lưu/đổi dữ liệu */
export async function scopeImpact(s: Suite): Promise<{ readOnly: boolean; reason: string; writing: { id: string; file: string; reasons: string[] }[] }> {
  const sel = await selectScope(s, false);
  const writing: { id: string; file: string; reasons: string[] }[] = [];
  for (const p of sel.parts) {
    const m = await fileWriteMap(p.file);
    for (const id of p.run) { const r = m.writes.get(id); if (r?.length) writing.push({ id, file: p.file, reasons: r }); }
  }
  if (!writing.length) return { readOnly: true, reason: 'mọi testcase được chọn chỉ mở màn, tìm, xem, kiểm tra', writing };
  const list = writing.slice(0, 5).map((w) => `${w.id} (${w.reasons[0]})`).join('; ');
  return { readOnly: false, reason: `${writing.length} testcase có bước lưu/đổi dữ liệu: ${list}${writing.length > 5 ? '; …' : ''}`, writing };
}

/** Đơn vị (module › submodule) của một file Excel; file ngoài specs/modules thì trả tên file */
export function unitLabelOfFile(file: string): { unit: string; label: string; module: string; submodule: string } {
  const u = moduleUnits().find((x) => path.resolve(x.file) === path.resolve(file));
  if (u) return { unit: u.key, label: u.label, module: u.moduleName, submodule: u.subName ?? '' };
  return { unit: '', label: path.basename(file), module: 'Khác', submodule: '' };
}

export interface SuiteCount {
  /** null = bộ kỹ thuật (spec code): số test chỉ biết khi bấm "Xem test" */
  total: number | null;
  byUnit: { unit: string; label: string; count: number }[];
  excluded: { id: string; reason: string; unitLabel: string }[];
  missing: string[];
  technical: boolean;
}

/** Số testcase sẽ chạy của một suite, không gọi Playwright (dùng cho form suite, form plan, tiến độ) */
export async function countSuite(s: Suite, novice: boolean): Promise<SuiteCount> {
  if (s.scope) {
    const sel = await selectScope(s, novice);
    const by = new Map<string, { unit: string; label: string; count: number }>();
    for (const p of sel.parts) by.set(p.unit, { unit: p.unit, label: p.unitLabel, count: (by.get(p.unit)?.count ?? 0) + p.run.length });
    return { total: sel.total, byUnit: [...by.values()], excluded: sel.excluded, missing: sel.missing, technical: false };
  }
  if (tcOnlySuite(s)) {
    const r = await locateTcIds(s.filter.tcIds ?? []);
    const byUnit: SuiteCount['byUnit'] = [];
    const excluded: SuiteCount['excluded'] = [];
    let total = 0;
    for (const [file, ids] of r.byFile) {
      const sel = await selectTcIds(file, ids, s, novice);
      const u = unitLabelOfFile(file);
      for (const x of sel.excluded) excluded.push({ ...x, unitLabel: u.label });
      if (sel.run.length) byUnit.push({ unit: u.unit || file, label: u.label, count: sel.run.length });
      total += sel.run.length;
    }
    return { total, byUnit, excluded, missing: r.missing, technical: false };
  }
  return { total: null, byUnit: [], excluded: [], missing: [], technical: true };
}

/** U.10: tổng testcase theo module của các suite chọn vào plan */
export async function planCount(suiteIds: string[], novice: boolean) {
  const suites = allSuites();
  const rows = new Map<string, { label: string; count: number; suites: string[] }>();
  const technical: string[] = [];
  const perSuite: { id: string; total: number | null }[] = [];
  const seen = new Map<string, string>();
  const duplicates: string[] = [];
  for (const id of suiteIds) {
    const s = suites.find((x) => x.id === id);
    if (!s) continue;
    const c = await countSuite(s, novice);
    perSuite.push({ id, total: c.total });
    if (c.technical) { technical.push(id); continue; }
    for (const b of c.byUnit) {
      const r = rows.get(b.unit) ?? { label: b.label, count: 0, suites: [] };
      r.count += b.count;
      r.suites.push(id);
      rows.set(b.unit, r);
    }
    // Cùng một testcase ở hai suite của plan thì sẽ chạy hai lần: báo để người lập plan biết
    const ids = s.scope ? (await selectScope(s, novice)).parts.flatMap((p) => p.run.map((x) => `${p.file}#${x}`)) : [];
    for (const k of ids) { const o = seen.get(k); if (o && o !== id) duplicates.push(`${k.split('#')[1]} (${o}, ${id})`); else seen.set(k, id); }
  }
  const byModule = [...rows.entries()].map(([unit, r]) => ({ unit, ...r })).sort((a, b) => a.label.localeCompare(b.label));
  return { byModule, total: byModule.reduce((a, r) => a + r.count, 0), technical, perSuite, duplicates };
}

/** U.9: danh sách module/submodule cho form, kèm giá trị lọc có trong file (Priority, Case, Role) */
export async function scopeOptions() {
  const out = [];
  for (const c of scopeChoices()) {
    const cases = await scopeCases(c.unit);
    const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))].sort();
    out.push({ ...c, cases: cases.length, auto: cases.filter((x) => x.auto === 'Yes').length, priorities: uniq(cases.map((x) => x.priority)), caseValues: uniq(cases.map((x) => x.case)), roles: uniq(cases.flatMap((x) => splitRoles(x.role))) });
  }
  return out;
}

/**
 * U.9: danh sách testcase của phạm vi cho form (để tick), kèm trạng thái với suite đang soạn:
 * run = sẽ chạy; reason = vì sao không chạy (chưa tự động, đổi trạng thái, ghi dữ liệu ở chế độ người mới, không khớp bộ lọc).
 */
export async function scopeCaseList(s: Suite, novice: boolean) {
  const sc = s.scope!;
  const all = await scopeCases(sc.unit);
  const sel = await selectScope({ ...s, scope: { ...sc, tcIds: undefined } }, novice);
  const runnable = new Set(sel.parts.flatMap((p) => p.run.map((id) => p.file + '#' + id)));
  const why = new Map(sel.excluded.map((x) => [x.id, x.reason]));
  return all.map((c) => {
    const match = matchesScope(c, sc);
    const run = match && runnable.has(c.file + '#' + c.id);
    return { ...c, match, run, reason: run ? '' : match ? why.get(c.id) ?? 'không chạy' : 'không khớp bộ lọc Priority/Case/Role' };
  });
}

export { scopeChoices };
