import { defineConfig, devices, type PlaywrightTestConfig, type Project } from '@playwright/test';
import * as fs from 'node:fs';
import { env, authFile } from '../env';
import { inProject, inCore, projectRoot } from '../paths';
import { acquireRunLock, releaseRunLock } from '../runner/run-lock';
import { loadProject } from '../project';

/**
 * Hàm tạo cấu hình Playwright dùng chung cho mọi project (file 09, S.1.4).
 * Project chỉ gọi: `export default defineQaConfig({ projects: [...] })` và thêm phần riêng của mình nếu cần.
 * Lõi lo: khóa chạy, nạp môi trường, bộ ghi kết quả (Excel, bug nháp, JSON, tiến độ Workbench), cách ly test chập chờn,
 * dự án chạy chính "chromium" + "state-change" + "quarantine" dùng phiên của vai mặc định.
 */

// Chạy từ thư mục project bằng biến QA_PROJECT_DIR thì chuyển vào đó để các đường dẫn tương đối của Playwright đúng
if (process.env.QA_PROJECT_DIR) process.chdir(projectRoot());

const isMainTestRun = () =>
  !process.env.TEST_WORKER_INDEX && process.argv.includes('test') && !process.argv.includes('--list') && !process.argv.includes('--help');

/** Khóa chạy (U.5): chỉ tiến trình chính của `playwright test` giữ khóa; phải lấy ngay khi đọc cấu hình */
function takeRunLock() {
  if (!isMainTestRun()) return;
  const parent = Number(process.env.RUN_LOCK_PARENT) || undefined;
  const lock = acquireRunLock(process.env.RUN_ID ? `lượt chạy ${process.env.RUN_ID}` : 'lượt chạy từ dòng lệnh', parent);
  if (!lock.ok) {
    console.error(`✖ ${lock.error}`);
    process.exit(2);
  }
  process.on('exit', releaseRunLock);
}

/** Test cách ly theo config/quarantine.json của project */
export function quarantinedRegexes(): RegExp[] {
  try {
    const p = inProject('config/quarantine.json');
    if (!fs.existsSync(p)) return [];
    const cfg = JSON.parse(fs.readFileSync(p, 'utf8')) as { quarantined?: { id: string }[] };
    return (cfg.quarantined ?? [])
      .map((q) => q.id?.trim())
      .filter((id): id is string => Boolean(id))
      .map((id) => new RegExp(`^${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`));
  } catch {
    return [];
  }
}

const reporter = (name: string) => inCore('runner', 'report', name);

export interface QaConfigOptions {
  /** Project setup đăng nhập vai mặc định (mặc định: file khớp auth.setup.ts) */
  setupMatch?: RegExp;
  /** Project setup thêm (vai khác), không nằm trong dependencies */
  extraProjects?: Project[];
  /** Ghi đè phần còn lại của cấu hình */
  overrides?: PlaywrightTestConfig;
}

export function defineQaConfig(opts: QaConfigOptions = {}) {
  takeRunLock();
  console.log(`▶ ${loadProject().title}: môi trường ${env.name.toUpperCase()} (${env.baseUrl}), giao diện ${env.uiLang.toUpperCase()}`);
  const quarantined = quarantinedRegexes();
  const storageState = inProject(authFile());
  // Project không có mã riêng (chỉ cấu hình + Excel): dùng spec keyword và bước đăng nhập chung của lõi
  const ownTests = fs.existsSync(inProject('tests'));
  const ownSetup = fs.existsSync(inProject('tests', 'setup', 'auth.setup.ts'));
  const setupProject: Project = ownSetup || opts.setupMatch
    ? { name: 'setup', testMatch: opts.setupMatch ?? /auth\.setup\.ts/ }
    : { name: 'setup', testDir: inCore('playwright', 'setup'), testMatch: /auth\.setup\.ts/ };
  const base: PlaywrightTestConfig = {
    testDir: ownTests ? inProject('tests') : inCore('playwright', 'keyword', 'tests'),
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI || process.env.NIGHTLY ? 1 : 0,
    workers: process.env.CI ? 1 : 2,
    reporter: [
      ['html', { outputFolder: `playwright-report/${env.name}`, open: 'never' }],
      ['list'],
      [reporter('xlsx-reporter.ts')],
      [reporter('bug-draft-reporter.ts')],
      [reporter('json-reporter.ts')],
      ...(process.env.WB_PROGRESS === '1' ? ([[reporter('progress-reporter.ts')]] as const) : []),
    ],
    timeout: env.name === 'uat' ? 120_000 : 90_000,
    expect: { timeout: env.timeout.medium },
    use: {
      baseURL: env.baseUrl,
      locale: loadProject().locale ?? 'en-US',
      testIdAttribute: 'data-testid',
      actionTimeout: 30_000,
      trace: 'retain-on-failure',
      screenshot: 'only-on-failure',
    },
    projects: [
      setupProject,
      ...(opts.extraProjects ?? []),
      {
        name: 'chromium',
        use: { ...devices['Desktop Chrome'], storageState },
        dependencies: ['setup'],
        /* TC đổi dữ liệu dùng chung (@state-change) và test cách ly tách khỏi bộ chính */
        grepInvert: [/@state-change/, ...quarantined],
      },
      ...(quarantined.length ? [{ name: 'quarantine', use: { ...devices['Desktop Chrome'], storageState }, grep: quarantined }] : []),
      {
        name: 'state-change',
        testMatch: /tc\.spec\.ts/,
        grep: /@state-change/,
        use: { ...devices['Desktop Chrome'], storageState },
        dependencies: ['chromium'],
        fullyParallel: false,
      },
    ],
  };
  return defineConfig({ ...base, ...opts.overrides });
}
