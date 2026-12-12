import { spawn, execFile, type ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { loadPlans, loadSuites, playwrightArgs, suiteEnv, type Suite } from './store';
import { acquireRunLock, releaseRunLock } from '../runner/run-lock';
import { getMode, suiteImpact, tcOnlySuite } from './mode';
import { locateTcIds } from './tc-store';
import { selectTcIds, suiteImpactDeep } from './impact';

/**
 * QA Workbench W.3 – chạy suite hoặc plan bằng Playwright trên máy đang mở Workbench.
 * Chỉ một lượt chạy một lúc. Plan chạy lần lượt từng suite; mỗi suite ghi results/<runId>/results.json
 * qua runner/report/json-reporter.ts (RUN_ID do Workbench đặt).
 * Không tự bật ALLOW_IRREVERSIBLE: bước không đảo ngược chỉ chạy khi người chạy đã tự đặt biến này trong máy.
 */

const ROOT = process.cwd();
const RESULTS = path.join(ROOT, 'results');
const HISTORY = path.join(ROOT, '.runner', 'workbench-runs.json');
const MAX_LOG = 4000;
const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;
const RUN_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/;

export interface RunPart { suiteId: string; runId: string; exitCode: number | null; status: 'waiting' | 'running' | 'passed' | 'failed' | 'stopped' | 'error' }
export interface RunState {
  id: string;
  kind: 'suite' | 'plan';
  target: string;
  environment: string;
  build?: string;
  startedAt: string;
  endedAt?: string;
  status: 'running' | 'passed' | 'failed' | 'stopped' | 'error';
  parts: RunPart[];
  log: string[];
  logOffset: number;
}

let current: RunState | null = null;
let child: ChildProcess | null = null;
let stopRequested = false;

const stamp = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

function pushLog(line: string) {
  if (!current) return;
  current.log.push(line.replace(ANSI, ''));
  if (current.log.length > MAX_LOG) {
    const drop = current.log.length - MAX_LOG;
    current.log.splice(0, drop);
    current.logOffset += drop;
  }
}

function saveHistory(st: RunState) {
  let list: unknown[] = [];
  try { list = JSON.parse(fs.readFileSync(HISTORY, 'utf8')); } catch { /* chưa có */ }
  const { log: _l, logOffset: _o, ...rest } = st;
  list = [rest, ...(Array.isArray(list) ? list : [])].slice(0, 100);
  fs.mkdirSync(path.dirname(HISTORY), { recursive: true });
  fs.writeFileSync(HISTORY, JSON.stringify(list, null, 2), 'utf8');
}

export function runHistory(): unknown[] {
  try { const l = JSON.parse(fs.readFileSync(HISTORY, 'utf8')); return Array.isArray(l) ? l : []; } catch { return []; }
}

function runSuite(s: Suite, part: RunPart, base: Record<string, string>): Promise<number | null> {
  let cli: string;
  try {
    cli = require.resolve('@playwright/test/cli', { paths: [ROOT] });
  } catch {
    pushLog('Chưa cài @playwright/test (chạy npm ci)');
    return Promise.resolve(null);
  }
  const args = ['test', ...playwrightArgs(s)];
  // Chặn lớp thứ hai cho người mới: loại mọi test gắn @ghi-du-lieu (tests/tc.spec.ts)
  if (getMode() === 'nguoi-moi') args.push('--grep-invert', '@ghi-du-lieu');
  const env = { ...process.env, ...base, ...suiteEnv(s), RUN_ID: part.runId, FORCE_COLOR: '0', RUN_LOCK_PARENT: String(process.pid) };
  pushLog(`$ npx playwright ${args.slice(1).map((a) => (/\s|[()|?*]/.test(a) ? JSON.stringify(a) : a)).join(' ')}`);
  if (suiteEnv(s).TC_FILE) pushLog(`  TC_FILE=${suiteEnv(s).TC_FILE}`);
  return new Promise((resolve) => {
    child = spawn(process.execPath, [cli, ...args], { cwd: ROOT, env, windowsHide: true });
    let buf = '';
    const onData = (d: Buffer) => {
      buf += d.toString('utf8');
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? '';
      for (const l of lines) pushLog(l);
    };
    child.stdout?.on('data', onData);
    child.stderr?.on('data', onData);
    child.on('error', (e) => { pushLog('Không chạy được Playwright: ' + e.message); });
    child.on('close', (code) => {
      if (buf) pushLog(buf);
      child = null;
      resolve(code);
    });
  });
}

/** Bắt đầu chạy. Trả lỗi nếu đang có lượt khác chạy hoặc không có suite/plan. */
/**
 * Suite chỉ ghi mã TC (không chọn file Excel): tìm file chứa từng mã rồi tách thành từng lượt, mỗi lượt một file (K2).
 * Suite khác giữ nguyên.
 */
async function expandSuites(list: Suite[]): Promise<{ list: Suite[]; notes: string[]; error?: string }> {
  const out: Suite[] = [];
  const notes: string[] = [];
  for (const s of list) {
    if (!tcOnlySuite(s)) { out.push(s); continue; }
    const r = await locateTcIds(s.filter.tcIds ?? []);
    if (r.missing.length) notes.push(`${s.id}: không tìm thấy ${r.missing.join(', ')} trong file Excel nào ở specs/`);
    if (r.duplicates.length) notes.push(`${s.id}: mã có ở nhiều file, dùng file trong specs/modules/: ${r.duplicates.join('; ')}`);
    if (!r.byFile.size) return { list: [], notes, error: `${s.id}: không tìm thấy mã TC nào trong các file Excel (${(s.filter.tcIds ?? []).join(', ')})` };
    let parts = 0;
    for (const [file, ids] of r.byFile) {
      // G-07: mã chưa tự động hoặc đổi trạng thái (ở chromium) không chạy; file không còn mã nào thì bỏ hẳn lượt đó
      const sel = await selectTcIds(file, ids, s, false);
      for (const x of sel.excluded) notes.push(`${s.id}: bỏ ${x.id} – ${x.reason}`);
      if (!sel.run.length) { notes.push(`${s.id}: không có testcase nào chạy được trong ${file}, bỏ lượt file này`); continue; }
      out.push({ ...s, filter: { ...s.filter, files: ['tests/tc.spec.ts'], tcIds: sel.run, tcFile: file } });
      notes.push(`${s.id}: ${sel.run.length} TC trong ${file}`);
      parts++;
    }
    if (!parts) return { list: [], notes, error: `${s.id}: không có testcase nào chạy được` };
  }
  return { list: out, notes };
}

export async function startRun(kind: 'suite' | 'plan', target: string): Promise<{ ok: boolean; error?: string; run?: RunState }> {
  if (current?.status === 'running') return { ok: false, error: `Đang chạy ${current.target}, đợi xong hoặc bấm Dừng` };
  const suites = loadSuites();
  let list: Suite[] = [];
  let environment = (process.env.TEST_ENV ?? 'test').toLowerCase();
  let build: string | undefined;
  if (kind === 'suite') {
    const s = suites.find((x) => x.id === target);
    if (!s) return { ok: false, error: 'Không có suite ' + target };
    list = [s];
  } else {
    const p = loadPlans().find((x) => x.id === target);
    if (!p) return { ok: false, error: 'Không có plan ' + target };
    const missing = p.suites.filter((id) => !suites.some((x) => x.id === id));
    if (missing.length) return { ok: false, error: 'Plan có suite không tồn tại: ' + missing.join(', ') };
    list = p.suites.map((id) => suites.find((x) => x.id === id)!);
    environment = p.environment;
    build = p.build;
  }
  const ex = await expandSuites(list);
  if (ex.error) return { ok: false, error: ex.error + (ex.notes.length ? '. ' + ex.notes.join('; ') : '') };
  list = ex.list;
  if (getMode() === 'nguoi-moi') {
    const checked = await Promise.all(list.map(async (x) => ({ s: x, i: await suiteImpactDeep(x) })));
    const blocked = checked.filter((x) => !x.i.readOnly);
    if (blocked.length) {
      return {
        ok: false,
        error: 'Chế độ người mới chỉ chạy suite chỉ đọc. ' + blocked.map((b) => `${b.s.id}: ${b.i.reason}`).join('; ') +
          '. Nhờ Lead QA chạy, hoặc Lead QA chuyển máy sang chế độ nâng cao.',
      };
    }
  }
  const id = `wb-${target.toLowerCase()}-${stamp()}`;
  // Khóa cả thư mục cho trọn lượt (cả plan), để lượt chạy từ dòng lệnh hay Workbench khác không chen vào giữa
  const lock = acquireRunLock(`Workbench ${kind} ${target}`);
  if (!lock.ok) return { ok: false, error: lock.error };
  current = {
    id, kind, target, environment, build,
    startedAt: new Date().toISOString(),
    status: 'running',
    parts: list.map((s, i) => ({ suiteId: s.filter.tcFile && tcOnlySuite(s) ? `${s.id} · ${path.basename(s.filter.tcFile)}` : s.id, runId: list.length === 1 ? id : `${id}-${s.id.toLowerCase()}-${i + 1}`, exitCode: null, status: 'waiting' })),
    log: [],
    logOffset: 0,
  };
  stopRequested = false;
  const st = current;
  const base: Record<string, string> = { TEST_ENV: environment };
  if (build) base.APP_BUILD = build;
  pushLog(`Bắt đầu ${kind} ${target} trên môi trường ${environment}${build ? ', build ' + build : ''} (${list.length} suite)`);
  for (const n of ex.notes) pushLog('· ' + n);
  if (process.env.ALLOW_IRREVERSIBLE === '1') pushLog('Chú ý: máy đang đặt ALLOW_IRREVERSIBLE=1, các bước không đảo ngược sẽ chạy thật');
  (async () => {
    for (let i = 0; i < list.length; i++) {
      const part = st.parts[i];
      if (stopRequested) { part.status = 'stopped'; continue; }
      part.status = 'running';
      pushLog('');
      pushLog(`=== Suite ${part.suiteId} (${i + 1}/${list.length}) → results/${part.runId}/results.json`);
      const code = await runSuite(list[i], part, base);
      part.exitCode = code;
      part.status = stopRequested ? 'stopped' : code === 0 ? 'passed' : code === null ? 'error' : 'failed';
      pushLog(`=== Suite ${part.suiteId}: ${part.status}${code !== null ? ' (mã thoát ' + code + ')' : ''}`);
    }
    st.endedAt = new Date().toISOString();
    st.status = stopRequested ? 'stopped' : st.parts.some((p) => p.status === 'error') ? 'error' : st.parts.every((p) => p.status === 'passed') ? 'passed' : 'failed';
    pushLog(`Kết thúc: ${st.status}`);
    saveHistory(st);
  })().catch((e) => {
    pushLog('Lỗi: ' + String(e));
    st.status = 'error';
    st.endedAt = new Date().toISOString();
  }).finally(releaseRunLock);
  return { ok: true, run: st };
}

export function stopRun(): { ok: boolean; error?: string } {
  if (!current || current.status !== 'running') return { ok: false, error: 'Không có lượt nào đang chạy' };
  stopRequested = true;
  pushLog('Đang dừng theo yêu cầu…');
  const c = child;
  if (c?.pid) {
    // Windows: dừng cả cây tiến trình (worker, trình duyệt) của Playwright
    if (process.platform === 'win32') execFile('taskkill', ['/pid', String(c.pid), '/T', '/F'], () => undefined);
    else c.kill('SIGINT');
  }
  return { ok: true };
}

/** Trạng thái lượt chạy hiện tại; from = số dòng log đã có ở trình duyệt */
export function runStatus(from = 0) {
  if (!current) return { run: null };
  const { log, ...rest } = current;
  const start = Math.max(0, from - current.logOffset);
  return { run: rest, log: log.slice(start), next: current.logOffset + log.length };
}

interface ResultSummary { runId: string; generatedAt: string; environment: string; build: string; environmentStatus?: string; summary: Record<string, number> }

/** Danh sách các lần chạy có results/<runId>/results.json, mới nhất trước */
export function listResults(): ResultSummary[] {
  if (!fs.existsSync(RESULTS)) return [];
  const out: ResultSummary[] = [];
  for (const d of fs.readdirSync(RESULTS, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const f = path.join(RESULTS, d.name, 'results.json');
    if (!fs.existsSync(f)) continue;
    try {
      const r = JSON.parse(fs.readFileSync(f, 'utf8'));
      out.push({ runId: r.runId ?? d.name, generatedAt: r.generatedAt ?? '', environment: r.environment ?? '', build: r.build ?? '', environmentStatus: r.environmentStatus, summary: r.summary ?? {} });
    } catch { /* bỏ file hỏng */ }
  }
  return out.sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
}

export function readResult(runId: string): unknown {
  if (!RUN_ID_RE.test(runId) || runId.includes('..')) throw new Error('Mã lần chạy không hợp lệ');
  const f = path.join(RESULTS, runId, 'results.json');
  if (!fs.existsSync(f)) throw new Error('Không thấy results/' + runId + '/results.json');
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}
