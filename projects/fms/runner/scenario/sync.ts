import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { ScenarioBundle } from './load';

export const SCENARIO_FILE = process.env.SCENARIO_FILE ?? 'scenarios/e2e.xlsx';
const CACHE = '.runner/scenarios.json';

interface ScenarioCache {
  source: string;
  sourceMtimeMs: number;
  bundle: ScenarioBundle;
}

/** Nạp kịch bản Excel đồng bộ cho spec động (tests/e2e.spec.ts). Tự làm mới cache nếu file Excel đổi. */
export function loadScenariosSync(file = SCENARIO_FILE): ScenarioBundle {
  const src = path.resolve(process.cwd(), file);
  if (!fs.existsSync(src)) throw new Error(`Không thấy file kịch bản Excel: ${src}`);
  const cache = path.resolve(process.cwd(), CACHE);
  const mtime = fs.statSync(src).mtimeMs;

  const fresh = (): ScenarioCache | undefined => {
    if (!fs.existsSync(cache)) return undefined;
    const c = JSON.parse(fs.readFileSync(cache, 'utf8')) as ScenarioCache;
    // Cache cũ (trước GĐ3) thiếu receipts → coi như hết hạn
    return c.source === src && c.sourceMtimeMs === mtime && Array.isArray(c.bundle?.receipts) ? c : undefined;
  };

  let c = fresh();
  if (!c) {
    execFileSync(process.execPath, [require.resolve('tsx/cli'), 'tools/dump-scenarios.ts', src, cache], { stdio: 'inherit' });
    c = fresh();
    if (!c) throw new Error('Không sinh được .runner/scenarios.json từ scenarios/e2e.xlsx');
  }
  return c.bundle;
}
