/**
 * Đọc file Excel testcase và ghi danh sách TC ra JSON cho runner.
 *   npx tsx tools/export-tc.ts [file.xlsx] [out.json]
 * Mặc định: biến TC_FILE (hoặc defaultTcFile của project.json) → .runner/tc.json
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { readTestCases } from '../runner/excel/reader';
import { projectRoot } from '../paths';
import { tcFile } from '../runner/excel/load';

async function main() {
  const src = path.resolve(process.argv[2] ?? tcFile());
  const out = path.resolve(process.argv[3] ?? '.runner/tc.json');
  const testCases = await readTestCases(src);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ source: src, sourceMtimeMs: fs.statSync(src).mtimeMs, testCases }, null, 2), 'utf8');
  const auto = testCases.filter((t) => t.auto === 'Yes').length;
  console.log(`Đã đọc ${testCases.length} TC (${auto} có [Auto: Yes]) từ ${path.basename(src)} → ${path.relative(projectRoot(), out)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
