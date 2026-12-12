import type { FullResult, Reporter, TestCase, TestResult, TestStep } from '@playwright/test/reporter';
import writeExcelFile from 'write-excel-file/node';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { projectRoot, inProject } from '../../paths';

/**
 * Báo cáo kết quả ra file Excel cho QA: results/<thời điểm>-results.xlsx
 * Một dòng mỗi TC (gom các lần chạy lặp). File mới, KHÔNG sửa file Excel gốc.
 */
interface Row {
  id: string;
  title: string;
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  flaky: number;
  durationMs: number;
  failedStep: string;
  error: string;
}

const ANSI = /\u001b\[[0-9;]*m/g;
const firstFailedStep = (steps: TestStep[]): string => {
  for (const s of steps) {
    const deeper = firstFailedStep(s.steps);
    if (deeper) return deeper;
    if (s.error) return s.title;
  }
  return '';
};

export default class XlsxReporter implements Reporter {
  private rows = new Map<string, Row>();

  onTestEnd(test: TestCase, result: TestResult) {
    const id = /^(TC(?:-[A-Z0-9]+)+-\d+)/.exec(test.title)?.[1];
    if (!id || result.retry !== test.results.length - 1) return; // chỉ tính lần chạy cuối của mỗi lượt
    const row = this.rows.get(id) ?? { id, title: test.title, total: 0, passed: 0, failed: 0, skipped: 0, flaky: 0, durationMs: 0, failedStep: '', error: '' };
    row.total++;
    row.durationMs += result.duration;
    const outcome = test.outcome();
    if (outcome === 'skipped') row.skipped++;
    else if (result.status === 'passed' && test.results.length > 1) row.flaky++;
    else if (result.status === 'passed') row.passed++;
    else {
      row.failed++;
      if (!row.error) {
        row.failedStep = firstFailedStep(result.steps);
        row.error = (result.error?.message ?? '').replace(ANSI, '').split('\n').slice(0, 4).join(' ').slice(0, 400);
      }
    }
    this.rows.set(id, row);
  }

  async onEnd(_result: FullResult) {
    if (this.rows.size === 0) return;
    const head = ['TestcaseID', 'Tên test', 'Kết quả', 'Số lần chạy', 'Đạt', 'Lỗi', 'Không ổn định', 'Bỏ qua', 'Thời gian TB (giây)', 'Bước lỗi', 'Thông báo lỗi'];
    const fill = (r: Row) => (r.failed ? '#FF9999' : r.flaky ? '#FFD966' : r.skipped === r.total ? '#D9D9D9' : '#C6E0B4');
    const label = (r: Row) => (r.failed ? 'FAIL' : r.flaky ? 'KHÔNG ỔN ĐỊNH' : r.skipped === r.total ? 'BỎ QUA' : 'PASS');
    const data = [
      head.map((value) => ({ value, fontWeight: 'bold' as const, backgroundColor: '#1F4E78', textColor: '#FFFFFF' })),
      ...[...this.rows.values()]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((r) => {
          const bg = fill(r);
          return [
            { value: r.id }, { value: r.title }, { value: label(r), backgroundColor: bg, fontWeight: 'bold' as const },
            { value: r.total }, { value: r.passed }, { value: r.failed }, { value: r.flaky }, { value: r.skipped },
            { value: Math.round(r.durationMs / r.total / 100) / 10 }, { value: r.failedStep }, { value: r.error },
          ];
        }),
    ];
    const d = new Date();
    const p2 = (n: number) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
    const file = inProject('results', `${stamp}-results.xlsx`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await writeExcelFile(data, { columns: [{ width: 22 }, { width: 60 }, { width: 16 }, { width: 12 }, { width: 8 }, { width: 8 }, { width: 14 }, { width: 10 }, { width: 18 }, { width: 50 }, { width: 80 }] }).toFile(file);
    console.log(`\nKết quả Excel: ${path.relative(projectRoot(), file)}`);
  }
}
