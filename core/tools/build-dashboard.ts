/**
 * GĐ4.2: Sinh Dashboard tổng hợp một trang (results/dashboard.html) từ:
 * - Lịch sử chạy `results/latest-results.json` & `results/<runId>/results.json`
 * - Sổ dữ liệu `results/data-ledger.json`
 * - Các file Excel TC (Billing/Receipt/VAT, Tariff, P2, Scenarios, Rules, Permissions)
 * - Log bug `docs/qa-release-0812/log-bug-FMS-release-0812.xlsx`
 * - Danh sách cách ly `config/quarantine.json`
 *
 * Chạy: npm run dashboard:build
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import readXlsxFile from 'read-excel-file/node';
import type { RunResultsReport } from '../runner/report/json-reporter';
import { projectRoot, inProject } from '../paths';

interface ExcelCoverageRow {
  suite: string;
  file: string;
  total: number;
  autoYes: number;
  autoNo: number;
}

interface BugSummary {
  total: number;
  high: number;
  medium: number;
  low: number;
  recent: { id: string; title: string; module: string; severity: string; status: string }[];
}

function collectRunReports(resultsRoot: string): RunResultsReport[] {
  if (!fs.existsSync(resultsRoot)) return [];
  const reports: RunResultsReport[] = [];
  for (const ent of fs.readdirSync(resultsRoot, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    const p = path.join(resultsRoot, ent.name, 'results.json');
    if (!fs.existsSync(p)) continue;
    try {
      reports.push(JSON.parse(fs.readFileSync(p, 'utf8')) as RunResultsReport);
    } catch {
      /* ignore corrupt json */
    }
  }
  const latestPath = path.join(resultsRoot, 'latest-results.json');
  if (reports.length === 0 && fs.existsSync(latestPath)) {
    try {
      reports.push(JSON.parse(fs.readFileSync(latestPath, 'utf8')) as RunResultsReport);
    } catch {
      /* ignore */
    }
  }
  return reports.sort((a, b) => a.generatedAt.localeCompare(b.generatedAt));
}

async function readExcelCoverage(): Promise<ExcelCoverageRow[]> {
  const out: ExcelCoverageRow[] = [];
  const txt = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());

  const keywordFiles = [
    { suite: 'Tariff Keyword (GĐ3)', file: 'specs/modules/Rate-Cost/Tariff.xlsx' },
    { suite: 'Document › Workspace', file: 'specs/modules/Document/Workspace.xlsx' },
    { suite: 'Document › Pending Approval', file: 'specs/modules/Document/Pending-Approval.xlsx' },
    { suite: 'Rate & Cost › Rate & Cost', file: 'specs/modules/Rate-Cost/Rate-Cost.xlsx' },
    { suite: 'System Admin › Sales Config', file: 'specs/modules/System-Admin/Sales-Config.xlsx' },
    { suite: 'Partner Search/Create (GĐ1)', file: 'specs/modules/Partner.xlsx' },
  ];

  for (const kf of keywordFiles) {
    if (!fs.existsSync(kf.file)) continue;
    try {
      const sheets = (await readXlsxFile(kf.file)) as { sheet: string; data: unknown[][] }[];
      let total = 0;
      let autoYes = 0;
      for (const s of sheets) {
        if (!/^TC-/.test(s.sheet) || s.data.length < 2) continue;
        const h = s.data[0].map(txt);
        const cId = h.indexOf('TestcaseID');
        const cNote = h.indexOf('Note');
        for (let r = 1; r < s.data.length; r++) {
          if (!txt(s.data[r][cId])) continue;
          total++;
          if (/\[Auto:\s*Yes/i.test(txt(s.data[r][cNote]))) autoYes++;
        }
      }
      out.push({ suite: kf.suite, file: kf.file, total, autoYes, autoNo: total - autoYes });
    } catch {
      /* skip */
    }
  }

  if (fs.existsSync(inProject('specs/Billing-Receipt-VAT-Assessment.xlsx'))) {
    try {
      const sheets = (await readXlsxFile(inProject('specs/Billing-Receipt-VAT-Assessment.xlsx'))) as { sheet: string; data: unknown[][] }[];
      for (const sn of ['TC_RECEIPT_Tagged', 'TC_VAT_Tagged']) {
        const s = sheets.find((x) => x.sheet === sn);
        if (!s || s.data.length < 2) continue;
        const h = s.data[0].map(txt);
        const cTag = h.indexOf('AutoTag');
        const total = s.data.slice(1).filter((r) => txt(r[0])).length;
        const autoYes = s.data.slice(1).filter((r) => /Yes/i.test(txt(r[cTag]))).length;
        out.push({ suite: sn === 'TC_RECEIPT_Tagged' ? 'Billing: Receipt 07/12 (GĐ3)' : 'Billing: VAT Invoice 07/12 (GĐ3)', file: 'specs/Billing-Receipt-VAT-Assessment.xlsx', total, autoYes, autoNo: total - autoYes });
      }
    } catch {
      /* skip */
    }
  }

  for (const mf of [
    { suite: 'E2E Dynamic Scenarios', file: 'scenarios/e2e.xlsx', sheet: 'Scenarios' },
    { suite: 'Rules: Status & Cascade', file: 'rules/state-machine.xlsx', sheet: 'StatusTransitions' },
    { suite: 'Rules: Permissions Matrix (GĐ4)', file: 'rules/permissions.xlsx', sheet: 'PermissionsMatrix' },
  ]) {
    if (!fs.existsSync(mf.file)) continue;
    try {
      const sheets = (await readXlsxFile(mf.file)) as { sheet: string; data: unknown[][] }[];
      const s = sheets.find((x) => x.sheet === mf.sheet);
      if (!s || s.data.length < 2) continue;
      const h = s.data[0].map((v) => txt(v).toLowerCase());
      const cAuto = h.indexOf('auto');
      const rows = s.data.slice(1).filter((r) => txt(r[0]));
      const autoYes = rows.filter((r) => /^(yes|y|true)$/i.test(txt(r[cAuto]))).length;
      out.push({ suite: mf.suite, file: mf.file, total: rows.length, autoYes, autoNo: rows.length - autoYes });
    } catch {
      /* skip */
    }
  }

  return out;
}

async function readBugSummary(): Promise<BugSummary> {
  // Đường dẫn log bug do project khai ở config/dashboard.json (bugLog, tính từ thư mục project)
  let file = '';
  try { file = String(JSON.parse(fs.readFileSync(inProject('config/dashboard.json'), 'utf8')).bugLog ?? ''); } catch { /* project không có log bug */ }
  const empty: BugSummary = { total: 0, high: 0, medium: 0, low: 0, recent: [] };
  if (!file || !fs.existsSync(file)) return empty;
  try {
    const sheets = (await readXlsxFile(file)) as { sheet: string; data: unknown[][] }[];
    const ws = sheets.find((s) => s.sheet === 'Log bug');
    if (!ws || ws.data.length < 2) return empty;
    const txt = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
    const h = ws.data[0].map(txt);
    const cId = h.indexOf('Mã bug');
    const cTitle = h.indexOf('Tiêu đề');
    const cMod = h.indexOf('Nhóm module');
    const cSev = h.indexOf('Mức độ');
    const cSt = h.indexOf('Trạng thái');

    const rows = ws.data
      .slice(1)
      .filter((r) => txt(r[cId]))
      .map((r) => ({
        id: txt(r[cId]),
        title: txt(r[cTitle]),
        module: txt(r[cMod]),
        severity: txt(r[cSev]),
        status: txt(r[cSt]),
      }));

    return {
      total: rows.length,
      high: rows.filter((r) => /cao|high|blocker|critical/i.test(r.severity)).length,
      medium: rows.filter((r) => /trung|medium/i.test(r.severity)).length,
      low: rows.filter((r) => /thấp|low|minor/i.test(r.severity)).length,
      recent: rows.slice(-15).reverse(),
    };
  } catch {
    return empty;
  }
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function buildDashboard(outPath = inProject('results/dashboard.html')) {
  const resultsRoot = inProject('results');
  const runs = collectRunReports(resultsRoot);
  const latest = runs[runs.length - 1] ?? null;
  const coverage = await readExcelCoverage();
  const bugs = await readBugSummary();

  let quarantined: { id: string; reason?: string; owner?: string }[] = [];
  if (fs.existsSync(inProject('config/quarantine.json'))) {
    try {
      const q = JSON.parse(fs.readFileSync(inProject('config/quarantine.json'), 'utf8')) as { quarantined?: typeof quarantined };
      quarantined = q.quarantined ?? [];
    } catch {
      /* */
    }
  }

  let ledgerCount = 0;
  if (fs.existsSync(path.join(resultsRoot, 'data-ledger.json'))) {
    try {
      const l = JSON.parse(fs.readFileSync(path.join(resultsRoot, 'data-ledger.json'), 'utf8')) as { totalEntities?: number };
      ledgerCount = l.totalEntities ?? 0;
    } catch {
      /* */
    }
  }

  const totalTcs = coverage.reduce((s, r) => s + r.total, 0);
  const totalAuto = coverage.reduce((s, r) => s + r.autoYes, 0);
  const passRate =
    latest && latest.summary.total > 0
      ? `${Math.round(((latest.summary.passed + latest.summary.flaky) / latest.summary.total) * 100)}%`
      : latest?.environmentStatus === 'ENVIRONMENT_ERROR'
        ? 'Môi trường lỗi'
        : 'Chưa chạy live';

  const latestFails = (latest?.tests ?? []).filter((t) => t.status === 'failed' || t.status === 'timedOut');

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>beelogistics-e2e — QA Automation Dashboard</title>
  <style>
    :root { --bg:#f4f6f9; --card:#fff; --ink:#111827; --muted:#6b7280; --border:#e5e7eb; --ok:#15803d; --err:#b91c1c; --warn:#b45309; --pri:#1d4ed8; }
    * { box-sizing:border-box; }
    body { margin:0; padding:24px; font-family:system-ui,-apple-system,sans-serif; background:var(--bg); color:var(--ink); }
    .wrap { max-width:1200px; margin:0 auto; }
    h1 { margin:0 0 4px; font-size:24px; }
    .sub { color:var(--muted); margin:0 0 20px; font-size:13px; }
    .kpi { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:12px; margin-bottom:20px; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:10px; padding:16px; margin-bottom:16px; }
    .kpi .card { margin-bottom:0; }
    .kpi .label { font-size:12px; color:var(--muted); text-transform:uppercase; letter-spacing:.03em; }
    .kpi .val { font-size:26px; font-weight:700; margin-top:6px; }
    h2 { margin:0 0 12px; font-size:16px; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th, td { text-align:left; padding:8px 10px; border-bottom:1px solid var(--border); vertical-align:top; }
    th { background:#f9fafb; font-weight:600; }
    .pill { display:inline-block; padding:2px 8px; border-radius:4px; font-size:12px; font-weight:600; }
    .ok { background:#dcfce7; color:var(--ok); }
    .err { background:#fee2e2; color:var(--err); }
    .warn { background:#fef3c7; color:var(--warn); }
    .bar { height:8px; background:#e5e7eb; border-radius:4px; overflow:hidden; min-width:90px; }
    .bar > i { display:block; height:100%; background:var(--pri); }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>OXEN ONE / SLooP FMS — QA Automation Dashboard</h1>
    <p class="sub">Tổng hợp lúc ${esc(new Date().toLocaleString('vi-VN'))} · Nightly + Excel TC + Bug Log + Data Ledger</p>

    ${latest?.environmentStatus === 'ENVIRONMENT_ERROR' ? `<div class="card" style="border-color:#fca5a5;background:#fef2f2"><strong style="color:#991b1b">MÔI TRƯỜNG TEST LỖI:</strong> ${esc(latest.environmentError ?? '')}</div>` : ''}

    <div class="kpi">
      <div class="card"><div class="label">Lần chạy gần nhất</div><div class="val">${esc(passRate)}</div><div class="sub">${latest ? esc(latest.runId) : 'Chưa có results.json'}</div></div>
      <div class="card"><div class="label">Độ phủ Excel Auto</div><div class="val">${totalAuto} / ${totalTcs}</div><div class="sub">${totalTcs ? Math.round((totalAuto / totalTcs) * 100) : 0}% [Auto: Yes]</div></div>
      <div class="card"><div class="label">Log Bug Release</div><div class="val">${bugs.total}</div><div class="sub">Cao: ${bugs.high} · TB: ${bugs.medium} · Thấp: ${bugs.low}</div></div>
      <div class="card"><div class="label">Cách ly (Quarantine)</div><div class="val">${quarantined.length}</div><div class="sub">Ngưỡng: >= 2 flaky / 5 đêm</div></div>
      <div class="card"><div class="label">Sổ dữ liệu AUTO_</div><div class="val">${ledgerCount}</div><div class="sub">Chứng từ theo dõi dọn</div></div>
    </div>

    <div class="card">
      <h2>1. Độ phủ Automation theo Bộ Testcase &amp; Ma trận</h2>
      <table>
        <thead><tr><th>Bộ / Module</th><th>File nguồn</th><th>Tổng TC</th><th>Auto = Yes</th><th>Manual / No</th><th>Tỷ lệ</th></tr></thead>
        <tbody>
          ${coverage.map((c) => {
            const pct = c.total ? Math.round((c.autoYes / c.total) * 100) : 0;
            return `<tr><td><strong>${esc(c.suite)}</strong></td><td><code>${esc(c.file)}</code></td><td>${c.total}</td><td><span class="pill ok">${c.autoYes}</span></td><td>${c.autoNo}</td><td><div class="bar"><i style="width:${pct}%"></i></div> ${pct}%</td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>

    <div class="card">
      <h2>2. Lịch sử các lần chạy Nightly / Playwright (${runs.length} lượt)</h2>
      <table>
        <thead><tr><th>Run ID</th><th>Môi trường</th><th>Trạng thái MT</th><th>Total</th><th>Pass</th><th>Fail</th><th>Flaky</th><th>Skip</th></tr></thead>
        <tbody>
          ${runs.length ? runs.slice(-10).reverse().map((r) => `<tr><td><code>${esc(r.runId)}</code></td><td>${esc(r.environment)}</td><td><span class="pill ${r.environmentStatus === 'ENVIRONMENT_ERROR' ? 'err' : 'ok'}">${esc(r.environmentStatus ?? 'OK')}</span></td><td>${r.summary.total}</td><td>${r.summary.passed}</td><td>${r.summary.failed}</td><td>${r.summary.flaky}</td><td>${r.summary.skipped}</td></tr>`).join('') : '<tr><td colspan="8" class="sub">Chưa có file <code>results/&lt;runId&gt;/results.json</code>. Chạy Nightly hoặc Playwright trên máy TEST để ghi nhận số liệu.</td></tr>'}
        </tbody>
      </table>
    </div>

    <div class="card">
      <h2>3. Fail gần nhất &amp; Danh sách Quarantine (${latestFails.length} fail · ${quarantined.length} cách ly)</h2>
      <table>
        <thead><tr><th>ID</th><th>Module</th><th>BugID</th><th>Lỗi</th></tr></thead>
        <tbody>
          ${latestFails.length ? latestFails.slice(0, 20).map((f) => `<tr><td><code>${esc(f.id)}</code></td><td>${esc(f.module)}</td><td>${esc(f.bugId ?? 'Cần kiểm tra')}</td><td>${esc((f.error ?? '').slice(0, 180))}</td></tr>`).join('') : '<tr><td colspan="4" class="sub">Không có ca Fail trong lượt chạy gần nhất.</td></tr>'}
        </tbody>
      </table>
    </div>

    <div class="card">
      <h2>4. Bug nổi bật từ Log Bug FMS (${bugs.total} bug)</h2>
      <table>
        <thead><tr><th>Mã bug</th><th>Module</th><th>Mức</th><th>Trạng thái</th><th>Tiêu đề</th></tr></thead>
        <tbody>
          ${bugs.recent.map((b) => `<tr><td><code>${esc(b.id)}</code></td><td>${esc(b.module)}</td><td>${esc(b.severity)}</td><td>${esc(b.status)}</td><td>${esc(b.title)}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  return { outPath, runs: runs.length, totalTcs, totalAuto, bugs: bugs.total };
}

if (require.main === module) {
  buildDashboard().then((r) => {
    console.log(`Dashboard OK: ${r.totalAuto}/${r.totalTcs} TC Auto, ${r.bugs} bugs, ${r.runs} run(s) → ${path.relative(projectRoot(), r.outPath)}`);
  });
}
