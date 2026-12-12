#!/usr/bin/env node
/**
 * Lệnh chung của @qa/core khi cài như một gói (npm i @qa/core): chạy trong thư mục project
 * (hoặc đặt QA_PROJECT_DIR). Trong repo mã lõi là .ts; gói dựng bằng `npm run core:pack` chỉ có .js (+ .d.ts).
 * Cả hai đều chạy bằng tsx đi kèm gói.
 *   qa workbench        mở Workbench (http://127.0.0.1:3000/workbench)
 *   qa lint-qa | lint-tc | lint-modules | harvest-labels | dashboard | migrate | check-core
 *   qa app              bật web chạy trên máy của project (project.json → localApp)
 *   qa test [tham số playwright]   chạy test của project (project không có playwright.config.ts thì dùng cấu hình mặc định của lõi)
 *   qa version
 */
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const core = path.resolve(__dirname, '..');
const TOOLS = {
  workbench: 'server.ts', 'lint-qa': 'tools/lint-qa.ts', 'lint-tc': 'tools/lint-tc.ts', 'lint-modules': 'tools/lint-modules.ts',
  'harvest-labels': 'tools/harvest-labels.ts', dashboard: 'tools/build-dashboard.ts', migrate: 'tools/migrate-layout.ts', 'check-core': 'tools/check-core.ts', app: 'tools/local-app.ts',
};
/** File .ts của lõi; gói đã dựng không có .ts thì dùng .js cùng tên */
const coreFile = (rel) => {
  const f = path.join(core, rel);
  const js = f.replace(/\.ts$/, '.js');
  return require('node:fs').existsSync(f) || !require('node:fs').existsSync(js) ? f : js;
};
const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'version' || cmd === '--version') { console.log(require('../package.json').version); process.exit(0); }
if (cmd === 'test') {
  const fs = require('node:fs');
  const dir = path.resolve(process.env.QA_PROJECT_DIR || process.cwd());
  const own = ['playwright.config.ts', 'playwright.config.js', 'playwright.config.mjs'].some((f) => fs.existsSync(path.join(dir, f)));
  const cfg = own ? [] : ['--config', coreFile('playwright/default.config.ts')];
  const cli = require.resolve('@playwright/test/cli', { paths: [dir, core] });
  const r = spawnSync(process.execPath, [cli, 'test', ...cfg, ...args], { stdio: 'inherit', env: process.env, cwd: dir });
  process.exit(r.status ?? 1);
}
if (!TOOLS[cmd]) {
  console.log(`Lệnh: qa <${Object.keys(TOOLS).concat('test', 'version').join(' | ')}>`);
  process.exit(cmd ? 1 : 0);
}
const tsx = require.resolve('tsx/cli', { paths: [process.cwd(), core] });
const r = spawnSync(process.execPath, [tsx, coreFile(TOOLS[cmd]), ...args], { stdio: 'inherit', env: process.env });
process.exit(r.status ?? 1);
