import * as http from 'node:http';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import dotenv from 'dotenv';
import { readTestCases } from './runner/excel/reader';
import { buildRegistry } from './runner/keywords';
import { prepare } from './runner/core/prepare';
import { describeStep } from './runner/core/describe';
import { loadCatalog } from './runner/core/catalog';
import { expandAndValidate, loadFlows } from './runner/core/steps';
import { buildDashboard } from './tools/build-dashboard';
import { handleWorkbench } from './workbench/api';
import { projectRoot } from './paths';
import { applySavedEnv } from './workbench/mode';
import { startLocalApp } from './tools/local-app';
import { rememberedProject } from './workbench/projects';
import { accountEnvVars, loadProject, requiredEnvVars } from './project';

const PORT = Number(process.env.PORT) || 3000;
// Mặc định chỉ mở trên máy này: Workbench ghi file và gọi Playwright. Muốn mở cho máy khác thì đặt WORKBENCH_HOST.
const HOST = process.env.WORKBENCH_HOST || '127.0.0.1';
// Chạy từ thư mục khác bằng QA_PROJECT_DIR: chuyển vào thư mục project để mọi đường dẫn của project đúng
// S.5: không chỉ định project thì mở project chọn lần cuối trên trang 1.1 (cùng thư mục projects/)
if (!process.env.QA_PROJECT_DIR) {
  const last = rememberedProject();
  if (last && last !== projectRoot()) process.env.QA_PROJECT_DIR = last;
}
if (process.env.QA_PROJECT_DIR) process.chdir(projectRoot());
const ROOT = () => projectRoot();
// U.15.4: môi trường chọn ở trang 1.4 lưu theo máy; áp trước khi nạp file .env
applySavedEnv();

const envName = (process.env.TEST_ENV ?? 'test').toLowerCase();
const envFile = path.join(ROOT(), 'config', `.env.${envName}`);
if (fs.existsSync(envFile)) {
  dotenv.config({ path: envFile, quiet: true });
}

function listFiles(dir: string, matcher: RegExp, base = ROOT()): string[] {
  const full = path.join(base, dir);
  if (!fs.existsSync(full)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    if (entry.name.startsWith('~$') || entry.name === 'node_modules') continue;
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFiles(rel, matcher, base));
    } else if (matcher.test(entry.name)) {
      results.push(rel.replace(/\\/g, '/'));
    }
  }
  return results.sort();
}

function getAvailableXlsx(): string[] {
  return [...listFiles('specs', /\.xlsx$/i), ...listFiles('docs', /\.xlsx$/i)];
}

function sendJson(res: http.ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function handlePreview(fileRel: string) {
  const abs = path.resolve(ROOT(), fileRel);
  const all = await readTestCases(abs);
  const reg = buildRegistry();
  const cases = all.map((tc) => {
    const p = prepare(tc, reg);
    return {
      id: tc.id,
      sheet: tc.sheet,
      row: tc.row,
      summary: tc.summary,
      priority: tc.priority,
      auto: tc.auto,
      bugKnown: tc.bugKnown,
      precondition: tc.precondition,
      inputData: tc.inputData,
      expected: tc.expected,
      errors: p.errors,
      pending: p.pending,
      unsupported: p.unsupported,
      steps: p.steps.map((s) => ({
        line: s.line,
        action: s.action,
        component: s.component ?? null,
        name: s.name,
        data: s.data,
        viaFlow: s.viaFlow ?? null,
        canRun: reg.canRun(s),
        description: describeStep(s),
      })),
    };
  });
  return { file: fileRel, total: cases.length, autoCount: cases.filter((c) => c.auto === 'Yes').length, cases };
}

async function handleLint(fileRel: string) {
  const abs = path.resolve(ROOT(), fileRel);
  const all = await readTestCases(abs);
  const cat = loadCatalog();
  const flows = loadFlows();
  const KEYWORD_LINE = /^\s*(\d+\.\s*)?(Mở|Nhập|Chọn|Tick|Bỏ tick|Bấm|Kiểm tra|Đóng|Gọi)\s*\|/;

  const findings: Array<{ sheet: string; row: number; id: string; line: number; level: string; message: string }> = [];
  let structured = 0;
  let free = 0;
  let clean = 0;

  for (const tc of all) {
    const isKw = tc.lines.length > 0 && KEYWORD_LINE.test(tc.lines[0]);
    if (!isKw) {
      free++;
      if (tc.auto === 'Yes') {
        findings.push({
          sheet: tc.sheet,
          row: tc.row,
          id: tc.id,
          line: 0,
          level: 'error',
          message: '[Auto: Yes] nhưng Test Steps chưa theo cấu trúc keyword',
        });
      }
      continue;
    }
    structured++;
    if (!tc.auto) {
      findings.push({
        sheet: tc.sheet,
        row: tc.row,
        id: tc.id,
        line: 0,
        level: 'warn',
        message: 'thiếu thẻ [Auto: Yes] hoặc [Auto: No] ở đầu cột Note',
      });
    }
    const { steps, issues } = expandAndValidate(tc.lines, cat, flows);
    for (const i of issues) {
      findings.push({ sheet: tc.sheet, row: tc.row, id: tc.id, line: i.line, level: i.level, message: i.message });
    }
    let extraErr = false;
    if (tc.auto === 'Yes') {
      if (!steps.some((s) => s.action === 'Kiểm tra')) {
        extraErr = true;
        findings.push({
          sheet: tc.sheet,
          row: tc.row,
          id: tc.id,
          line: 0,
          level: 'error',
          message: 'TC [Auto: Yes] không có bước Kiểm tra nào',
        });
      }
      if (steps.some((s) => s.pending)) {
        extraErr = true;
        findings.push({
          sheet: tc.sheet,
          row: tc.row,
          id: tc.id,
          line: 0,
          level: 'error',
          message: 'TC [Auto: Yes] còn chỗ [?: …] chưa trả lời: đổi thành [Auto: No]',
        });
      }
    }
    if (!extraErr && !issues.some((i) => i.level === 'error')) clean++;
  }

  return {
    file: fileRel,
    total: all.length,
    structured,
    clean,
    free,
    errors: findings.filter((f) => f.level === 'error').length,
    warns: findings.filter((f) => f.level === 'warn').length,
    pending: findings.filter((f) => f.level === 'pending').length,
    findings,
  };
}

const INDEX_HTML = () => `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${loadProject().title} — Test Case & Runner Console</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 24px; background: #f6f7f9; color: #1f2937; }
    .wrap { max-width: 1120px; margin: 0 auto; }
    h1 { margin: 0 0 6px; font-size: 22px; }
    .sub { color: #4b5563; margin: 0 0 20px; font-size: 14px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; margin-bottom: 20px; }
    .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; }
    .card h2 { margin: 0 0 10px; font-size: 15px; color: #111827; }
    .toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 16px; }
    select, button { font-size: 14px; padding: 8px 12px; border-radius: 6px; border: 1px solid #d1d5db; background: #fff; }
    button { cursor: pointer; background: #1d4ed8; color: #fff; border-color: #1d4ed8; font-weight: 500; }
    button.secondary { background: #fff; color: #1f2937; border-color: #d1d5db; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
    th { background: #f9fafb; font-weight: 600; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 12px; font-weight: 600; }
    .ok { background: #dcfce7; color: #166534; }
    .err { background: #fee2e2; color: #991b1b; }
    .warn { background: #fef3c7; color: #92400e; }
    .muted { color: #6b7280; }
    .steps { margin: 4px 0 0; padding-left: 18px; }
    .steps li { margin-bottom: 2px; }
    code { background: #f3f4f6; padding: 1px 5px; border-radius: 4px; font-size: 12px; }
    .header-row { margin-bottom: 18px; }
    .btn-download { display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; padding: 9px 16px; border-radius: 6px; background: #0f766e; color: #fff; border: none; text-decoration: none; font-size: 14px; font-weight: 600; cursor: pointer; }
    .btn-download:hover { background: #115e59; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="header-row">
      <h1>${loadProject().title}</h1>
      <p class="sub" style="margin-bottom:0">Playwright &amp; Excel Keyword-Driven Test Runner Workspace</p>
      <div style="display:flex;gap:10px;margin-top:10px;">
        <button type="button" id="btn-download-zip" class="btn-download">Tải mã nguồn (.zip)</button>
        <a href="/dashboard" target="_blank" class="btn-download" style="background:#1d4ed8;text-decoration:none;">Xem QA Dashboard</a>
        <a href="/workbench" class="btn-download" style="background:#7c3aed;text-decoration:none;">QA Workbench: Suite &amp; Plan</a>
      </div>
    </div>

    <div class="grid" id="summary-cards">
      <div class="card"><h2>Playwright Specs</h2><div id="spec-list" class="muted">Loading...</div></div>
      <div class="card"><h2>Catalog &amp; Flows</h2><div id="catalog-info" class="muted">Loading...</div></div>
      <div class="card"><h2>Environment</h2><div id="env-info" class="muted">Loading...</div></div>
    </div>

    <div class="card">
      <h2>Excel Test Case Inspector (Lint &amp; Preview)</h2>
      <div class="toolbar">
        <select id="xlsx-select"></select>
        <button id="btn-preview">Preview TCs</button>
        <button id="btn-lint" class="secondary">Lint TCs</button>
      </div>
      <div id="output" class="muted">Select an Excel test suite above and click Preview or Lint.</div>
    </div>
  </div>

  <script>
    const el = (id) => document.getElementById(id);

    function clearAndAppend(parent, node) {
      parent.innerHTML = '';
      parent.appendChild(node);
    }

    async function loadMeta() {
      const [statusRes, specsRes, catRes] = await Promise.all([
        fetch('/api/status'),
        fetch('/api/specs'),
        fetch('/api/catalog'),
      ]);
      const status = await statusRes.json();
      const specs = await specsRes.json();
      const cat = await catRes.json();

      const specWrap = document.createElement('div');
      status.tests.forEach((t) => {
        const div = document.createElement('div');
        const code = document.createElement('code');
        code.textContent = t;
        div.appendChild(code);
        specWrap.appendChild(div);
      });
      clearAndAppend(el('spec-list'), specWrap);

      const catWrap = document.createElement('div');
      catWrap.textContent = cat.screens + ' screens, ' + cat.elements + ' catalog elements, ' + cat.flows + ' reusable flows';
      clearAndAppend(el('catalog-info'), catWrap);

      const envWrap = document.createElement('div');
      const requiredKeys = ${JSON.stringify(requiredEnvVars())};
      const missing = requiredKeys.filter((k) => !status.envSet[k]);
      envWrap.textContent = missing.length
        ? 'TEST_ENV=' + status.testEnv + ' | Missing for Playwright run: ' + missing.join(', ')
        : 'TEST_ENV=' + status.testEnv + ' | Required Playwright env vars configured';
      clearAndAppend(el('env-info'), envWrap);

      const sel = el('xlsx-select');
      sel.innerHTML = '';
      specs.files.forEach((f) => {
        const opt = document.createElement('option');
        opt.value = f;
        opt.textContent = f;
        sel.appendChild(opt);
      });
    }

    async function runPreview() {
      const file = el('xlsx-select').value;
      if (!file) return;
      el('output').textContent = 'Reading ' + file + '...';
      const res = await fetch('/api/preview?file=' + encodeURIComponent(file));
      const data = await res.json();
      if (!res.ok) {
        el('output').textContent = data.error || 'Error loading file';
        return;
      }
      const box = document.createElement('div');
      const p = document.createElement('p');
      p.textContent = data.file + ' — ' + data.total + ' test cases (' + data.autoCount + ' [Auto: Yes])';
      box.appendChild(p);

      const table = document.createElement('table');
      table.innerHTML = '<thead><tr><th>ID</th><th>Sheet</th><th>Auto</th><th>Summary &amp; Expanded Steps</th></tr></thead>';
      const tbody = document.createElement('tbody');
      data.cases.slice(0, 100).forEach((tc) => {
        const tr = document.createElement('tr');
        const tdId = document.createElement('td');
        tdId.textContent = tc.id;
        const tdSheet = document.createElement('td');
        tdSheet.textContent = tc.sheet + '!' + tc.row;
        const tdAuto = document.createElement('td');
        const badge = document.createElement('span');
        badge.className = 'badge ' + (tc.auto === 'Yes' ? 'ok' : 'warn');
        badge.textContent = tc.auto || '-';
        tdAuto.appendChild(badge);

        const tdBody = document.createElement('td');
        const strong = document.createElement('strong');
        strong.textContent = tc.summary || '(no summary)';
        tdBody.appendChild(strong);
        if (tc.steps.length) {
          const ol = document.createElement('ol');
          ol.className = 'steps';
          tc.steps.forEach((s) => {
            const li = document.createElement('li');
            li.textContent = s.description + (s.canRun ? '' : ' [manual/unsupported]');
            ol.appendChild(li);
          });
          tdBody.appendChild(ol);
        }
        tr.append(tdId, tdSheet, tdAuto, tdBody);
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      box.appendChild(table);
      clearAndAppend(el('output'), box);
    }

    async function runLint() {
      const file = el('xlsx-select').value;
      if (!file) return;
      el('output').textContent = 'Linting ' + file + '...';
      const res = await fetch('/api/lint?file=' + encodeURIComponent(file));
      const data = await res.json();
      if (!res.ok) {
        el('output').textContent = data.error || 'Error linting file';
        return;
      }
      const box = document.createElement('div');
      const p = document.createElement('p');
      p.textContent = data.file + ' — Total: ' + data.total + ' | Structured: ' + data.structured + ' (' + data.clean + ' clean) | Free: ' + data.free + ' | Errors: ' + data.errors + ' | Warnings: ' + data.warns;
      box.appendChild(p);

      const shown = data.findings.filter((f) => f.level !== 'pending');
      if (!shown.length) {
        const ok = document.createElement('span');
        ok.className = 'badge ok';
        ok.textContent = 'No errors or warnings';
        box.appendChild(ok);
      } else {
        const table = document.createElement('table');
        table.innerHTML = '<thead><tr><th>Level</th><th>Location</th><th>TestcaseID</th><th>Message</th></tr></thead>';
        const tbody = document.createElement('tbody');
        shown.slice(0, 200).forEach((f) => {
          const tr = document.createElement('tr');
          const tdLvl = document.createElement('td');
          const badge = document.createElement('span');
          badge.className = 'badge ' + (f.level === 'error' ? 'err' : 'warn');
          badge.textContent = f.level.toUpperCase();
          tdLvl.appendChild(badge);
          const tdLoc = document.createElement('td');
          tdLoc.textContent = f.sheet + '!' + f.row + (f.line ? ' (step ' + f.line + ')' : '');
          const tdId = document.createElement('td');
          tdId.textContent = f.id;
          const tdMsg = document.createElement('td');
          tdMsg.textContent = f.message;
          tr.append(tdLvl, tdLoc, tdId, tdMsg);
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        box.appendChild(table);
      }
      clearAndAppend(el('output'), box);
    }

    async function downloadZip() {
      const btn = el('btn-download-zip');
      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Đang đóng gói .zip...';
      try {
        const res = await fetch('/api/export-zip');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = '${loadProject().name}.zip';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      } finally {
        btn.disabled = false;
        btn.textContent = orig;
      }
    }

    el('btn-download-zip').addEventListener('click', downloadZip);
    el('btn-preview').addEventListener('click', runPreview);
    el('btn-lint').addEventListener('click', runLint);
    loadMeta();
  </script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const pathname = reqUrl.pathname;

    if (await handleWorkbench(req, res, reqUrl)) return;

    if (pathname === '/health') {
      return sendJson(res, 200, { ok: true, service: 'qa-workbench', project: loadProject().name });
    }

    if (pathname === '/dashboard') {
      const { outPath } = await buildDashboard();
      const html = fs.readFileSync(outPath, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    if (pathname === '/api/export-zip') {
      const zipPath = path.join(os.tmpdir(), `${loadProject().name}-${Date.now()}.zip`);
      const pyScript = `
import os, sys, zipfile
root, out = sys.argv[1], sys.argv[2]
skip_dirs = {'node_modules', '.git', '.aistudio', '.auth', '.runner', 'results', 'playwright-report', 'test-results'}
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zf:
    for cur, dirs, files in os.walk(root):
        dirs[:] = [d for d in sorted(dirs) if d not in skip_dirs]
        for f in sorted(files):
            if f == 'bun.lock' or f.startswith('~$'):
                continue
            if (f == '.env' or f.startswith('.env.')) and f != '.env.example':
                continue
            full = os.path.join(cur, f)
            rel = os.path.relpath(full, root).replace(os.sep, '/')
            zf.write(full, rel)
`;
      execFileSync('python3', ['-c', pyScript, ROOT(), zipPath]);
      const data = fs.readFileSync(zipPath);
      fs.rmSync(zipPath, { force: true });
      res.writeHead(200, {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${loadProject().name}.zip"`,
        'Content-Length': String(data.length),
      });
      res.end(data);
      return;
    }

    if (pathname === '/api/specs') {
      return sendJson(res, 200, { files: getAvailableXlsx() });
    }

    if (pathname === '/api/catalog') {
      const cat = loadCatalog();
      const flows = loadFlows();
      return sendJson(res, 200, {
        screens: Object.keys(cat.screens).length,
        elements: cat.elements.length,
        flows: Object.keys(flows).length,
      });
    }

    if (pathname === '/api/status') {
      const keys = [
        'BASE_URL', 'API_URL', 'TEST_ENV', 'UI_LANG',
        ...accountEnvVars().filter((k) => !/NAME$/.test(k)),
      ];
      const envSet: Record<string, boolean> = {};
      for (const k of keys) envSet[k] = Boolean(process.env[k]);
      return sendJson(res, 200, {
        testEnv: envName,
        tests: listFiles('tests', /\.ts$/),
        envSet,
      });
    }

    if (pathname === '/api/preview') {
      const file = reqUrl.searchParams.get('file') ?? '';
      const allowed = getAvailableXlsx();
      if (!allowed.includes(file)) {
        return sendJson(res, 400, { error: 'Invalid or unknown .xlsx file' });
      }
      return sendJson(res, 200, await handlePreview(file));
    }

    if (pathname === '/api/lint') {
      const file = reqUrl.searchParams.get('file') ?? '';
      const allowed = getAvailableXlsx();
      if (!allowed.includes(file)) {
        return sendJson(res, 400, { error: 'Invalid or unknown .xlsx file' });
      }
      return sendJson(res, 200, await handleLint(file));
    }

    if (pathname === '/' || pathname === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(INDEX_HTML());
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    sendJson(res, 500, { error: message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`QA Workbench (${loadProject().title}) listening on http://${HOST}:${PORT}`);
  // Project có web chạy trên máy (localApp, ví dụ demo): bật luôn để Kiểm tra máy, thu nhãn và chạy test dùng được ngay
  if (loadProject().localApp) {
    startLocalApp().then(
      ({ url }) => console.log(`Web của project đang chạy tại ${url}`),
      (e: NodeJS.ErrnoException) => console.log(e.code === 'EADDRINUSE' ? 'Web của project đã chạy sẵn (cổng đang dùng), dùng luôn' : `Không bật được web của project: ${e.message}`),
    );
  }
});
