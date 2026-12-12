#!/usr/bin/env node
/**
 * G-32: chạy kiểm import qua Playwright cho TỪNG project trong projects/, mỗi lần dùng tsconfig của chính project đó
 * (đường tắt như @pages/*, @utils/* là của project) và tài khoản giả (chỉ nạp module, không mở mạng, không đăng nhập).
 *   npm run -w core test:imports
 */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const repo = path.resolve(__dirname, '..', '..');
const dir = path.join(repo, 'projects');
const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'project.json'))) : [];
if (!names.length) { console.log('Không có project nào trong projects/'); process.exit(0); }
const cli = require.resolve('@playwright/test/cli', { paths: [repo, __dirname] });
let bad = 0;
function walk(d, out = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (['node_modules', 'test-results', 'results', 'playwright-report', '.auth', '.runner'].includes(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out); else if (/\.ts$/.test(e.name)) out.push(p);
  }
  return out;
}
for (const name of names) {
  const root = path.join(dir, name);
  const project = JSON.parse(fs.readFileSync(path.join(root, 'project.json'), 'utf8'));
  const env = { ...process.env, QA_PROJECT_DIR: root, QA_IMPORT_PROJECT: name, TEST_ENV: process.env.TEST_ENV || 'test', BASE_URL: process.env.BASE_URL || 'http://127.0.0.1:9' };
  for (const r of project.roles || []) { env[r.userVar] ||= 'kiem-import'; env[r.passVar] ||= 'kiem-import'; }
  const tsconfig = path.join(root, 'tsconfig.json');
  // Sinh spec import tĩnh từng file của project có dùng @qa/core (không gồm spec, config, setup)
  const gen = path.join(__dirname, '.gen');
  fs.mkdirSync(gen, { recursive: true });
  const files = walk(root).filter((f) => !/\.spec\.ts$|playwright\.config\.ts$|\.setup\.ts$|\.test\.ts$/.test(f) && fs.readFileSync(f, 'utf8').includes('@qa/core'));
  const rel = (f) => { let r = path.relative(gen, f).split(path.sep).join('/').replace(/\.ts$/, ''); return r.startsWith('.') ? r : './' + r; };
  const lines = ["import { test, expect } from '@playwright/test';", ...files.map((f, i) => `import * as m${i} from '${rel(f)}';`),
    `test('${name}: ${files.length} file của project có import @qa/core nạp được bằng import tĩnh qua Playwright', () => {`,
    `  const mods = [${files.map((_, i) => 'm' + i).join(', ')}];`,
    `  expect(mods.every((m) => m && typeof m === 'object')).toBe(true);`,
    `});`, ''];
  for (const f of fs.readdirSync(gen)) fs.rmSync(path.join(gen, f));
  fs.writeFileSync(path.join(gen, `${name}.spec.ts`), lines.join('\n'));
  console.log(`\n== Kiểm import @qa/core của project ${name} qua Playwright`);
  const r = spawnSync(process.execPath, [cli, 'test', '-c', __dirname, ...(fs.existsSync(tsconfig) ? ['--tsconfig', tsconfig] : [])], { stdio: 'inherit', env, cwd: root });
  if (r.status !== 0) bad++;
}
fs.rmSync(path.join(__dirname, '.gen'), { recursive: true, force: true });
process.exit(bad ? 1 : 0);
