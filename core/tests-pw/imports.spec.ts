import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
// Import tĩnh một đường con, đúng kiểu project dùng
import { loginRole } from '@qa/core/pages/login';

/**
 * G-32 – mọi import @qa/core/* mà các project dùng phải nạp được khi chạy qua Playwright:
 * 1. Từng đường @qa/core/<x> tìm thấy trong projects/<p>/ nạp được bằng import động (kiểu từng hỏng).
 * 2. Từng file của project (không phải spec, không phải config) có import @qa/core nạp được bằng import tĩnh:
 *    run.js sinh .gen/<project>.spec.ts (import tĩnh từng file, dùng tsconfig của project), để bắt cả chuỗi import trong lõi.
 *    (Import động một file .ts có đường tắt @utils/* cũng không chạy dưới Playwright, nên không dùng cách đó.)
 * Không cần mạng hay tài khoản: chỉ nạp module, không mở ứng dụng. Chạy bằng tests-pw/run.js (đặt thư mục project,
 * tsconfig của project và tài khoản giả).
 */
const REPO = path.resolve(__dirname, '..', '..');
const PROJECTS = path.join(REPO, 'projects');

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'test-results', 'results', 'playwright-report', '.auth', '.runner'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (/\.(ts|js)$/.test(e.name)) out.push(p);
  }
  return out;
}

// run.js chạy từng project một (QA_IMPORT_PROJECT) với tsconfig và thư mục của project đó
const only = process.env.QA_IMPORT_PROJECT;
const projects = (fs.existsSync(PROJECTS) ? fs.readdirSync(PROJECTS).filter((d) => fs.existsSync(path.join(PROJECTS, d, 'project.json'))) : []).filter((d) => !only || d === only);
const SPEC_RE = /['"](@qa\/core\/[^'"]+)['"]/g;

for (const name of projects) {
  const root = path.join(PROJECTS, name);
  const files = walk(root).filter((f) => fs.readFileSync(f, 'utf8').includes('@qa/core/'));
  const specs = [...new Set(files.flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(SPEC_RE)].map((m) => m[1])))].sort();

  // Project chỉ có cấu hình (không có file .ts nào, ví dụ demo) không import lõi: không có gì để kiểm
  const hasCode = walk(root).some((f) => f.endsWith('.ts'));
  test(`${name}: mọi đường @qa/core/* project dùng nạp được bằng import động qua Playwright (${specs.length} đường)`, async () => {
    test.skip(!hasCode, 'project chỉ có cấu hình, không có mã TypeScript import lõi');
    expect(specs.length).toBeGreaterThan(0);
    const failed: string[] = [];
    for (const s of specs) {
      try {
        const m = await import(s);
        if (!m || !Object.keys(m).length) failed.push(`${s}: module rỗng`);
      } catch (e) { failed.push(`${s}: ${String((e as Error).message).split('\n')[0]}`); }
    }
    expect(failed, failed.join('\n')).toEqual([]);
  });
}

test('loginRole nạp env lúc gọi (import động bên trong lõi) chạy được qua Playwright: vai không có báo câu thường', async () => {
  expect(typeof loginRole).toBe('function');
  await expect(loginRole({} as never, 'vai-khong-co')).rejects.toThrow(/Vai "vai-khong-co" không có trong project\.json/);
});
