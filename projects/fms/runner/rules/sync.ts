import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { RulesBundle } from './load';

export const RULES_FILE = process.env.RULES_FILE ?? 'rules/state-machine.xlsx';
const CACHE = '.runner/rules.json';

interface RulesCache {
  source: string;
  sourceMtimeMs: number;
  bundle: RulesBundle;
}

/** Nạp ma trận trạng thái Excel đồng bộ cho tests/rules/state.spec.ts */
export function loadRulesSync(file = RULES_FILE): RulesBundle {
  const src = path.resolve(process.cwd(), file);
  if (!fs.existsSync(src)) throw new Error(`Không thấy file rules Excel: ${src}`);
  const cache = path.resolve(process.cwd(), CACHE);
  const mtime = fs.statSync(src).mtimeMs;

  const fresh = (): RulesCache | undefined => {
    if (!fs.existsSync(cache)) return undefined;
    const c = JSON.parse(fs.readFileSync(cache, 'utf8')) as RulesCache;
    return c.source === src && c.sourceMtimeMs === mtime ? c : undefined;
  };

  let c = fresh();
  if (!c) {
    execFileSync(process.execPath, [require.resolve('tsx/cli'), 'tools/dump-rules.ts', src, cache], { stdio: 'inherit' });
    c = fresh();
    if (!c) throw new Error('Không sinh được .runner/rules.json từ rules/state-machine.xlsx');
  }
  return c.bundle;
}
