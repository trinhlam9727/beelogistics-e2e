/**
 * Kiểm tra testcase trong file Excel theo handbook (docs/handbook-viet-testcase.md).
 *
 * Dùng:
 *   npx tsx tools/lint-tc.ts "<file.xlsx>" [--sheet TC-Search] [--json out.json] [--expand TC-PRS-BV-013] [--quiet]
 *
 * Thoát với mã 1 nếu có lỗi (error). Cảnh báo (warn) và chỗ chưa biết ([?: …]) không làm fail.
 */
import readXlsxFile from 'read-excel-file/node';
import writeExcelFile from 'write-excel-file/node';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { loadCatalog } from '../runner/core/catalog';
import { expandAndValidate, loadFlows, toFullForm, Issue } from '../runner/core/steps';

const EXPECTED_HEADERS = [
  'STT', 'TestcaseID', 'Function', 'Coverage Category', 'Case', 'Summary', 'Role', 'Severity', 'Priority',
  'Requirement Ref', 'Precondition', 'Test Steps', 'Input Data', 'Expected Results', 'Status', 'Note', 'BugID',
];
const KEYWORD_LINE = /^\s*(\d+\.\s*)?(Mở|Nhập|Chọn|Tick|Bỏ tick|Bấm|Kiểm tra|Đóng|Gọi)\s*\|/;

interface Row {
  sheet: string;
  rowNo: number;
  id: string;
  auto: 'Yes' | 'No' | '';
  steps: string;
}

interface Finding extends Issue {
  sheet: string;
  row: number;
  id: string;
}

function args() {
  const a = process.argv.slice(2);
  const get = (k: string) => {
    const i = a.indexOf(k);
    return i >= 0 ? a[i + 1] : undefined;
  };
  return {
    file: a.find((x) => !x.startsWith('--') && /\.xlsx$/i.test(x)),
    sheet: get('--sheet'),
    json: get('--json'),
    expand: get('--expand'),
    report: get('--report'),
    quiet: a.includes('--quiet'),
  };
}

async function readRows(file: string, only?: string): Promise<{ rows: Row[]; headerIssues: string[] }> {
  const sheets = (await readXlsxFile(file)) as { sheet: string; data: unknown[][] }[];
  const rows: Row[] = [];
  const headerIssues: string[] = [];
  const txt = (v: unknown) => (v === null || v === undefined ? '' : String(v));
  for (const ws of sheets) {
    if (!/^TC-/.test(ws.sheet) || (only && ws.sheet !== only)) continue;
    const head = (ws.data[0] ?? []).map((v) => txt(v).trim());
    if (!head.includes('Test Steps')) continue;
    const bad = EXPECTED_HEADERS.filter((h, i) => head[i] !== h);
    if (bad.length) headerIssues.push(`${ws.sheet}: cột/thứ tự cột khác file chuẩn (${bad.join(', ')})`);
    const cId = head.indexOf('TestcaseID');
    const cSteps = head.indexOf('Test Steps');
    const cNote = head.indexOf('Note');
    for (let r = 1; r < ws.data.length; r++) {
      const id = txt(ws.data[r][cId]).trim();
      if (!id) continue;
      const note = txt(ws.data[r][cNote]);
      const m = /^\s*\[Auto:\s*(Yes|No)/i.exec(note);
      rows.push({
        sheet: ws.sheet,
        rowNo: r + 1,
        id,
        auto: m ? ((m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()) as 'Yes' | 'No') : '',
        steps: txt(ws.data[r][cSteps]),
      });
    }
  }
  return { rows, headerIssues };
}

async function main() {
  const o = args();
  if (!o.file) {
    console.error('Thiếu đường dẫn file .xlsx');
    process.exit(2);
  }
  const cat = loadCatalog();
  const flows = loadFlows();
  const { rows, headerIssues } = await readRows(o.file, o.sheet);
  const findings: Finding[] = [];
  let structured = 0;
  let free = 0;
  let ok = 0;

  for (const row of rows) {
    const lines = row.steps.split(/\r?\n/).filter((l) => l.trim());
    const isKw = lines.length > 0 && KEYWORD_LINE.test(lines[0]);
    const push = (i: Issue) => findings.push({ ...i, sheet: row.sheet, row: row.rowNo, id: row.id });
    if (!isKw) {
      free++;
      if (row.auto === 'Yes') push({ line: 0, level: 'error', message: '[Auto: Yes] nhưng Test Steps chưa theo cấu trúc keyword' });
      continue;
    }
    structured++;
    if (!row.auto) push({ line: 0, level: 'warn', message: 'thiếu thẻ [Auto: Yes] hoặc [Auto: No] ở đầu cột Note' });
    const { steps, issues } = expandAndValidate(lines, cat, flows);
    issues.forEach(push);
    if (o.expand === row.id) {
      console.log(`\n== ${row.id} (đã mở rộng luồng, điền component suy ra) ==`);
      steps.forEach((s, i) => console.log(`${String(i + 1).padStart(2)}. ${toFullForm(s)}${s.inferred ? '   (suy ra component)' : ''}`));
    }
    if (row.auto === 'Yes') {
      if (!steps.some((s) => s.action === 'Kiểm tra')) push({ line: 0, level: 'error', message: 'TC [Auto: Yes] không có bước Kiểm tra nào' });
      if (steps.some((s) => s.pending)) push({ line: 0, level: 'error', message: 'TC [Auto: Yes] còn chỗ [?: …] chưa trả lời: đổi thành [Auto: No]' });
    }
    if (!issues.some((i) => i.level === 'error') && !findings.some((f) => f.id === row.id && f.level === 'error')) ok++;
  }

  const errors = findings.filter((f) => f.level === 'error');
  const warns = findings.filter((f) => f.level === 'warn');
  const pend = findings.filter((f) => f.level === 'pending');
  headerIssues.forEach((h) => console.log(`CẢNH BÁO  ${h}`));
  if (!o.quiet) {
    for (const f of findings.filter((x) => x.level !== 'pending')) {
      const where = f.line ? ` dòng ${f.line}` : '';
      console.log(`${f.level === 'error' ? 'LỖI    ' : 'CẢNH BÁO'}  ${f.sheet}!${f.row}  ${f.id}${where}: ${f.message}`);
    }
  }
  console.log(
    `\nTổng ${rows.length} TC: ${structured} theo cấu trúc keyword (${ok} sạch lỗi), ${free} viết tự do. ` +
      `${errors.length} lỗi, ${warns.length} cảnh báo, ${pend.length} chỗ chưa biết [?].`,
  );
  if (o.json) fs.writeFileSync(o.json, JSON.stringify(findings, null, 2), 'utf8');
  if (o.report) {
    // Bảng lỗi cho QA: mỗi lỗi một dòng, nêu sheet, hàng, TC, dòng bước và cách sửa
    const head = ['Mức', 'Sheet', 'Hàng', 'TestcaseID', 'Dòng bước', 'Nội dung'].map((value) => ({ value, fontWeight: 'bold' as const, backgroundColor: '#1F4E78', textColor: '#FFFFFF' }));
    const shown = findings.filter((f) => f.level !== 'pending');
    const body = shown.length
      ? shown.map((f) => [
          { value: f.level === 'error' ? 'LỖI' : 'CẢNH BÁO', backgroundColor: f.level === 'error' ? '#FF9999' : '#FFD966', fontWeight: 'bold' as const },
          { value: f.sheet }, { value: f.row }, { value: f.id }, { value: f.line || '' }, { value: f.message },
        ])
      : [[{ value: 'ĐẠT' }, { value: '' }, { value: '' }, { value: '' }, { value: '' }, { value: 'Không có lỗi hay cảnh báo' }]];
    fs.mkdirSync(path.dirname(path.resolve(o.report)), { recursive: true });
    await writeExcelFile([head, ...body], { columns: [{ width: 12 }, { width: 18 }, { width: 8 }, { width: 18 }, { width: 11 }, { width: 110 }] }).toFile(path.resolve(o.report));
    console.log(`Bảng lỗi cho QA: ${o.report}`);
  }
  process.exit(errors.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
