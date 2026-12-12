import type * as http from 'node:http';
import * as path from 'node:path';
import { execFile } from 'node:child_process';
import {
  deletePlan, deleteSuite, lintAll, loadPlans, loadSuites, playwrightArgs, suiteEnv, upsertPlan, upsertSuite, type Suite,
} from './store';
import { WORKBENCH_HTML } from './ui';
import { listResults, readResult, runHistory, runStatus, startRun, stopRun } from './run';
import { checkMachine } from './health';
import { syncDown, syncStatus, syncUp } from './sync';
import { getMode, noviceCanWrite, setMode, suiteImpact, tcOnlySuite } from './mode';
import { catalogForForm, createFile, deleteCase, listCases, listTcFiles, locateTcIds, saveCase, validateSteps } from './tc-store';

const ROOT = process.cwd();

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
async function previewSuite(s: Suite) {
  if (!tcOnlySuite(s)) return listSuiteTests(s);
  const r = await locateTcIds(s.filter.tcIds ?? []);
  const tests: { title: string; file: string; tags: string[] }[] = [];
  const errors: string[] = [];
  const args: string[] = [];
  for (const [file, ids] of r.byFile) {
    const one = await listSuiteTests({ ...s, filter: { ...s.filter, files: ['tests/tc.spec.ts'], tcIds: ids, tcFile: file } });
    for (const t of one.tests ?? []) tests.push({ ...t, file });
    if (one.error) errors.push(one.error);
    args.push(`TC_FILE=${file}`, ...one.args);
  }
  if (r.missing.length) errors.push('Không tìm thấy trong file Excel nào: ' + r.missing.join(', '));
  if (r.duplicates.length) errors.push('Mã có ở nhiều file (dùng file trong specs/modules/): ' + r.duplicates.join('; '));
  return { ok: r.byFile.size > 0, tests, args, ...(errors.length ? { error: errors.join('\n') } : {}) };
}

/** Liệt kê test mà suite chọn (playwright --list), không chạy test. Cần config/.env.<env> như khi chạy thật. */
function listSuiteTests(s: Suite): Promise<{ ok: boolean; tests?: { title: string; file: string; tags: string[] }[]; error?: string; args: string[] }> {
  const args = playwrightArgs(s);
  let cli: string;
  try {
    cli = require.resolve('@playwright/test/cli', { paths: [ROOT] });
  } catch {
    return Promise.resolve({ ok: false, error: 'Chưa cài @playwright/test (npm ci)', args });
  }
  return new Promise((resolve) => {
    execFile(process.execPath, [cli, 'test', '--list', '--reporter=json', ...args], { cwd: ROOT, env: { ...process.env, ...suiteEnv(s) }, maxBuffer: 50 * 1024 * 1024, timeout: 120_000 }, (err, stdout, stderr) => {
      const start = stdout.indexOf('{');
      if (start < 0) return resolve({ ok: false, error: (stderr || stdout || String(err)).split('\n').slice(0, 6).join('\n'), args });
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
            tests.push({ title: spec.title, file: path.relative(ROOT, path.resolve(ROOT, 'tests', f)).replace(/\\/g, '/'), tags: spec.tags ?? [] });
          }
          for (const s2 of suite.suites ?? []) walk(s2, f);
        };
        for (const s1 of json.suites ?? []) walk(s1, s1.file ?? '');
        const loadErrors = (json.errors ?? []).map((e: any) => String(e.message ?? '').split('\n')[0]);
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
export async function handleWorkbench(req: http.IncomingMessage, res: http.ServerResponse, url: URL): Promise<boolean> {
  const p = url.pathname;
  if (p === '/workbench' || p === '/workbench/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(WORKBENCH_HTML);
    return true;
  }
  if (!p.startsWith('/api/qa/')) return false;
  const method = req.method ?? 'GET';
  if (method !== 'GET' && req.headers['x-workbench'] !== '1') {
    send(res, 403, { error: 'Thiếu header x-workbench' });
    return true;
  }
  const seg = p.slice('/api/qa/'.length).split('/').map(decodeURIComponent);
  const [kind, id, action] = seg;

  if (kind === 'mode') {
    if (method === 'GET') return send(res, 200, { mode: getMode() }), true;
    if (method === 'POST') {
      const b = await readBody(req);
      if (b?.mode !== 'nguoi-moi' && b?.mode !== 'nang-cao') return send(res, 400, { ok: false, error: 'Chế độ không hợp lệ' }), true;
      return send(res, 200, { ok: true, mode: setMode(b.mode) }), true;
    }
  }
  if (kind === 'sync') {
    if (method === 'GET') return send(res, 200, await syncStatus(url.searchParams.get('fetch') !== '0')), true;
    if (method === 'POST' && id === 'up') {
      const b = await readBody(req);
      const r = await syncUp(String(b?.message ?? ''), String(b?.who ?? ''));
      return send(res, r.ok ? 200 : 400, r), true;
    }
    if (method === 'POST' && id === 'down') { const r = await syncDown(); return send(res, r.ok ? 200 : 400, r), true; }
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
  if (kind === 'results' && method === 'GET') {
    if (!id) return send(res, 200, { results: listResults() }), true;
    try { return send(res, 200, readResult(id)), true; } catch (e) { return send(res, 404, { error: String((e as Error).message) }), true; }
  }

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

  if (kind === 'suites') {
    if (method === 'GET' && !id) return send(res, 200, { suites: loadSuites().map((x) => ({ ...x, impact: suiteImpact(x) })), mode: getMode() }), true;
    if (method === 'GET' && id && action === 'preview') {
      const s = loadSuites().find((x) => x.id === id);
      if (!s) return send(res, 404, { error: 'Không có suite này' }), true;
      return send(res, 200, await previewSuite(s)), true;
    }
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
    if (method === 'GET' && !id) return send(res, 200, { plans: loadPlans() }), true;
    if (method === 'GET' && id && action === 'preview') {
      const plan = loadPlans().find((x) => x.id === id);
      if (!plan) return send(res, 404, { error: 'Không có plan này' }), true;
      const suites = loadSuites();
      const out = [];
      for (const sid of plan.suites) {
        const s = suites.find((x) => x.id === sid);
        out.push({ suite: sid, ...(s ? await previewSuite(s) : { ok: false, error: 'Không có suite', args: [] }) });
      }
      return send(res, 200, { plan: plan.id, suites: out }), true;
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
