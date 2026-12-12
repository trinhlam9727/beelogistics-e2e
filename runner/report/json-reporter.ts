import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface ResultRecord {
  id: string;
  title: string;
  file: string;
  module: string;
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
}

export interface RunResultsReport {
  runId: string;
  build: string;
  environment: string;
  environmentStatus?: 'OK' | 'ENVIRONMENT_ERROR';
  environmentError?: string;
  generatedAt: string;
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
    const p = path.resolve('config/quarantine.json');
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
export default class JsonResultsReporter implements Reporter {
  private runId = '';
  private startMs = Date.now();
  private records = new Map<string, ResultRecord>();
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

    const id = ID_RE.exec(test.title)?.[1] ?? test.title.split(/\s+/)[0] ?? test.id;
    const tags = test.tags ?? [];
    const priority = tags.find((t) => /^@P[0-3]$/i.test(t))?.slice(1).toUpperCase() ?? (tags.includes('@smoke') ? 'P1' : 'P2');
    const relFile = path.relative(process.cwd(), test.location.file).replace(/\\/g, '/');
    // Testcase Excel: module/submodule theo config/modules.json (annotation của tests/tc.spec.ts); test code: thư mục con của tests/
    const moduleName = test.annotations.find((a) => a.type === 'module')?.description ?? relFile.split('/')[1] ?? 'general';
    const tcFile = test.annotations.find((a) => a.type === 'tcFile')?.description;
    const outcome = test.outcome();
    const flaky = outcome === 'flaky' || (result.status === 'passed' && test.results.length > 1);
    const status: ResultRecord['status'] = flaky ? 'flaky' : result.status;

    const errorMsg = result.error?.message ? result.error.message.replace(ANSI, '').slice(0, 800) : null;
    const bugAnn = test.annotations.find((a) => /bug/i.test(a.type))?.description;
    const bugFromErr = errorMsg ? BUG_RE.exec(errorMsg)?.[1] : undefined;
    const bugFromTitle = BUG_RE.exec(test.title)?.[1];
    const bugId = bugFromErr ?? bugFromTitle ?? (bugAnn ? BUG_RE.exec(bugAnn)?.[1] ?? bugAnn : null);

    const screenshots = result.attachments
      .filter((a) => a.contentType.startsWith('image/') && a.path)
      .map((a) => path.relative(process.cwd(), a.path!).replace(/\\/g, '/'));

    this.records.set(test.id, {
      id,
      title: test.title,
      file: relFile,
      module: moduleName,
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

  async onEnd(_result: FullResult) {
    if (this.records.size === 0) return;
    const tests = [...this.records.values()];
    const report: RunResultsReport = {
      runId: this.runId,
      build: process.env.APP_BUILD ?? 'unknown',
      environment: (process.env.TEST_ENV ?? 'test').toLowerCase(),
      environmentStatus: 'OK',
      generatedAt: new Date().toISOString(),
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

    const runDir = path.resolve('results', this.runId);
    fs.mkdirSync(runDir, { recursive: true });
    fs.writeFileSync(path.join(runDir, 'results.json'), JSON.stringify(report, null, 2), 'utf8');
    fs.writeFileSync(path.resolve('results', 'latest-results.json'), JSON.stringify(report, null, 2), 'utf8');
  }
}
