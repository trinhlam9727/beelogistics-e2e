import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { explainFailure, type Failure } from './explain';
import { moduleUnits } from '../../workbench/modules';
import { readTestCases } from '../excel/reader';
import { prepare } from '../core/prepare';
import { describeStep } from '../core/describe';
import { buildRegistry } from '../keywords';
import { projectRoot, inProject } from '../../paths';

export interface ResultRecord {
  id: string;
  title: string;
  file: string;
  module: string;
  /** U.11: submodule theo config/modules.json (trống với module không có submodule hoặc test code) */
  submodule?: string;
  /** U.11: suite và plan của lượt chạy Workbench */
  suite?: string;
  plan?: string;
  tcFile?: string;
  priority: string;
  tags: string[];
  status: 'passed' | 'failed' | 'skipped' | 'flaky' | 'timedOut' | 'interrupted';
  durationMs: number;
  retries: number;
  flaky: boolean;
  quarantined: boolean;
  bugId: string | null;
  error: string | null;
  screenshots: string[];
  /** U.11: lỗi bằng câu thường (chỉ có khi fail, hoặc Bug-known bỗng đạt) */
  failure?: Failure;
  /** Tóm tắt testcase cho bug nháp */
  tc?: { summary: string; precondition: string; priority: string };
}

export interface RunResultsReport {
  runId: string;
  build: string;
  environment: string;
  environmentStatus?: 'OK' | 'ENVIRONMENT_ERROR';
  environmentError?: string;
  generatedAt: string;
  /** U.11: lượt chạy Workbench (suite hoặc plan) */
  kind?: 'suite' | 'plan';
  target?: string;
  suite?: string;
  plan?: string;
  summary: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    flaky: number;
    durationMs: number;
  };
  tests: ResultRecord[];
}

const ANSI = /\u001b\[[0-9;]*m/g;
const BUG_RE = /\b(BUG-[A-Z0-9-]+|QC-\d+)\b/;
const ID_RE = /^((?:TC|E2E|SCN|SMK|ST|COST|FIN)(?:[-_][A-Z0-9]+)+)/;

function loadQuarantinedIds(): Set<string> {
  try {
    const p = inProject('config/quarantine.json');
    if (!fs.existsSync(p)) return new Set();
    const raw = JSON.parse(fs.readFileSync(p, 'utf8')) as { quarantined?: { id: string }[] };
    return new Set((raw.quarantined ?? []).map((q) => q.id?.trim()).filter(Boolean));
  } catch {
    return new Set();
  }
}

/**
 * GĐ1.6 + GĐ4.3: Bộ ghi kết quả chuẩn hóa ra `results/<runId>/results.json` và `results/latest-results.json`.
 */
interface Pending { stepTitles: string[]; failedIndex: number; message: string; expectedFail: boolean; status: ResultRecord['status'] | 'passed'; isSetup: boolean; tcFile?: string }

/** Module/submodule của một file Excel testcase theo config/modules.json */
function unitOf(tcFile?: string): { module: string; submodule: string } | undefined {
  if (!tcFile) return undefined;
  try {
    const u = moduleUnits().find((x) => path.resolve(x.file) === path.resolve(tcFile));
    return u ? { module: u.moduleName, submodule: u.subName ?? '' } : undefined;
  } catch { return undefined; }
}

export default class JsonResultsReporter implements Reporter {
  private runId = '';
  private startMs = Date.now();
  private records = new Map<string, ResultRecord>();
  private pending = new Map<string, Pending>();
  private quarantinedIds = loadQuarantinedIds();

  onBegin(_config: FullConfig, _suite: Suite) {
    this.startMs = Date.now();
    const d = new Date();
    const p2 = (n: number) => String(n).padStart(2, '0');
    this.runId =
      process.env.RUN_ID ||
      `run-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
  }

  onTestEnd(test: TestCase, result: TestResult) {
    if (result.retry !== test.results.length - 1) return;

    let id = ID_RE.exec(test.title)?.[1] ?? test.title.split(/\s+/)[0] ?? test.id;
    const tags = test.tags ?? [];
    const priority = tags.find((t) => /^@P[0-3]$/i.test(t))?.slice(1).toUpperCase() ?? (tags.includes('@smoke') ? 'P1' : 'P2');
    // File spec chứa test (không phải nơi gọi test()): testcase keyword được khai trong lõi nhưng thuộc tests/tc.spec.ts của project
    let fileSuite: Suite | undefined = test.parent;
    while (fileSuite && fileSuite.type !== 'file') fileSuite = fileSuite.parent;
    const relFile = path.relative(projectRoot(), fileSuite?.location?.file ?? test.location.file).replace(/\\/g, '/');
    // Testcase Excel: module/submodule theo config/modules.json (annotation của tests/tc.spec.ts); test code: thư mục con của tests/
    const tcFile = test.annotations.find((a) => a.type === 'tcFile')?.description;
    const unit = unitOf(tcFile);
    const isSetupFile = /(^|\/)setup\//.test(relFile) || /\.setup\.ts$/.test(relFile);
    if (isSetupFile) id = 'ĐĂNG-NHẬP';
    const moduleName = unit?.module ?? test.annotations.find((a) => a.type === 'module')?.description ?? relFile.split('/')[1] ?? 'general';
    const isSetup = isSetupFile;
    const outcome = test.outcome();
    const flaky = outcome === 'flaky' || (result.status === 'passed' && test.results.length > 1);
    const status: ResultRecord['status'] = flaky ? 'flaky' : result.status;

    const errorMsg = result.error?.message ? result.error.message.replace(ANSI, '').slice(0, 800) : null;
    const bugAnn = test.annotations.find((a) => /bug/i.test(a.type))?.description;
    const bugFromErr = errorMsg ? BUG_RE.exec(errorMsg)?.[1] : undefined;
    const bugFromTitle = BUG_RE.exec(test.title)?.[1];
    const bugId = bugFromErr ?? bugFromTitle ?? (bugAnn ? BUG_RE.exec(bugAnn)?.[1] ?? bugAnn : null);

    // U.11: chép ảnh vào results/<runId>/shots/ vì Playwright xóa test-results/ ở lượt chạy sau (plan nhiều lượt)
    const shotsDir = inProject('results', this.runId, 'shots');
    const screenshots = result.attachments
      .filter((a) => a.contentType.startsWith('image/') && a.path && fs.existsSync(a.path))
      .map((a, i) => {
        try {
          fs.mkdirSync(shotsDir, { recursive: true });
          const dest = path.join(shotsDir, `${id.replace(/[^A-Za-z0-9_-]/g, '_')}${i ? '-' + (i + 1) : ''}${path.extname(a.path!) || '.png'}`);
          fs.copyFileSync(a.path!, dest);
          return path.relative(projectRoot(), dest).replace(/\\/g, '/');
        } catch {
          return path.relative(projectRoot(), a.path!).replace(/\\/g, '/');
        }
      });
    const expectedFail = test.expectedStatus === 'failed';
    if (result.status !== 'skipped' && (result.status !== 'passed' || expectedFail)) {
      const steps = result.steps.filter((x) => x.category === 'test.step');
      this.pending.set(test.id, {
        stepTitles: steps.map((x) => x.title),
        failedIndex: steps.findIndex((x) => x.error),
        message: result.error?.message ?? (result.errors ?? []).map((e) => e.message ?? '').join('\n'),
        expectedFail, status: result.status, isSetup, tcFile,
      });
    } else this.pending.delete(test.id);

    this.records.set(test.id, {
      id,
      title: test.title,
      file: relFile,
      module: isSetup ? 'Đăng nhập' : moduleName,
      ...(unit?.submodule ? { submodule: unit.submodule } : {}),
      ...(process.env.RUN_SUITE ? { suite: process.env.RUN_SUITE } : {}),
      ...(process.env.RUN_PLAN ? { plan: process.env.RUN_PLAN } : {}),
      ...(tcFile ? { tcFile } : {}),
      priority,
      tags,
      status,
      durationMs: result.duration,
      retries: result.retry,
      flaky,
      quarantined: this.quarantinedIds.has(id),
      bugId,
      error: errorMsg,
      screenshots,
    });
  }

  /** U.11: giải thích từng testcase fail bằng câu thường; đọc testcase để có câu cho từng bước */
  private async explainAll() {
    const byFile = new Map<string, Awaited<ReturnType<typeof readTestCases>>>();
    let registry: ReturnType<typeof buildRegistry> | undefined;
    for (const [key, p] of this.pending) {
      const rec = this.records.get(key);
      if (!rec) continue;
      let sentences: string[] | undefined;
      if (p.tcFile) {
        try {
          if (!byFile.has(p.tcFile)) byFile.set(p.tcFile, await readTestCases(path.resolve(p.tcFile)));
          const tc = byFile.get(p.tcFile)!.find((t) => t.id === rec.id);
          if (tc) {
            registry ??= buildRegistry();
            sentences = prepare(tc, registry).steps.map((st) => describeStep(st));
            rec.tc = { summary: tc.summary, precondition: tc.precondition, priority: tc.priority };
          }
        } catch { /* không đọc được thì dùng dòng gốc */ }
      }
      const st = p.status === 'flaky' ? 'passed' : (p.status as 'passed' | 'failed' | 'timedOut' | 'interrupted' | 'skipped');
      rec.failure = explainFailure({ message: p.message, stepTitles: p.stepTitles, failedIndex: p.failedIndex, sentences, expectedFail: p.expectedFail, status: st, isSetup: p.isSetup });
    }
  }

  async onEnd(_result: FullResult) {
    if (this.records.size === 0) return;
    await this.explainAll();
    const tests = [...this.records.values()];
    const setupFail = tests.find((t) => t.module === 'Đăng nhập' && t.status === 'failed');
    const report: RunResultsReport = {
      runId: this.runId,
      build: process.env.APP_BUILD ?? 'unknown',
      environment: (process.env.TEST_ENV ?? 'test').toLowerCase(),
      environmentStatus: setupFail ? 'ENVIRONMENT_ERROR' : 'OK',
      ...(setupFail ? { environmentError: setupFail.failure?.actual ?? 'Không đăng nhập được' } : {}),
      generatedAt: new Date().toISOString(),
      ...(process.env.RUN_SUITE ? { suite: process.env.RUN_SUITE } : {}),
      ...(process.env.RUN_PLAN ? { plan: process.env.RUN_PLAN } : {}),
      summary: {
        total: tests.length,
        passed: tests.filter((t) => t.status === 'passed').length,
        failed: tests.filter((t) => t.status === 'failed' || t.status === 'timedOut' || t.status === 'interrupted').length,
        skipped: tests.filter((t) => t.status === 'skipped').length,
        flaky: tests.filter((t) => t.flaky).length,
        durationMs: Date.now() - this.startMs,
      },
      tests,
    };

    const runDir = inProject('results', this.runId);
    fs.mkdirSync(runDir, { recursive: true });
    fs.writeFileSync(path.join(runDir, 'results.json'), JSON.stringify(report, null, 2), 'utf8');
    fs.writeFileSync(inProject('results', 'latest-results.json'), JSON.stringify(report, null, 2), 'utf8');
  }
}
