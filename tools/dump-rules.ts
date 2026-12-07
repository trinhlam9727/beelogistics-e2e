import * as fs from 'node:fs';
import * as path from 'node:path';
import { loadRules } from '../runner/rules/load';

async function main() {
  const src = path.resolve(process.argv[2] ?? 'rules/state-machine.xlsx');
  const out = path.resolve(process.argv[3] ?? '.runner/rules.json');
  const bundle = await loadRules(src);
  const payload = {
    source: src,
    sourceMtimeMs: fs.statSync(src).mtimeMs,
    bundle,
  };
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(payload, null, 2), 'utf8');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
