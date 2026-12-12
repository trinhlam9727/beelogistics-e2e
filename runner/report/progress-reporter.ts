import type { FullConfig, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';

/**
 * U.11: báo tiến độ cho QA Workbench ("đang chạy testcase 5/23"). Chỉ bật khi Workbench đặt WB_PROGRESS=1.
 * Mỗi sự kiện là một dòng "@@wb {json}" trên stdout; Workbench đọc rồi bỏ khỏi log hiển thị.
 * Bước đăng nhập (project setup) không tính là testcase.
 */
const isSetup = (t: TestCase) => t.parent.project()?.name === 'setup';
const idOf = (t: TestCase) => t.title.split(/\s+/)[0] ?? t.title;
const emit = (o: object) => process.stdout.write('@@wb ' + JSON.stringify(o) + '\n');

export default class ProgressReporter implements Reporter {
  onBegin(_c: FullConfig, suite: Suite) {
    emit({ e: 'begin', total: suite.allTests().filter((t) => !isSetup(t)).length });
  }
  onTestBegin(test: TestCase) {
    emit({ e: 'start', id: isSetup(test) ? 'đăng nhập' : idOf(test) });
  }
  onTestEnd(test: TestCase, result: TestResult) {
    // Lần chạy lại (retry) chưa phải kết quả cuối
    if (result.status !== 'passed' && result.status !== 'skipped' && result.retry < test.retries) return;
    const status = test.expectedStatus === 'failed' && result.status === 'failed' ? 'expected-fail' : result.status;
    emit({ e: 'end', id: idOf(test), status, setup: isSetup(test) || undefined });
  }
  printsToStdio() { return false; }
}
