/**
 * U.12: kiểm tra mọi file testcase trong specs/modules/ (cú pháp keyword, cột chuẩn) và config/modules.json.
 * - File có trong specs/modules/ mà không khai trong modules.json → lỗi (Workbench không thấy file đó).
 * - Mã TC trùng giữa các file module → lỗi (Workbench tự tìm file theo mã TC).
 * Chạy: npm run lint-modules
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import readXlsxFile from 'read-excel-file/node';
import { lintModules, moduleUnits } from '../workbench/modules';
import { projectRoot, coreFile } from '../paths';

const ROOT = projectRoot();
const DIR = path.join(ROOT, 'specs', 'modules');

function walk(d: string): string[] {
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith('~$')) return [];
    const p = path.join(d, e.name);
    return e.isDirectory() ? walk(p) : /\.xlsx$/i.test(e.name) ? [p] : [];
  });
}

async function main() {
  let errors = 0;
  for (const f of lintModules()) {
    console.log(`${f.level === 'error' ? '✗' : '!'} ${f.where}: ${f.message}`);
    if (f.level === 'error') errors++;
  }
  const declared = new Set(moduleUnits().map((u) => u.file));
  const files = walk(DIR).map((p) => path.relative(ROOT, p).replace(/\\/g, '/'));
  const owner = new Map<string, string>();
  let total = 0;
  for (const f of files) {
    if (!declared.has(f)) { console.log(`✗ ${f}: chưa khai trong config/modules.json`); errors++; }
    const r = spawnSync(process.execPath, [require.resolve('tsx/cli'), coreFile('tools', 'lint-tc.ts'), f, '--quiet'], { cwd: ROOT, encoding: 'utf8' });
    const last = (r.stdout || '').trim().split('\n').pop() ?? '';
    console.log(`${r.status === 0 ? '✓' : '✗'} ${f}: ${last}`);
    if (r.status !== 0) { errors++; console.log((r.stdout || '') + (r.stderr || '')); }
    const sheets = (await readXlsxFile(path.join(ROOT, f))) as { sheet: string; data: unknown[][] }[];
    for (const ws of sheets) {
      if (!/^TC-/.test(ws.sheet)) continue;
      const head = (ws.data[0] ?? []).map((v) => String(v ?? '').trim());
      const c = head.indexOf('TestcaseID');
      if (c < 0 || !head.includes('Test Steps')) continue;
      for (const row of ws.data.slice(1)) {
        const id = String(row[c] ?? '').trim();
        if (!id) continue;
        total++;
        const prev = owner.get(id);
        if (prev && prev !== `${f}#${ws.sheet}`) { console.log(`✗ Mã ${id} trùng: ${prev} và ${f}#${ws.sheet}`); errors++; }
        owner.set(id, `${f}#${ws.sheet}`);
      }
    }
  }
  if (errors) { console.error(`Lint module lỗi: ${errors}`); process.exit(1); }
  console.log(`Lint module OK: ${files.length}/${declared.size} file có testcase, ${total} testcase.`);
}
main().catch((e) => { console.error(e); process.exit(2); });
