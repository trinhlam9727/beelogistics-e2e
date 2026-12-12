/**
 * Xuất danh mục nhãn UI ra file Excel để QA tra cứu và sao chép khi viết bước.
 *   npx tsx tools/export-label-sheet.ts [--out results/nhan-ui.xlsx]
 * Cột: Màn hình, Component, Nhãn, Vùng, Ghi chú. Sheet "Tùy chọn": các giá trị của dropdown.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import writeExcelFile from 'write-excel-file/node';
import { loadCatalog } from '../runner/core/catalog';
import { projectRoot, inProject } from '../paths';

async function main() {
  const a = process.argv.slice(2);
  const out = path.resolve(a.includes('--out') ? a[a.indexOf('--out') + 1] : 'results/nhan-ui.xlsx');
  const cat = loadCatalog();
  const raw = JSON.parse(fs.readFileSync(inProject('config/labels.json'), 'utf8')) as { screens: Record<string, { options?: Record<string, string[]> }> };

  const head = (cols: string[]) => cols.map((value) => ({ value, fontWeight: 'bold' as const, backgroundColor: '#1F4E78', textColor: '#FFFFFF' }));
  const rows = [...cat.elements]
    .sort((x, y) => x.screen.localeCompare(y.screen) || x.component.localeCompare(y.component) || (x.scope ?? '').localeCompare(y.scope ?? '') || x.name.localeCompare(y.name))
    .map((e) => [{ value: e.screen }, { value: e.component }, { value: e.name }, { value: e.scope ?? '' }, { value: e.note ?? '' }]);
  const opts: { value: string }[][] = [];
  for (const [screen, s] of Object.entries(raw.screens)) for (const [k, v] of Object.entries(s.options ?? {})) opts.push([{ value: screen }, { value: k }, { value: v.join('; ') }]);

  fs.mkdirSync(path.dirname(out), { recursive: true });
  await writeExcelFile([
    { sheet: 'Nhãn UI', data: [head(['Màn hình', 'Component', 'Nhãn (viết đúng như vậy)', 'Vùng', 'Ghi chú']), ...rows], columns: [{ width: 18 }, { width: 14 }, { width: 38 }, { width: 28 }, { width: 60 }] },
    { sheet: 'Tùy chọn', data: [head(['Màn hình', 'Dropdown', 'Các giá trị']), ...opts], columns: [{ width: 18 }, { width: 22 }, { width: 80 }] },
  ]).toFile(out);
  console.log(`Đã xuất ${rows.length} nhãn và ${opts.length} danh sách tùy chọn: ${path.relative(projectRoot(), out)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
