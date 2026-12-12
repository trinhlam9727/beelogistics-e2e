/**
 * G-39 – test bảo vệ: QA thêm dữ liệu (màn, testcase, suite) vào project thật thì unit test lõi và lint vẫn xanh.
 *
 * Chép phần dữ liệu của project thật (projects/fms: config, specs, qa, flows, scenarios, rules, project.json) sang thư mục tạm,
 * thêm 1 màn có đường dẫn, 1 testcase, 1 suite bằng đúng hàm Workbench dùng khi QA bấm nút, rồi chạy lại:
 *   - toàn bộ unit test lõi (workbench.test.ts) với QA_LIVE_PROJECT_DIR trỏ vào bản đã thêm;
 *   - lint-modules và lint-qa trên bản đã thêm.
 * Tất cả phải xanh. Test nào lỡ đọc dữ liệu thật mà kỳ vọng con số cố định sẽ đỏ ở đây.
 * Chạy riêng sau các test khác (test:unit dùng &&): chạy song song thì hai bộ Playwright mẫu của TC-WB-R02 giẫm thư mục kết quả của nhau.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';

const CORE = path.resolve(__dirname, '..');
const REPO = path.resolve(CORE, '..');
const LIVE = path.join(REPO, 'projects', 'fms');
const DATA = ['config', 'specs', 'qa', 'flows', 'scenarios', 'rules', 'project.json'];
const tsx = require.resolve('tsx/cli', { paths: [CORE, REPO] });

function run(args: string[], cwd: string, env: Record<string, string>) {
  // Bỏ NODE_TEST_CONTEXT của lượt test cha, nếu không node:test con bỏ qua không chạy file
  const childEnv: NodeJS.ProcessEnv = { ...process.env, ...env };
  delete childEnv.NODE_TEST_CONTEXT;
  if (!env.QA_PROJECT_DIR) delete childEnv.QA_PROJECT_DIR;
  const r = spawnSync(process.execPath, [tsx, ...args], { cwd, env: childEnv, encoding: 'utf8', timeout: 600_000 });
  return { code: r.status, out: `${r.stdout ?? ''}\n${r.stderr ?? ''}` };
}

test('TC-WB-G39 thêm 1 màn, 1 testcase, 1 suite vào bản sao dữ liệu thật: toàn bộ unit test lõi, lint-modules, lint-qa vẫn xanh', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-g39-'));
  const prev = process.env.QA_PROJECT_DIR;
  try {
    for (const e of DATA) if (fs.existsSync(path.join(LIVE, e))) fs.cpSync(path.join(LIVE, e), path.join(dir, e), { recursive: true, filter: (s) => !/\.env\.|labels\.harvested/.test(path.basename(s)) });
    // Phần mã (spec, page object, cấu hình Playwright) nối tới project thật để lint-qa thấy file spec của suite kỹ thuật
    for (const e of fs.readdirSync(LIVE)) if (!DATA.includes(e) && !['results', 'test-results', 'playwright-report', '.runner', '.auth', 'node_modules'].includes(e) && !fs.existsSync(path.join(dir, e))) {
      if (fs.statSync(path.join(LIVE, e)).isDirectory()) fs.symlinkSync(path.join(LIVE, e), path.join(dir, e), 'junction'); else fs.copyFileSync(path.join(LIVE, e), path.join(dir, e));
    }
    process.env.QA_PROJECT_DIR = dir;
    const { moduleUnits } = await import('./modules');
    const { addHarvestScreen, addFunction, saveModuleCase, sheetNameFor, ROLE_OPTIONS } = await import('./tc-module');
    const { upsertSuite, loadSuites } = await import('./store');
    const u = moduleUnits().find((x) => x.screens.length) ?? moduleUnits()[0];

    // 1 màn có đường dẫn (như QA bấm "+ Thêm màn")
    const scr = addHarvestScreen(u.key, 'Màn thử G39', '/thu-g39/danh-sach', 'search');
    assert.equal(scr.ok, true, scr.error ?? '');
    // 1 testcase (như QA lưu testcase mới trên Workbench)
    await addFunction(u.key, 'Thử G39');
    const tc = await saveModuleCase({
      unit: u.key, sheet: sheetNameFor('Thử G39'), auto: 'No',
      fields: { Summary: 'Testcase thử G39', Priority: 'P2', Role: ROLE_OPTIONS()[0] ?? '' },
      sentences: [{ kind: 'mo-man', component: 'màn hình', name: u.screens[0] ?? 'Màn thử G39', data: '' }],
    });
    assert.equal(tc.ok, true, (tc.errors ?? []).join('; '));
    // 1 suite riêng của module
    const before = loadSuites().length;
    const s = upsertSuite({ name: 'Suite thử G39', scope: { unit: u.key } }, true);
    assert.equal(s.ok, true, JSON.stringify(s.findings));
    assert.equal(loadSuites().length, before + 1);

    // Toàn bộ unit test lõi với "dữ liệu thật" là bản đã thêm
    // Cố định reporter TAP: trên GitHub Actions node --test mặc định ra dạng spec (✔), không có dòng "# pass N"
  const unit = run(['--test', '--test-reporter=tap', 'workbench/workbench.test.ts'], CORE, { QA_LIVE_PROJECT_DIR: dir });
    assert.match(unit.out, /# pass [1-9]\d+/, 'unit test lõi phải thật sự chạy');
    assert.equal(unit.code, 0, 'unit test lõi đỏ khi QA thêm dữ liệu:\n' + unit.out.split('\n').filter((l) => /^not ok|error|Expected|actual|expected/.test(l)).slice(0, 40).join('\n'));
    // Lint dữ liệu trên bản đã thêm
    for (const tool of ['lint-modules', 'lint-qa']) {
      const r = run([path.join(CORE, 'tools', `${tool}.ts`)], dir, { QA_PROJECT_DIR: dir });
      assert.equal(r.code, 0, `${tool} đỏ khi QA thêm dữ liệu:\n${r.out.slice(-2000)}`);
    }
  } finally {
    if (prev === undefined) delete process.env.QA_PROJECT_DIR; else process.env.QA_PROJECT_DIR = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
