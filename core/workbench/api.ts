import type * as http from 'node:http';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFile } from 'node:child_process';
import {
  allSuites, deletePlan, deleteSuite, lintAll, loadPlans, loadSuites, nextSuiteId, normalizePlan, normalizeSuite, playwrightArgs, suiteEnv, upsertPlan, upsertSuite, type Suite,
} from './store';
import { countSuite, planCount, scopeCaseList, scopeOptions, selectScope } from './suite-module';
import { effectiveStatus, planRuns, planSummary } from './results';
import { workbenchHtml } from './ui';
import { addFunction, addHarvestScreen, affectedTcs, buildTemplate, CASE_OPTIONS, checkSentences, harvestStatus, linesToSentences, nextTcId, PRIORITY_OPTIONS, ROLE_OPTIONS, saveModuleCase, SCREEN_KINDS, SEVERITY_OPTIONS, startHarvest, STATUS_OPTIONS, TEMPLATES, unitCatalog, unitsOverview } from './tc-module';
import { deleteScreen, saveScreen, screenImpact, screenLabels, unitScreens } from './labels';
import { browserInstalled, nextActions, unitRows, CHIP_LABEL } from './overview';
import { loadProject, requiredEnvVars } from '../project';
import dotenv from 'dotenv';
import { listResults, readResult, runHistory, runStatus, startRun, stopRun } from './run';
import { checkMachine, envFormState, installHook, saveEnvForm } from './health';
import { selectTcIds, suiteImpactDeep } from './impact';
import { syncDown, syncStatus, syncUp } from './sync';
import { getMode, hasLeadPin, setLeadPin, modeLog, noviceCanWrite, setMode, suiteImpact, tcOnlySuite } from './mode';
import { catalogForForm, createFile, deleteCase, listCases, listTcFiles, locateTcIds, saveCase, validateSteps } from './tc-store';
import { playwrightConfigArgs, specFilterArgs } from '../playwright/config-path';
import { projectRoot } from '../paths';
import { audit, readAudit, AUDIT_PAGES } from './audit';
import { addModule, addSubmodule, moveUnit, removeUnit, renameUnit } from './modules-edit';
import { environments, loginStatus, roleSessions, startLogin, switchEnv } from './session';
import { getEnvName, getUserName, setUserName } from './mode';
import { lintModules, loadModulesCfg } from './modules';
import { createProject, listProjects, switchProject } from './projects';

/** Đọc lại mỗi lần dùng: đổi project không cần khởi động lại (S.1.3) */
const ROOT = () => projectRoot();

function send(res: http.ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function readBody(req: http.IncomingMessage): Promise<any> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 1_000_000) throw new Error('Dữ liệu gửi lên quá lớn');
    chunks.push(c as Buffer);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

/** Xem trước suite; suite chỉ có mã TC thì tìm file Excel cho từng mã như khi chạy thật */
export async function previewSuite(s: Suite) {
  // U.9: suite theo module – hỏi chính Playwright (--list) từng file để xác nhận con số trên form
  if (s.scope) {
    const novice = getMode() === 'nguoi-moi';
    const sel = await selectScope(s, novice);
    const tests: { title: string; file: string; tags: string[] }[] = [];
    const errors: string[] = [];
    const args: string[] = [];
    const excluded = sel.excluded.map((x) => ({ id: x.id, reason: `${x.reason} – ${x.unitLabel}` }));
    for (const part of sel.parts) {
      if (!part.run.length) continue;
      const one = await listSuiteTests({ ...s, scope: undefined, filter: { files: ['tests/tc.spec.ts'], tcIds: part.run, tcFile: part.file } });
      for (const t of one.tests ?? []) tests.push({ ...t, file: part.file });
      if (one.error) errors.push(one.error);
      args.push(`TC_FILE=${part.file}`, ...one.args);
    }
    if (sel.missing.length) errors.push('Testcase đã tick nhưng không còn trong file: ' + sel.missing.join(', '));
    if (!tests.length && !errors.length) errors.push('Không có testcase nào sẽ chạy: xem bảng lý do bên dưới');
    return { ok: true, tests, args, excluded, planned: sel.total, ...(errors.length ? { error: errors.join('\n') } : {}) };
  }
  if (!tcOnlySuite(s)) return listSuiteTests(s);
  const r = await locateTcIds(s.filter.tcIds ?? []);
  const tests: { title: string; file: string; tags: string[] }[] = [];
  const errors: string[] = [];
  const args: string[] = [];
  const excluded: { id: string; reason: string }[] = [];
  const novice = getMode() === 'nguoi-moi';
  for (const [file, ids] of r.byFile) {
    // G-07: tính trước mã nào chạy; file không còn mã nào thì không gọi Playwright (không có lỗi "No tests found")
    const sel = await selectTcIds(file, ids, s, novice);
    for (const x of sel.excluded) excluded.push({ id: x.id, reason: `${x.reason} – ${file}` });
    if (!sel.run.length) continue;
    const one = await listSuiteTests({ ...s, filter: { ...s.filter, files: ['tests/tc.spec.ts'], tcIds: sel.run, tcFile: file } });
    for (const t of one.tests ?? []) tests.push({ ...t, file });
    if (one.error) errors.push(one.error);
    args.push(`TC_FILE=${file}`, ...one.args);
    const listed = new Set((one.tests ?? []).map((t) => t.title.split(/\s+/)[0]));
    if (!one.error) for (const id of sel.run) if (!listed.has(id)) excluded.push({ id, reason: `không khớp bộ lọc của suite (tag, project) – ${file}` });
  }
  if (r.missing.length) errors.push('Không tìm thấy trong file Excel nào: ' + r.missing.join(', '));
  if (r.duplicates.length) errors.push('Mã có ở nhiều file (dùng file trong specs/modules/): ' + r.duplicates.join('; '));
  if (r.byFile.size && !tests.length && !errors.length) errors.push('Không có testcase nào sẽ chạy: xem bảng lý do bên dưới');
  return { ok: r.byFile.size > 0, tests, args, excluded, ...(errors.length ? { error: errors.join('\n') } : {}) };
}

/**
 * "Dữ liệu trên TEST" của suite như người đang dùng sẽ thấy khi chạy.
 * Suite theo module ở chế độ người mới: lượt chạy tự bỏ testcase có bước lưu/đổi dữ liệu nên luôn chỉ đọc.
 */
async function noviceImpact(s: Suite, novice: boolean): Promise<{ readOnly: boolean; reason: string }> {
  const full = await suiteImpactDeep(s).catch(() => suiteImpact(s));
  if (!novice || !s.scope || full.readOnly) return full;
  const n = 'writing' in full ? (full as { writing: unknown[] }).writing.length : 0;
  return { readOnly: true, reason: `Chế độ người mới chỉ chạy testcase chỉ đọc: bỏ ${n} testcase có bước lưu/đổi dữ liệu (ở chế độ Nâng cao suite này có ghi dữ liệu)` };
}

/** Liệt kê test mà suite chọn (playwright --list), không chạy test. Cần config/.env.<env> như khi chạy thật. */
function listSuiteTests(s: Suite): Promise<{ ok: boolean; tests?: { title: string; file: string; tags: string[] }[]; error?: string; args: string[] }> {
  const args = [...specFilterArgs(playwrightArgs(s)), ...(getMode() === 'nguoi-moi' ? ['--grep-invert', '@ghi-du-lieu'] : [])];
  let cli: string;
  try {
    cli = require.resolve('@playwright/test/cli', { paths: [ROOT()] });
  } catch {
    return Promise.resolve({ ok: false, error: 'Chưa cài @playwright/test (npm ci)', args });
  }
  return new Promise((resolve) => {
    execFile(process.execPath, [cli, 'test', '--list', '--reporter=json', ...playwrightConfigArgs(), ...args], { cwd: ROOT(), env: { ...process.env, ...suiteEnv(s) }, maxBuffer: 50 * 1024 * 1024, timeout: 120_000 }, (err, stdout, stderr) => {
      const start = stdout.indexOf('{');
      if (start < 0) {
        const raw = stderr || stdout || String(err);
        const envMiss = /Thiếu biến (\w+) cho môi trường "([\w-]+)"/.exec(raw);
        if (envMiss) return resolve({ ok: false, error: `Máy chưa có ${envMiss[1] === 'BASE_URL' ? 'địa chỉ môi trường test' : envMiss[1]} (môi trường ${envMiss[2]}): điền ở tab Kiểm tra máy, khung Tài khoản đăng nhập`, args });
        // G-07: không đưa lỗi Playwright thô tiếng Anh cho người dùng khi chỉ là không có test nào khớp
        if (/No tests found/i.test(raw)) return resolve({ ok: true, tests: [], args });
        // Bỏ dòng ngăn xếp (at …) và tiền tố Error: để người dùng chỉ thấy câu báo
        return resolve({ ok: false, error: raw.split('\n').filter((l) => l.trim() && !/^\s+at /.test(l)).slice(0, 4).join('\n').replace(/^Error: /, ''), args });
      }
      try {
        const json = JSON.parse(stdout.slice(start));
        const tests: { title: string; file: string; tags: string[] }[] = [];
        const seen = new Set<string>();
        const walk = (suite: any, file: string) => {
          const f = suite.file ?? file;
          for (const spec of suite.specs ?? []) {
            const key = f + '::' + spec.title;
            if (seen.has(key)) continue;
            seen.add(key);
            // Bước đăng nhập (project setup) không phải testcase, không đếm (G-07, U.9)
            if (/(^|\/)setup\//.test(f) || /\.setup\.ts$/.test(f)) continue;
            tests.push({ title: spec.title, file: path.relative(ROOT(), path.resolve(ROOT(), 'tests', f)).replace(/\\/g, '/'), tags: spec.tags ?? [] });
          }
          for (const s2 of suite.suites ?? []) walk(s2, f);
        };
        for (const s1 of json.suites ?? []) walk(s1, s1.file ?? '');
        const loadErrors = (json.errors ?? []).map((e: any) => String(e.message ?? '').split('\n')[0]).filter((m: string) => !/No tests found/i.test(m));
        resolve({ ok: true, tests, args, ...(loadErrors.length ? { error: loadErrors.join('\n') } : {}) });
      } catch (e) {
        resolve({ ok: false, error: 'Không đọc được kết quả --list: ' + String(e), args });
      }
    });
  });
}

/**
 * Xử lý các route của QA Workbench. Trả về true nếu đã xử lý.
 * Route ghi (POST, DELETE) bắt buộc header x-workbench: 1 để trang web khác không gửi thay được.
 */
/** G-36: phiên bản lõi lúc Workbench khởi động và trên đĩa (đổi sau khi lấy bản mới mà chưa mở lại Workbench) */
const coreVersion = (): string => { try { return String(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).version ?? ''); } catch { return ''; } };
const STARTED_VERSION = coreVersion();
export function versionState(): { running: string; onDisk: string; stale: boolean } {
  const onDisk = coreVersion();
  return { running: STARTED_VERSION, onDisk, stale: Boolean(onDisk && STARTED_VERSION && onDisk !== STARTED_VERSION) };
}

/** Người làm thao tác: tên gửi kèm, không có thì tên đã lưu ở máy (chân menu) */
const whoOf = (b: { who?: unknown } | null | undefined) => String(b?.who ?? '').trim() || getUserName();
/** G-40: mỗi lần bấm Đăng nhập (trang 1.4 hoặc 1.7) ghi lịch sử lúc bấm và lúc có kết quả. Không bao giờ ghi mật khẩu. */
function loginAudited(role: string, who: string): { ok: boolean; error?: string } {
  const label = loadProject().roles.find((x) => x.id === role)?.label ?? role;
  const r = startLogin(role, undefined, (j) => audit('env', who, j.status === 'done' ? `Đăng nhập vai ${label}: thành công, đã lưu phiên` : `Đăng nhập vai ${label}: không thành công`, j.status === 'done' ? undefined : j.error));
  if (r.ok) audit('env', who, `Bấm đăng nhập lại vai ${label}`);
  return r;
}

/** Câu mô tả đổi tài khoản cho lịch sử: chỉ nói vai nào, ô nào; không bao giờ có giá trị */
export function describeEnvChange(changed: string[]): string {
  const roles = loadProject().roles;
  const parts = changed.map((k) => {
    if (k === 'BASE_URL') return 'địa chỉ môi trường';
    const r = roles.find((x) => x.userVar === k || x.passVar === k);
    return r ? `${r.label} (${r.passVar === k ? 'mật khẩu' : 'tên đăng nhập'})` : 'một ô khác';
  });
  return parts.join(', ');
}

/** U.15.4 (M2): số việc cần xử lý hiện trên menu */
export async function menuBadges(): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  try {
    const ov = await unitsOverview();
    out.labels = ov.units.reduce((n, u) => n + (u.readiness?.missing ?? []).length, 0);
  } catch { out.labels = 0; }
  try { out.lint = lintAll().filter((f) => f.level === 'error').length + lintModules().filter((f) => f.level === 'error').length; } catch { out.lint = 0; }
  try { const st = await syncStatus(false); out.sync = st.ok ? st.dataChanges.length : 0; } catch { out.sync = 0; }
  try { out.modules = loadModulesCfg().modules.length; } catch { out.modules = 0; }
  try { out.env = roleSessions().filter((r) => r.required && r.session === 'chua-co').length; } catch { out.env = 0; }
  return out;
}

export async function handleWorkbench(req: http.IncomingMessage, res: http.ServerResponse, url: URL): Promise<boolean> {
  const p = url.pathname;
  if (p === '/workbench' || p === '/workbench/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(workbenchHtml());
    return true;
  }
  const SCRIPTS: Record<string, string> = { '/workbench/tc.js': 'ui-tc.js', '/workbench/run.js': 'ui-run.js', '/workbench/home.js': 'ui-home.js', '/workbench/setup.js': 'ui-setup.js' };
  if (SCRIPTS[p]) {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(fs.readFileSync(path.join(__dirname, SCRIPTS[p]), 'utf8'));
    return true;
  }
  if (p === '/workbench/styles.css') {
    res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8'));
    return true;
  }
  if (!p.startsWith('/api/qa/')) return false;
  const method = req.method ?? 'GET';
  if (method !== 'GET' && req.headers['x-workbench'] !== '1') {
    send(res, 403, { error: 'Thiếu header x-workbench' });
    return true;
  }
  if (p === '/api/qa/version' && method === 'GET') return send(res, 200, versionState()), true;
  const seg = p.slice('/api/qa/'.length).split('/').map(decodeURIComponent);
  const [kind, id, action] = seg;

  // U.15.4: ngữ cảnh chân menu, số đếm menu, lịch sử thay đổi
  if (kind === 'context' && method === 'GET') {
    const p = loadProject();
    const envId = getEnvName();
    return send(res, 200, { project: { name: p.name, title: p.title }, env: environments().find((e) => e.id === envId) ?? { id: envId, label: envId.toUpperCase() }, mode: getMode(), userName: getUserName() }), true;
  }
  if (kind === 'context' && id === 'user' && method === 'POST') { const b = await readBody(req); const r = setUserName(String(b?.name ?? '')); return send(res, r.ok ? 200 : 400, r), true; }
  if (kind === 'badges' && method === 'GET') return send(res, 200, await menuBadges()), true;
  if (kind === 'audit' && method === 'GET') {
    const page = url.searchParams.get('page') ?? '';
    if (page && !AUDIT_PAGES.includes(page as never)) return send(res, 400, { error: 'Trang không có lịch sử' }), true;
    return send(res, 200, { entries: readAudit(page || undefined, Math.min(500, Number(url.searchParams.get('limit')) || 5)) }), true;
  }
  if (kind === 'projects' && method === 'GET') return send(res, 200, listProjects()), true;
  // S.5: mở project khác ngay trên Workbench (không cài lại); ai cũng đổi được, mỗi project giữ chế độ và PIN riêng
  if (kind === 'projects' && id === 'switch' && method === 'POST') {
    const b = await readBody(req);
    const fromTitle = loadProject().title;
    const who = whoOf(b);
    const r = await switchProject(String(b?.name ?? ''));
    if (r.ok && r.project && r.project.title !== fromTitle) audit('project', who, `Mở project ${r.project.title} (trước đó: ${fromTitle})`, `môi trường ${r.project.env.toUpperCase()}`);
    return send(res, r.ok ? 200 : 409, r), true;
  }
  // S.5: tạo project mới từ khung; chỉ Lead QA (chế độ Nâng cao)
  if (kind === 'projects' && !id && method === 'POST') {
    if (getMode() === 'nguoi-moi') return send(res, 403, { ok: false, error: 'Chỉ Lead QA (chế độ Nâng cao) tạo project mới' }), true;
    const b = await readBody(req);
    const r = createProject(b ?? {});
    if (r.ok) audit('project', whoOf(b), `Tạo project mới ${String(b?.title ?? '').trim()}`, `mã ${r.name}, địa chỉ test ${String(b?.baseUrl ?? '').trim()}`);
    return send(res, r.ok ? 200 : 400, r), true;
  }
  if (kind === 'modules') {
    if (method === 'GET') return send(res, 200, { cfg: loadModulesCfg(), findings: lintModules().filter((f) => f.level === 'error') }), true;
    if (method === 'POST') {
      if (getMode() === 'nguoi-moi') return send(res, 403, { ok: false, error: 'Chỉ Lead QA (chế độ Nâng cao) sửa module và submodule' }), true;
      const b = await readBody(req);
      const op = String(b?.op ?? '');
      const r = op === 'add' ? addModule(b?.name, b?.firstSub, b?.role)
        : op === 'add-sub' ? addSubmodule(String(b?.module ?? ''), b?.name)
        : op === 'rename' ? renameUnit(String(b?.key ?? ''), b?.name)
        : op === 'move' ? moveUnit(String(b?.key ?? ''), Number(b?.dir) || 1)
        : op === 'remove' ? removeUnit(String(b?.key ?? ''))
        : { ok: false, error: 'Thao tác không hợp lệ' };
      if (r.ok) audit('modules', whoOf(b), r.message ?? op);
      return send(res, r.ok ? 200 : 400, r), true;
    }
  }
  if (kind === 'env' && id === 'sessions' && method === 'GET') return send(res, 200, { env: getEnvName(), envs: environments(), roles: roleSessions(), login: loginStatus() }), true;
  if (kind === 'env' && id === 'select' && method === 'POST') {
    const b = await readBody(req);
    const from = getEnvName();
    const r = switchEnv(String(b?.env ?? ''));
    if (r.ok && from !== getEnvName()) audit('env', whoOf(b), `Đổi môi trường từ ${from.toUpperCase()} sang ${getEnvName().toUpperCase()}`);
    return send(res, r.ok ? 200 : 400, r), true;
  }
  if (kind === 'env' && id === 'login' && method === 'POST') {
    const b = await readBody(req);
    const r = loginAudited(String(b?.role ?? ''), whoOf(b));
    return send(res, r.ok ? 200 : 409, r), true;
  }

  if (kind === 'mode' && id === 'pin' && method === 'POST') {
    const b = await readBody(req);
    const r = setLeadPin(b?.pin, b?.oldPin, b?.who);
    if (r.ok) audit('mode', whoOf(b), r.created ? 'Đặt mã PIN Lead QA lần đầu' : 'Đổi mã PIN Lead QA');
    return send(res, r.ok ? 200 : 403, r), true;
  }
  if (kind === 'mode') {
    if (method === 'GET') return send(res, 200, { mode: getMode(), hasPin: hasLeadPin(), log: modeLog() }), true;
    if (method === 'POST') {
      const b = await readBody(req);
      if (b?.mode !== 'nguoi-moi' && b?.mode !== 'nang-cao') return send(res, 400, { ok: false, error: 'Chế độ không hợp lệ' }), true;
      const from = getMode();
      const r = setMode(b.mode, b.pin, b.who);
      if (r.ok && from !== r.mode) audit('mode', whoOf(b), `Đổi chế độ sang ${r.mode === 'nang-cao' ? 'Nâng cao' : 'Người mới'}`);
      return send(res, r.ok ? 200 : 403, r), true;
    }
  }
  if (kind === 'sync') {
    if (method === 'GET') return send(res, 200, await syncStatus(url.searchParams.get('fetch') !== '0')), true;
    if (method === 'POST' && id === 'up') {
      const b = await readBody(req);
      const r = await syncUp(String(b?.message ?? ''), whoOf(b));
      if (r.ok) audit('sync', whoOf(b), 'Đồng bộ lên GitHub', String(b?.message ?? '').trim() || undefined);
      return send(res, r.ok ? 200 : 400, r), true;
    }
    if (method === 'POST' && id === 'down') { const b = await readBody(req).catch(() => null); const r = await syncDown(); if (r.ok) audit('sync', whoOf(b), 'Lấy bản mới nhất về máy'); return send(res, r.ok ? 200 : 400, r), true; }
  }
  if (kind === 'health' && method === 'POST' && id === 'install-hook') { const r = await installHook(); return send(res, r.ok ? 200 : 400, r), true; }
  // G-31: đăng nhập và lưu phiên từng vai ngay trên Workbench (nút ở dòng tài khoản của Kiểm tra máy)
  if (kind === 'health' && method === 'POST' && id?.startsWith('login-')) { const b = await readBody(req).catch(() => null); const r = loginAudited(id.slice('login-'.length), whoOf(b)); return send(res, r.ok ? 200 : 409, r.ok ? { ok: true, login: true, message: 'Đang đăng nhập…' } : r), true; }
  if (kind === 'health' && method === 'GET' && id === 'login') return send(res, 200, { login: loginStatus() }), true;
  if (kind === 'env') {
    if (method === 'GET') return send(res, 200, envFormState()), true;
    if (method === 'POST') {
      const b = await readBody(req);
      const r = saveEnvForm(b);
      if (r.ok) audit('env', whoOf(b), 'Cập nhật tài khoản: ' + describeEnvChange(r.changed));
      return send(res, r.ok ? 200 : 400, r), true;
    }
  }
  if (kind === 'health' && method === 'GET') return send(res, 200, await checkMachine()), true;
  if (kind === 'lint' && method === 'GET') return send(res, 200, { findings: lintAll() }), true;

  // W.3: chạy suite/plan và đọc kết quả
  if (kind === 'run') {
    if (method === 'GET' && !id) return send(res, 200, runStatus(Number(url.searchParams.get('from')) || 0)), true;
    if (method === 'GET' && id === 'history') return send(res, 200, { runs: runHistory() }), true;
    if (method === 'POST' && id === 'stop') { const r = stopRun(); return send(res, r.ok ? 200 : 400, r), true; }
    if (method === 'POST' && !id) {
      const body = await readBody(req);
      const k = body?.kind === 'plan' ? 'plan' : 'suite';
      const r = await startRun(k, String(body?.id ?? '').trim().toUpperCase());
      return send(res, r.ok ? 200 : 400, r.ok ? { ok: true, id: r.run!.id } : r), true;
    }
  }
  // U.11: ảnh chụp lúc fail (chỉ ảnh trong results/)
  if (kind === 'file' && method === 'GET') {
    const rel = String(url.searchParams.get('path') ?? '').replace(/\\/g, '/');
    const abs = path.resolve(ROOT(), rel);
    if (!/^results\/[^]+\.(png|jpe?g)$/i.test(rel) || rel.includes('..') || !abs.startsWith(path.join(ROOT(), 'results') + path.sep) || !fs.existsSync(abs)) return send(res, 404, { error: 'Không có ảnh này' }), true;
    res.writeHead(200, { 'Content-Type': /\.png$/i.test(rel) ? 'image/png' : 'image/jpeg', 'Cache-Control': 'no-store' });
    res.end(fs.readFileSync(abs));
    return true;
  }
  if (kind === 'results' && method === 'GET') {
    if (!id) return send(res, 200, { results: listResults() }), true;
    try { return send(res, 200, readResult(id)), true; } catch (e) { return send(res, 404, { error: String((e as Error).message) }), true; }
  }

  // Đợt 3 (U.6–U.8): testcase theo Module › Submodule, câu tiếng Việt, catalog theo module
  if (kind === 'units' || kind === 'harvest' || kind === 'overview') {
    try {
      if (kind === 'harvest' && method === 'GET') return send(res, 200, { job: harvestStatus() }), true;
      if (kind === 'units' && !id && method === 'GET') return send(res, 200, await unitsOverview()), true;
      if (kind === 'overview' && method === 'GET') {
        const ov = await unitsOverview();
        const rows = unitRows(ov.units, harvestStatus());
        // Biến lấy từ file config/.env.<môi trường> của project (Workbench không nạp file này vào tiến trình), cộng biến máy; BASE_URL có thể nằm ở project.json
        const envName = (process.env.TEST_ENV ?? 'test').toLowerCase();
        const envPath = path.join(projectRoot(), 'config', `.env.${envName}`);
        const vars: Record<string, string | undefined> = { ...process.env, ...(fs.existsSync(envPath) ? dotenv.parse(fs.readFileSync(envPath)) : {}) };
        if (loadProject().environments?.[envName]?.baseUrl) vars.BASE_URL ??= loadProject().environments![envName].baseUrl;
        const envOk = requiredEnvVars().every((k) => Boolean(vars[k]));
        return send(res, 200, { modules: ov.modules, rows, units: ov.units.map((u) => ({ key: u.key, moduleId: u.moduleId, moduleName: u.moduleName, subName: u.subName })), next: nextActions(rows, { browserOk: browserInstalled(), envOk }), chips: CHIP_LABEL, harvest: harvestStatus() }), true;
      }
      if (kind === 'units' && id) {
        if (method === 'GET' && action === 'catalog') return send(res, 200, unitCatalog(id)), true;
        if (method === 'GET' && action === 'screens') return send(res, 200, await unitScreens(id)), true;
        if (method === 'GET' && action === 'labels') return send(res, 200, await screenLabels(new URL(req.url ?? '', 'http://x').searchParams.get('name') ?? '')), true;
        if (method === 'GET' && action === 'impact') return send(res, 200, await screenImpact(new URL(req.url ?? '', 'http://x').searchParams.get('name') ?? '')), true;
        if ((method === 'PUT' || method === 'DELETE') && action === 'screen') {
          if (getMode() === 'nguoi-moi') return send(res, 403, { ok: false, error: 'Chỉ Lead QA hoặc người làm automation (chế độ Nâng cao) sửa danh sách màn' }), true;
          const b = await readBody(req);
          const r = method === 'PUT' ? await saveScreen(id, b ?? {}) : await deleteScreen(id, String(b?.name ?? ''), b?.pin ? String(b.pin) : undefined);
          if (r.ok) {
            const nm = String(b?.name ?? '');
            const orig = String(b?.originalName ?? '') || nm;
            const what = method === 'DELETE' ? `Xóa màn ${nm}` : (r as { created?: boolean }).created ? `Thêm màn ${nm}` : orig !== nm ? `Đổi tên màn ${orig} thành ${nm}` : `Sửa màn ${nm}`;
            audit('labels', whoOf(b), what, method === 'DELETE' ? undefined : `đường dẫn ${String(b?.url ?? '')}`);
          }
          return send(res, r.ok ? 200 : (r as { needPin?: boolean }).needPin ? 409 : 400, r), true;
        }
        if (method === 'GET' && action === 'next-id') return send(res, 200, { id: await nextTcId(id) }), true;
        if (method === 'GET' && action === 'affected') return send(res, 200, await affectedTcs(id)), true;
        if (method === 'POST' && action === 'function') { const b = await readBody(req); return send(res, 200, await addFunction(id, String(b?.name ?? ''))), true; }
        if (method === 'POST' && (action === 'screen' || action === 'harvest')) {
          if (getMode() === 'nguoi-moi') return send(res, 403, { ok: false, error: 'Chỉ Lead QA hoặc người làm automation (chế độ Nâng cao) cập nhật nhãn màn hình' }), true;
          if (action === 'screen') { const b = await readBody(req); const r = addHarvestScreen(id, b?.name, b?.url, b?.kind); if (r.ok) audit('labels', whoOf(b), `Thêm màn ${b?.name}`, `đường dẫn ${b?.url ?? ''}`); return send(res, r.ok ? 200 : 400, r), true; }
          // G-33: thu tất cả hoặc chỉ các màn đã tick (body.screens); không gửi thì giữ cách cũ (mọi màn có đường dẫn)
          const hb = await readBody(req).catch(() => ({}));
          const r = startHarvest(id, undefined, Array.isArray(hb?.screens) ? hb.screens.map(String) : undefined, whoOf(hb));
          return send(res, r.ok ? 200 : 409, r), true;
        }
      }
    } catch (e) {
      return send(res, 400, { ok: false, error: e instanceof Error ? e.message : String(e) }), true;
    }
  }
  if (kind === 'tc' && method === 'POST' && ['sentences', 'check-sentences', 'template', 'save-module'].includes(id ?? '')) {
    try {
      const b = await readBody(req);
      if (id === 'sentences') return send(res, 200, linesToSentences(Array.isArray(b?.lines) ? b.lines.map(String) : [])), true;
      if (id === 'check-sentences') return send(res, 200, checkSentences(Array.isArray(b?.sentences) ? b.sentences : [], b?.auto === 'Yes' ? 'Yes' : 'No', b?.unit ? String(b.unit) : undefined)), true;
      if (id === 'template') return send(res, 200, buildTemplate(String(b?.id ?? ''), String(b?.screen ?? ''))), true;
      const r = await saveModuleCase(b);
      return send(res, r.ok ? 200 : 400, r), true;
    } catch (e) {
      return send(res, 400, { ok: false, error: e instanceof Error ? e.message : String(e) }), true;
    }
  }
  if (kind === 'tc' && method === 'GET' && id === 'templates') return send(res, 200, { templates: TEMPLATES, options: { roles: ROLE_OPTIONS(), cases: CASE_OPTIONS, severities: SEVERITY_OPTIONS, priorities: PRIORITY_OPTIONS, statuses: STATUS_OPTIONS }, screenKinds: SCREEN_KINDS }), true;
  if (kind === 'tc') {
    try {
      if (method === 'GET' && id === 'catalog') return send(res, 200, catalogForForm()), true;
      if (method === 'GET' && id === 'files') return send(res, 200, { files: await listTcFiles() }), true;
      if (method === 'GET' && id === 'cases') return send(res, 200, { cases: await listCases(url.searchParams.get('file') ?? '') }), true;
      if (method === 'POST' && id === 'validate') {
        const b = await readBody(req);
        return send(res, 200, validateSteps(Array.isArray(b.steps) ? b.steps.map(String) : [], String(b.auto ?? 'No'))), true;
      }
      if (method === 'POST' && (id === 'save' || id === 'delete') && getMode() === 'nguoi-moi') {
        const b = await readBody(req);
        if (!noviceCanWrite(String(b?.file ?? ''))) {
          return send(res, 403, { ok: false, error: 'Chế độ người mới: file này là bộ testcase gốc, chỉ xem. Hãy tạo file mới (nút File mới) hoặc nhờ Lead QA sửa.' }), true;
        }
        if (id === 'save') { const r = await saveCase(b); return send(res, r.ok ? 200 : 400, r), true; }
        return send(res, 200, await deleteCase(String(b.file), String(b.sheet), String(b.id))), true;
      }
      if (method === 'POST' && id === 'save') {
        const r = await saveCase(await readBody(req));
        return send(res, r.ok ? 200 : 400, r), true;
      }
      if (method === 'POST' && id === 'delete') {
        const b = await readBody(req);
        return send(res, 200, await deleteCase(String(b.file), String(b.sheet), String(b.id))), true;
      }
      if (method === 'POST' && id === 'new-file') {
        const b = await readBody(req);
        return send(res, 200, await createFile(String(b.module ?? ''))), true;
      }
    } catch (e) {
      return send(res, 400, { ok: false, error: e instanceof Error ? e.message : String(e) }), true;
    }
  }

  // U.9: module/submodule và testcase để tick trên form suite
  if (kind === 'scopes' && method === 'GET' && !id) return send(res, 200, { scopes: await scopeOptions() }), true;
  if (kind === 'suites' && method === 'POST' && id === 'count') {
    try {
      const b = await readBody(req);
      const s = normalizeSuite({ ...b, id: b?.id || 'SUITE-DEM-THU' });
      const novice = getMode() === 'nguoi-moi';
      const c = await countSuite(s, novice);
      const cases = s.scope ? await scopeCaseList(s, novice) : undefined;
      const imp = await noviceImpact(s, novice);
      return send(res, 200, { ...c, cases, impact: imp, nextId: s.scope ? nextSuiteId(s.scope.unit) : undefined }), true;
    } catch (e) { return send(res, 400, { error: e instanceof Error ? e.message : String(e) }), true; }
  }
  if (kind === 'plans' && method === 'POST' && id === 'count') {
    const b = await readBody(req);
    return send(res, 200, await planCount(Array.isArray(b?.suites) ? b.suites.map(String) : [], getMode() === 'nguoi-moi')), true;
  }
  if (kind === 'plans' && method === 'GET' && id && action === 'summary') {
    try { return send(res, 200, planSummary(id)), true; } catch (e) { return send(res, 404, { error: (e as Error).message }), true; }
  }

  if (kind === 'suites') {
    if (method === 'GET' && !id) {
      const novice = getMode() === 'nguoi-moi';
      const list = await Promise.all(allSuites().map(async (x) => ({
        ...x,
        impact: await noviceImpact(x, novice),
        count: await countSuite(x, novice).then((c) => c.total).catch(() => null),
      })));
      return send(res, 200, { suites: list, mode: getMode() }), true;
    }
    if (method === 'GET' && id && action === 'preview') {
      const s = allSuites().find((x) => x.id === id);
      if (!s) return send(res, 404, { error: 'Không có suite này' }), true;
      return send(res, 200, await previewSuite(s)), true;
    }
    if ((method === 'POST' || method === 'DELETE') && getMode() === 'nguoi-moi') {
      // G-05: người mới không sửa/xóa suite kỹ thuật (có test ghi dữ liệu) và chỉ tạo suite chỉ đọc
      const body = method === 'POST' ? await readBody(req) : null;
      const old = id ? allSuites().find((x) => x.id === id) : undefined;
      if (old?.builtin) return send(res, 403, { ok: false, error: 'Suite mặc định theo module không sửa hay xóa được; bấm "Tạo suite từ đây" để tạo suite riêng.' }), true;
      if (old && !(await suiteImpactDeep(old)).readOnly) return send(res, 403, { ok: false, error: `Chế độ người mới: ${old.id} là suite kỹ thuật (có test ghi dữ liệu), chỉ Lead QA sửa hoặc xóa được.` }), true;
      if (body) {
        // Suite theo module: ở chế độ người mới lượt chạy tự bỏ testcase ghi dữ liệu, nên cho tạo
        const imp = await noviceImpact(normalizeSuite({ ...body, id: body?.id || 'SUITE-DEM-THU' }), true);
        if (!imp.readOnly) return send(res, 403, { ok: false, error: `Chế độ người mới chỉ tạo suite chỉ đọc: ${imp.reason}.` }), true;
        const r = upsertSuite(body, !id);
        return send(res, r.ok ? 200 : 400, r), true;
      }
      const r = deleteSuite(id!);
      return send(res, r.ok ? 200 : 400, r), true;
    }
    if (id && allSuites().find((x) => x.id === id)?.builtin) return send(res, 403, { ok: false, error: 'Suite mặc định theo module không sửa hay xóa được; bấm "Tạo suite từ đây" để tạo suite riêng.' }), true;
    if (method === 'POST') {
      const body = await readBody(req);
      const r = upsertSuite(body, !id);
      return send(res, r.ok ? 200 : 400, r), true;
    }
    if (method === 'DELETE' && id) {
      const r = deleteSuite(id);
      return send(res, r.ok ? 200 : 400, r), true;
    }
  }

  if (kind === 'plans') {
    if (method === 'GET' && !id) {
      const runs = planRuns();
      return send(res, 200, { plans: loadPlans().map((p) => { const e = effectiveStatus(p, runs[p.id]); return { ...p, effectiveStatus: e.status, autoStatus: e.auto, lastRun: runs[p.id] ?? null }; }) }), true;
    }
    if (method === 'GET' && id && action === 'preview') {
      const plan = loadPlans().find((x) => x.id === id);
      if (!plan) return send(res, 404, { error: 'Không có plan này' }), true;
      const suites = allSuites();
      const out = [];
      for (const sid of plan.suites) {
        const s = suites.find((x) => x.id === sid);
        out.push({ suite: sid, ...(s ? await previewSuite(s) : { ok: false, error: 'Không có suite', args: [] }) });
      }
      return send(res, 200, { plan: plan.id, suites: out }), true;
    }
    if ((method === 'POST' || method === 'DELETE') && getMode() === 'nguoi-moi') {
      const body = method === 'POST' ? await readBody(req) : null;
      const target = body ? normalizePlan(body) : loadPlans().find((x) => x.id === id);
      const all = allSuites();
      for (const sid of [...(target?.suites ?? []), ...((id && loadPlans().find((x) => x.id === id)?.suites) || [])]) {
        const su = all.find((x) => x.id === sid);
        if (su && !(await noviceImpact(su, true)).readOnly) return send(res, 403, { ok: false, error: `Chế độ người mới: plan có suite kỹ thuật ${sid}, chỉ Lead QA tạo, sửa hoặc xóa được.` }), true;
      }
      if (body) { const r = upsertPlan(body, !id); return send(res, r.ok ? 200 : 400, r), true; }
      const r = deletePlan(id!);
      return send(res, r.ok ? 200 : 400, r), true;
    }
    if (method === 'POST') {
      const body = await readBody(req);
      const r = upsertPlan(body, !id);
      return send(res, r.ok ? 200 : 400, r), true;
    }
    if (method === 'DELETE' && id) {
      const r = deletePlan(id);
      return send(res, r.ok ? 200 : 400, r), true;
    }
  }
  send(res, 404, { error: 'Không có route này' });
  return true;
}
