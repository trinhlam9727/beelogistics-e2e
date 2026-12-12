#!/usr/bin/env node
/**
 * Q-GATE: mo-workbench.bat <project> /ci gọi file này. Bật Workbench đúng như khi bấm đúp
 * (thư mục projects/<project>, tsx của repo, core/server.ts), chờ trang /workbench và /api/qa/version trả 200, rồi tắt.
 * Thoát mã 0 khi mở được, 1 khi không (in 40 dòng cuối nhật ký Workbench).
 *   node scripts/kiem-workbench.js demo [cổng=3000]
 */
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

async function kiemWorkbench(project, port = 3000, timeoutMs = 90_000) {
  const root = path.resolve(__dirname, '..');
  const dir = path.join(root, 'projects', project);
  if (!fs.existsSync(path.join(dir, 'project.json'))) return { ok: false, log: `Không có projects/${project}/project.json` };
  const tsx = require.resolve('tsx/cli', { paths: [root] });
  const env = { ...process.env, PORT: String(port) };
  delete env.QA_PROJECT_DIR;
  const child = spawn(process.execPath, [tsx, path.join(root, 'core', 'server.ts')], { cwd: dir, env, windowsHide: true });
  let log = '';
  child.stdout.on('data', (d) => { log += d; });
  child.stderr.on('data', (d) => { log += d; });
  const base = `http://127.0.0.1:${port}`;
  const until = Date.now() + timeoutMs;
  let ok = false;
  while (Date.now() < until && child.exitCode === null) {
    try {
      const [a, b] = await Promise.all([fetch(`${base}/workbench`), fetch(`${base}/api/qa/version`)]);
      if (a.ok && b.ok) { ok = true; break; }
    } catch { /* chưa lên */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  await new Promise((r) => {
    if (child.exitCode !== null) return r();
    child.once('exit', r);
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
    else child.kill();
    setTimeout(r, 5000);
  });
  return { ok, log };
}

if (require.main === module) {
  const [project = 'fms', port = '3000'] = process.argv.slice(2);
  kiemWorkbench(project, Number(port)).then((r) => {
    if (r.ok) { console.log(`Workbench (project ${project}) mở được tại cổng ${port}: OK`); process.exit(0); }
    console.error(`LỖI: Workbench (project ${project}) không mở được.\n${r.log.split('\n').slice(-40).join('\n')}`);
    process.exit(1);
  });
}

module.exports = { kiemWorkbench };
