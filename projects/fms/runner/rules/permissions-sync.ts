import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { PermissionsBundle } from './permissions';

export const PERM_FILE = process.env.PERM_FILE ?? 'rules/permissions.xlsx';
const CACHE = '.runner/permissions.json';

interface PermissionsCache {
  source: string;
  sourceMtimeMs: number;
  bundle: PermissionsBundle;
}

export function loadPermissionsSync(file = PERM_FILE): PermissionsBundle {
  const src = path.resolve(process.cwd(), file);
  if (!fs.existsSync(src)) throw new Error(`Không thấy file permissions Excel: ${src}`);
  const cache = path.resolve(process.cwd(), CACHE);
  const mtime = fs.statSync(src).mtimeMs;

  const fresh = (): PermissionsCache | undefined => {
    if (!fs.existsSync(cache)) return undefined;
    const c = JSON.parse(fs.readFileSync(cache, 'utf8')) as PermissionsCache;
    return c.source === src && c.sourceMtimeMs === mtime ? c : undefined;
  };

  let c = fresh();
  if (!c) {
    // Dump script or inline helper
    const pyOrTs = `
import * as fs from 'fs';
import { loadPermissions } from './runner/rules/permissions';
loadPermissions(${JSON.stringify(src)}).then(b => {
  fs.mkdirSync(${JSON.stringify(path.dirname(cache))}, { recursive: true });
  fs.writeFileSync(${JSON.stringify(cache)}, JSON.stringify({ source: ${JSON.stringify(src)}, sourceMtimeMs: ${mtime}, bundle: b }, null, 2));
}).catch(e => { console.error(e); process.exit(1); });
    `;
    execFileSync(process.execPath, [require.resolve('tsx/cli'), '-e', pyOrTs], { stdio: 'inherit' });
    c = fresh();
    if (!c) throw new Error('Không sinh được .runner/permissions.json từ rules/permissions.xlsx');
  }
  return c.bundle;
}
