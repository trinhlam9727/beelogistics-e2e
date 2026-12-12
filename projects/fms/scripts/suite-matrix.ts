import { spawnSync } from 'child_process';
import fs from 'fs';

// 1. Lấy danh sách test (không chạy test)
const res = spawnSync('npx playwright test --list --reporter=json', {
  encoding: 'utf8',
  shell: true,
  maxBuffer: 50 * 1024 * 1024,
});
const out = res.stdout ?? '';

// 2. Cắt phần JSON, bỏ các dòng log lẫn vào phía trước
const start = out.indexOf('{');
if (start < 0) {
  console.error('Không đọc được danh sách test từ Playwright.');
  console.error('--- Lỗi Playwright báo ---\n' + (res.stderr || out));
  process.exit(1);
}
const json = JSON.parse(out.slice(start));

// 3. In lỗi load file test (nếu có) nhưng vẫn tiếp tục
for (const e of json.errors ?? []) {
  console.warn('⚠ ' + (e.message ?? JSON.stringify(e)).split('\n')[0]);
}

type Row = { id: string; title: string; file: string; tags: string[] };
const rows: Row[] = [];
const seen = new Set<string>();   // cùng test chạy ở nhiều project chỉ đếm một lần

function walk(suite: any, file = '') {
  const f = suite.file || file;
  if (/\.setup\.ts$/.test(f)) return;   // file setup không phải testcase
  for (const spec of suite.specs ?? []) {
    const key = `${f}::${spec.title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const tags = [...new Set((spec.tags ?? []).map((t: string) => '@' + t.replace(/^@/, '')))] as string[];
    // Nhận TC-LOGIN-001, TC-PRS-FV-001, TC-INQ-DL-0003 (nhiều đoạn chữ rồi số)
    const id = spec.title.match(/^(TC(?:-[A-Z0-9]+)+-\d+)/)?.[1] ?? '(thiếu mã TC)';
    rows.push({ id, title: spec.title, file: f, tags });
  }
  for (const s of suite.suites ?? []) walk(s, f);
}
(json.suites ?? []).forEach((s: any) => walk(s));

if (rows.length === 0) {
  console.error('Playwright không tìm thấy test nào. Kiểm tra thư mục tests/ và tên file *.spec.ts.');
  process.exit(1);
}

// 4. Gom theo module
const SUITES = ['@smoke', '@regression'];
const TYPES = ['@api', '@security', '@slow', '@wip'];
const byModule = new Map<string, Row[]>();
for (const r of rows) {
  const mod = r.tags.find(t => !SUITES.includes(t) && !TYPES.includes(t)) ?? '(chưa gắn module)';
  byModule.set(mod, [...(byModule.get(mod) ?? []), r]);
}

// 5. Ghi file Markdown
const has = (r: Row, t: string) => (r.tags.includes(t) ? '✔' : '');
let md = `# Suite matrix\n\nSinh tự động lúc ${new Date().toLocaleString('vi-VN')}. Không sửa tay.\n\n`;
md += `| Module | Tổng | @smoke | @regression |\n| --- | --- | --- | --- |\n`;
for (const [m, list] of byModule)
  md += `| ${m} | ${list.length} | ${list.filter(r => has(r, '@smoke')).length} | ${list.filter(r => has(r, '@regression')).length} |\n`;

for (const [m, list] of byModule) {
  md += `\n## ${m}\n\n| ID | Tên test | File | @smoke | @regression | Tag khác |\n| --- | --- | --- | --- | --- | --- |\n`;
  for (const r of list.sort((a, b) => a.id.localeCompare(b.id)))
    md += `| ${r.id} | ${r.title} | ${r.file} | ${has(r, '@smoke')} | ${has(r, '@regression')} | ${r.tags.filter(t => !SUITES.includes(t)).join(' ')} |\n`;
}

fs.mkdirSync('docs/reports', { recursive: true });
fs.writeFileSync('docs/reports/suite-matrix.md', md);
console.log(`Đã ghi ${rows.length} test vào docs/reports/suite-matrix.md`);