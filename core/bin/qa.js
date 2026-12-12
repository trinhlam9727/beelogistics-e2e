#!/usr/bin/env node
/**
 * Lệnh chung của @qa/core khi cài như một gói (npm i @qa/core): chạy trong thư mục project
 * (hoặc đặt QA_PROJECT_DIR). Mã lõi là TypeScript, chạy bằng tsx đi kèm gói.
 *   qa workbench        mở Workbench (http://127.0.0.1:3000/workbench)
 *   qa lint-qa | lint-tc | lint-modules | harvest-labels | dashboard | migrate | check-core
 *   qa version
 */
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const core = path.resolve(__dirname, '..');
const TOOLS = {
  workbench: 'server.ts', 'lint-qa': 'tools/lint-qa.ts', 'lint-tc': 'tools/lint-tc.ts', 'lint-modules': 'tools/lint-modules.ts',
  'harvest-labels': 'tools/harvest-labels.ts', dashboard: 'tools/build-dashboard.ts', migrate: 'tools/migrate-layout.ts', 'check-core': 'tools/check-core.ts',
};
const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'version' || cmd === '--version') { console.log(require('../package.json').version); process.exit(0); }
if (!TOOLS[cmd]) {
  console.log(`Lệnh: qa <${Object.keys(TOOLS).concat('version').join(' | ')}>`);
  process.exit(cmd ? 1 : 0);
}
const tsx = require.resolve('tsx/cli', { paths: [process.cwd(), core] });
const r = spawnSync(process.execPath, [tsx, path.join(core, TOOLS[cmd]), ...args], { stdio: 'inherit', env: process.env });
process.exit(r.status ?? 1);
