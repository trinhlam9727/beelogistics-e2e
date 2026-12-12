import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { TestCaseRaw } from '../core/types';
import { projectRoot, inProject } from '../../paths';
import { loadProject } from '../../project';

/** File Excel nguồn: biến môi trường TC_FILE, không có thì file mặc định của project (project.json defaultTcFile) */
export function tcFile(): string {
  return process.env.TC_FILE ?? loadProject().defaultTcFile ?? 'specs/testcases.xlsx';
}
/** Giữ tên cũ cho mã đã dùng hằng TC_FILE */
export const TC_FILE = tcFile();
const CACHE = () => inProject('.runner/tc.json');

interface Cache {
  source: string;
  sourceMtimeMs: number;
  testCases: TestCaseRaw[];
}

/**
 * Nạp danh sách TC đồng bộ (Playwright cần danh sách test ngay lúc nạp file spec).
 * Excel được đọc bất đồng bộ nên kết quả lưu trong .runner/tc.json; cache cũ hơn file Excel thì sinh lại.
 */
export function loadTestCases(): TestCaseRaw[] {
  const src = path.resolve(projectRoot(), tcFile());
  if (!fs.existsSync(src)) throw new Error(`Không thấy file Excel testcase: ${src} (đặt biến TC_FILE)`);
  const cache = CACHE();
  const mtime = fs.statSync(src).mtimeMs;

  const fresh = (): Cache | undefined => {
    if (!fs.existsSync(cache)) return undefined;
    const c = JSON.parse(fs.readFileSync(cache, 'utf8')) as Cache;
    return c.source === src && c.sourceMtimeMs === mtime ? c : undefined;
  };

  let c = fresh();
  if (!c) {
    execFileSync(process.execPath, [require.resolve('tsx/cli'), path.join(__dirname, '..', '..', 'tools', 'export-tc.ts'), src, cache], { stdio: 'inherit' });
    c = fresh();
    if (!c) throw new Error('Không sinh được .runner/tc.json từ file Excel');
  }
  return c.testCases;
}
