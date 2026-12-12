import readXlsxFile from 'read-excel-file/node';
import type { TestCaseRaw } from '../core/types';

const txt = (v: unknown) => (v === null || v === undefined ? '' : String(v));

/** Đọc mọi sheet TC-* có cột "Test Steps"; cột nhận theo tên tiêu đề, không theo vị trí. */
export async function readTestCases(file: string): Promise<TestCaseRaw[]> {
  const sheets = (await readXlsxFile(file)) as { sheet: string; data: unknown[][] }[];
  const out: TestCaseRaw[] = [];
  for (const ws of sheets) {
    if (!/^TC-/.test(ws.sheet)) continue;
    const head = (ws.data[0] ?? []).map((v) => txt(v).trim());
    const col = (n: string) => head.indexOf(n);
    const cId = col('TestcaseID');
    const cSteps = col('Test Steps');
    if (cId < 0 || cSteps < 0) continue;
    const cSum = col('Summary');
    const cPri = col('Priority');
    const cExp = col('Expected Results');
    const cPre = col('Precondition');
    const cInp = col('Input Data');
    const cNote = col('Note');
    for (let r = 1; r < ws.data.length; r++) {
      const row = ws.data[r];
      const id = txt(row[cId]).trim();
      if (!id) continue;
      const note = cNote >= 0 ? txt(row[cNote]) : '';
      const m = /^\s*\[Auto:\s*(Yes|No)/i.exec(note);
      const pri = cPri >= 0 ? txt(row[cPri]).trim() : '';
      out.push({
        id,
        sheet: ws.sheet,
        row: r + 1,
        summary: cSum >= 0 ? txt(row[cSum]).trim() : '',
        priority: (['P1', 'P2', 'P3'].includes(pri) ? pri : '') as TestCaseRaw['priority'],
        auto: m ? ((m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()) as 'Yes' | 'No') : '',
        bugKnown: /^\s*\[Auto:[^\]]*\|\s*Bug-known/i.test(note),
        lines: txt(row[cSteps]).split(/\r?\n/).filter((l) => l.trim()),
        precondition: cPre >= 0 ? txt(row[cPre]) : '',
        inputData: cInp >= 0 ? txt(row[cInp]) : '',
        expected: cExp >= 0 ? txt(row[cExp]) : '',
        note,
      });
    }
  }
  return out;
}
