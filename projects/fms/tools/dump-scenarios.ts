/**
 * Đọc scenarios/e2e.xlsx và lưu cache JSON cho runner đồng bộ (tests/e2e.spec.ts).
 *   npx tsx tools/dump-scenarios.ts [scenarios/e2e.xlsx] [.runner/scenarios.json]
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { loadScenarios } from '../runner/scenario/load';

async function main() {
  const src = path.resolve(process.argv[2] ?? process.env.SCENARIO_FILE ?? 'scenarios/e2e.xlsx');
  const out = path.resolve(process.argv[3] ?? '.runner/scenarios.json');
  const bundle = await loadScenarios(src);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(
    out,
    JSON.stringify({ source: src, sourceMtimeMs: fs.statSync(src).mtimeMs, bundle }, null, 2),
    'utf8',
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
