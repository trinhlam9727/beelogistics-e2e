import * as fs from 'node:fs';
import * as path from 'node:path';
import type { ResultRecord, RunResultsReport } from '../runner/report/json-reporter';
import { loadPlans, type Plan, type PlanStatus } from './store';
import { inProject, projectRoot } from '../paths';

/**
 * U.9–U.11: gộp kết quả nhiều lượt Playwright thành một lần chạy, bảng tổng theo module/submodule,
 * và trạng thái plan tự chuyển (Running khi chạy, Done khi xong).
 */

const resultsDir = () => path.join(projectRoot(), 'results');
const planRunsFile = () => path.join(projectRoot(), '.runner', 'plan-runs.json');

const isFail = (t: ResultRecord) => t.status === 'failed' || t.status === 'timedOut' || t.status === 'interrupted';

/** Tổng của lần chạy; bước đăng nhập (project setup) không tính là testcase */
export function summarize(tests: ResultRecord[], durationMs: number): RunResultsReport['summary'] {
  tests = tests.filter((t) => t.module !== 'Đăng nhập');
  return {
    total: tests.length,
    passed: tests.filter((t) => t.status === 'passed').length,
    failed: tests.filter(isFail).length,
    skipped: tests.filter((t) => t.status === 'skipped').length,
    flaky: tests.filter((t) => t.flaky).length,
    durationMs,
  };
}

export interface GroupRow { module: string; submodule: string; total: number; passed: number; failed: number; skipped: number; flaky: number }

/** Tổng theo module › submodule (đăng nhập không tính là testcase) */
export function groupByModule(tests: ResultRecord[]): GroupRow[] {
  const map = new Map<string, GroupRow>();
  for (const t of tests) {
    if (t.module === 'Đăng nhập') continue;
    const key = `${t.module}\u0000${t.submodule ?? ''}`;
    const r = map.get(key) ?? { module: t.module, submodule: t.submodule ?? '', total: 0, passed: 0, failed: 0, skipped: 0, flaky: 0 };
    r.total++;
    if (t.flaky) r.flaky++;
    else if (t.status === 'passed') r.passed++;
    else if (t.status === 'skipped') r.skipped++;
    else if (isFail(t)) r.failed++;
    map.set(key, r);
  }
  return [...map.values()].sort((a, b) => (a.module + a.submodule).localeCompare(b.module + b.submodule));
}

export interface PartInfo { label: string; suiteId: string; runId: string; status: string; exitCode: number | null; planned?: number | null }
export interface MergedReport extends RunResultsReport { parts?: (PartInfo & { total: number; note?: string })[]; groups?: GroupRow[]; notRun?: number }

export function readReport(runId: string): RunResultsReport | null {
  const f = path.join(resultsDir(), runId, 'results.json');
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; }
}

/**
 * Ghi results/<runId>/results.json của cả lần chạy từ các lượt con (mỗi lượt một file Excel hoặc một suite).
 * Lượt chỉ có một phần thì phần đó đã nằm ngay ở results/<runId>/, chỉ bổ sung thông tin lượt chạy.
 */
export function mergeRun(meta: { runId: string; kind: 'suite' | 'plan'; target: string; environment: string; build?: string; startedAt: string; plan?: string }, parts: PartInfo[], logTail: string[] = []): MergedReport {
  const tests: ResultRecord[] = [];
  const outParts: MergedReport['parts'] = [];
  let envError: string | undefined;
  let notRun = 0;
  for (const p of parts) {
    const r = readReport(p.runId);
    if (r) {
      tests.push(...r.tests);
      if (r.environmentStatus === 'ENVIRONMENT_ERROR') envError ??= r.environmentError;
    }
    const total = r ? r.tests.filter((t) => t.module !== 'Đăng nhập').length : 0;
    const missing = p.planned != null ? Math.max(0, p.planned - total) : 0;
    notRun += missing;
    const note = !r ? (p.status === 'stopped' ? (envError ? 'Không chạy vì không đăng nhập được ở suite trước' : 'Đã dừng trước khi chạy') : 'Lượt này không ghi kết quả (xem log chi tiết)')
      : missing ? `${missing} testcase không chạy${r.environmentStatus === 'ENVIRONMENT_ERROR' ? ' vì không đăng nhập được' : p.status === 'stopped' ? ' vì đã dừng' : ''}` : undefined;
    outParts.push({ ...p, total, ...(note ? { note } : {}) });
  }
  const noResult = !tests.length && parts.some((p) => p.status === 'error' || p.status === 'failed');
  if (noResult && !envError) {
    const tail = logTail.filter((l) => l.trim() && !/^\s+at /.test(l)).slice(-3).join(' · ');
    envError = 'Không testcase nào chạy được' + (tail ? ': ' + tail : '');
  }
  const report: MergedReport = {
    runId: meta.runId,
    build: meta.build ?? process.env.APP_BUILD ?? 'unknown',
    environment: meta.environment,
    environmentStatus: envError ? 'ENVIRONMENT_ERROR' : 'OK',
    ...(envError ? { environmentError: envError } : {}),
    generatedAt: new Date().toISOString(),
    kind: meta.kind,
    target: meta.target,
    ...(meta.kind === 'suite' ? { suite: meta.target } : {}),
    ...(meta.plan ? { plan: meta.plan } : {}),
    summary: summarize(tests, Date.now() - new Date(meta.startedAt).getTime()),
    tests,
    parts: outParts,
    groups: groupByModule(tests),
    ...(notRun ? { notRun } : {}),
  };
  const dir = path.join(resultsDir(), meta.runId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify(report, null, 2), 'utf8');
  fs.writeFileSync(path.join(resultsDir(), 'latest-results.json'), JSON.stringify(report, null, 2), 'utf8');
  return report;
}

// ---------- U.10: trạng thái plan tự chuyển ----------

export interface PlanRun { status: 'Running' | 'Done' | 'Stopped' | 'Error'; runId: string; at: string; endedAt?: string }

export function planRuns(): Record<string, PlanRun> {
  try { return JSON.parse(fs.readFileSync(planRunsFile(), 'utf8')) ?? {}; } catch { return {}; }
}

export function setPlanRun(planId: string, r: PlanRun) {
  const all = planRuns();
  all[planId] = r;
  fs.mkdirSync(path.dirname(planRunsFile()), { recursive: true });
  fs.writeFileSync(planRunsFile(), JSON.stringify(all, null, 2), 'utf8');
}

/**
 * Trạng thái hiển thị của plan: lần chạy gần nhất (Running/Done) nếu mới hơn lần Lead sửa tay; Lead sửa tay sau đó thì giữ giá trị Lead chọn.
 * Lượt bị dừng hoặc lỗi không đổi trạng thái (giữ trạng thái Lead đặt).
 * Lưu ở .runner/plan-runs.json trên máy chạy, không ghi vào qa/plans.json để mỗi lần chạy không sinh thay đổi phải đồng bộ.
 */
export function effectiveStatus(p: Plan, run = planRuns()[p.id]): { status: PlanStatus; auto: boolean } {
  if (!run || (run.status !== 'Running' && run.status !== 'Done')) return { status: p.status, auto: false };
  const manualAt = p.updatedAt ? Date.parse(p.updatedAt) : 0;
  const at = Date.parse(run.endedAt ?? run.at);
  if (manualAt > at) return { status: p.status, auto: false };
  return { status: run.status, auto: true };
}

/** U.10: bảng tổng của lần chạy gần nhất của plan (theo module › submodule, kèm từng suite) */
export function planSummary(planId: string) {
  const plan = loadPlans().find((x) => x.id === planId);
  if (!plan) throw new Error('Không có plan ' + planId);
  const run = planRuns()[planId];
  const eff = effectiveStatus(plan, run);
  if (!run) return { plan: planId, status: eff, run: null };
  const r = readReport(run.runId) as MergedReport | null;
  if (!r) return { plan: planId, status: eff, run, error: run.status === 'Running' ? 'Plan đang chạy' : 'Chưa có file kết quả của lần chạy gần nhất' };
  const bySuite = new Map<string, { suite: string; total: number; passed: number; failed: number; skipped: number }>();
  for (const t of r.tests) {
    if (t.module === 'Đăng nhập') continue;
    const k = t.suite ?? '';
    const x = bySuite.get(k) ?? { suite: k, total: 0, passed: 0, failed: 0, skipped: 0 };
    x.total++;
    if (t.status === 'passed' || t.flaky) x.passed++; else if (t.status === 'skipped') x.skipped++; else x.failed++;
    bySuite.set(k, x);
  }
  return { plan: planId, status: eff, run, runId: r.runId, generatedAt: r.generatedAt, environmentStatus: r.environmentStatus, environmentError: r.environmentError, summary: r.summary, groups: groupByModule(r.tests), suites: [...bySuite.values()], parts: r.parts ?? [] };
}

/** U.15: lần chạy gần nhất có testcase của từng module/submodule (đọc tối đa `limit` lần chạy mới nhất trong results/) */
export interface UnitLastRun { runId: string; at: string; total: number; passed: number; failed: number; skipped: number }
export function lastRunsByUnit(limit = 40): Record<string, UnitLastRun> {
  const dir = inProject('results');
  const out: Record<string, UnitLastRun> = {};
  let ids: { id: string; t: number }[] = [];
  try {
    ids = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'results.json')))
      .map((d) => ({ id: d.name, t: fs.statSync(path.join(dir, d.name, 'results.json')).mtimeMs })).sort((a, b) => b.t - a.t).slice(0, limit);
  } catch { return out; }
  for (const { id, t } of ids) {
    const r = readReport(id);
    if (!r) continue;
    const by: Record<string, UnitLastRun> = {};
    for (const x of r.tests ?? []) {
      if (x.module === 'Đăng nhập') continue;
      const k = `${x.module}›${x.submodule ?? ''}`;
      const c = (by[k] ??= { runId: id, at: r.generatedAt ?? new Date(t).toISOString(), total: 0, passed: 0, failed: 0, skipped: 0 });
      c.total++;
      if (x.status === 'passed' || x.status === 'flaky') c.passed++;
      else if (x.status === 'skipped') c.skipped++;
      else c.failed++;
    }
    for (const [k, v] of Object.entries(by)) out[k] ??= v;
  }
  return out;
}
