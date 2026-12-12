import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { lintModules, loadModulesCfg, moduleUnits, unitOfScreen } from './modules';
import { noviceCanWrite, suiteImpact, tcOnlySuite } from './mode';
import { normalizeSuite, validateSuite } from './store';
import { locateTcIds } from './tc-store';
import { acquireRunLock, releaseRunLock, LOCK_FILE } from '../runner/run-lock';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const suite = (filter: object) => normalizeSuite({ id: 'SUITE-T-01', name: 't', filter });

test('TC-WB-M01 modules.json hiện tại hợp lệ: 12 module, 30 file, không lỗi', () => {
  const cfg = loadModulesCfg();
  assert.equal(cfg.modules.length, 12);
  assert.equal(moduleUnits(cfg).length, 30);
  assert.deepEqual(lintModules(cfg).filter((f) => f.level === 'error'), []);
});

test('TC-WB-M02 lint báo lỗi màn không có trong catalog, màn thuộc hai submodule, file dùng chung', () => {
  const cfg = clone(loadModulesCfg());
  cfg.modules[0].screens!.push('Màn không tồn tại', 'Tariff Search');
  cfg.modules[1].submodules![0].file = 'specs/modules/Partner.xlsx';
  const msgs = lintModules(cfg).filter((f) => f.level === 'error').map((f) => f.message).join('\n');
  assert.match(msgs, /Màn không tồn tại.*không có trong catalog/);
  assert.match(msgs, /Tariff Search.*một màn chỉ thuộc một submodule/);
  assert.match(msgs, /Dùng chung file specs\/modules\/Partner\.xlsx/);
});

test('TC-WB-M03 lint gợi ý màn catalog khớp menu nhưng chưa khai', () => {
  const cfg = clone(loadModulesCfg());
  const dash = cfg.modules.find((m) => m.id === 'DASH')!;
  dash.screens = [];
  const w = lintModules(cfg).filter((f) => f.level === 'warn');
  assert.ok(w.some((f) => f.where === 'Dashboard' && /"Dashboard"/.test(f.message)));
});

test('TC-WB-M04 mã module/submodule sai dạng, vai không có, module có submodule lại khai file', () => {
  const cfg = clone(loadModulesCfg());
  cfg.modules[0].id = 'partner';
  cfg.modules[1].role = 'ketoan';
  cfg.modules[1].file = 'specs/modules/Sales.xlsx';
  const msgs = lintModules(cfg).map((f) => f.message).join('\n');
  assert.match(msgs, /Mã module phải là CHỮ HOA/);
  assert.match(msgs, /Vai "ketoan" không có/);
  assert.match(msgs, /khai ở từng submodule/);
});

test('TC-WB-M05 tiền tố mã TC tự sinh và tra đơn vị theo màn', () => {
  const units = moduleUnits();
  assert.equal(units.find((u) => u.key === 'SALES.QUO')!.tcPrefix, 'TC-SALES-QUO');
  assert.equal(units.find((u) => u.key === 'PARTNER')!.tcPrefix, 'TC-PARTNER');
  assert.equal(unitOfScreen('Tariff Edit')!.label, 'Rate & Cost › Tariff');
});

test('TC-WB-S01 suite chỉ có mã TC Excel: tự tìm file, tính là chỉ đọc', () => {
  const s = suite({ tcIds: ['TC-DOC-P2-01'] });
  assert.equal(tcOnlySuite(s), true);
  assert.equal(suiteImpact(s).readOnly, true);
  assert.deepEqual(validateSuite(s, [], true), []);
});

test('TC-WB-S02 suite E2E, trạng thái, hoặc project state-change không phải chỉ đọc', () => {
  assert.equal(suiteImpact(suite({ files: ['tests/e2e.spec.ts'] })).readOnly, false);
  assert.equal(suiteImpact(suite({ tcIds: ['TC-DOC-P2-01'], project: 'state-change' })).readOnly, false);
  assert.equal(suiteImpact(suite({ tags: ['@smoke'] })).readOnly, false);
  assert.equal(suiteImpact(suite({ files: ['tests/smoke/menu-all.spec.ts'] })).readOnly, true);
});

test('TC-WB-S03 suite trộn mã TC với tag mà không chọn file Excel thì cảnh báo', () => {
  const f = validateSuite(suite({ tcIds: ['TC-DOC-P2-01'], tags: ['@smoke'] }), [], true);
  assert.ok(f.some((x) => x.level === 'warn' && /không tự tìm file Excel/.test(x.message)));
});

test('TC-WB-S04 tìm file Excel theo mã TC trong specs/modules', async () => {
  const r = await locateTcIds(['TC-DOC-P2-01', 'TC-TRF-001', 'TC-KHONG-CO-999']);
  assert.deepEqual(r.byFile.get('specs/modules/Document/Workspace.xlsx'), ['TC-DOC-P2-01']);
  assert.deepEqual(r.byFile.get('specs/modules/Rate-Cost/Tariff.xlsx'), ['TC-TRF-001']);
  assert.deepEqual(r.missing, ['TC-KHONG-CO-999']);
});

test('TC-WB-N01 người mới chỉ ghi được specs/modules và specs/workbench', () => {
  assert.equal(noviceCanWrite('specs/modules/Partner.xlsx'), true);
  assert.equal(noviceCanWrite('specs\\workbench\\TC-Quotation.xlsx'), true);
  assert.equal(noviceCanWrite('specs/Billing-Receipt-VAT-Assessment.xlsx'), false);
  assert.equal(noviceCanWrite('specs/modules/../Pilot-QA-3TC.xlsx'), false);
});

test('TC-WB-L01 khóa chạy: lượt sau bị chặn, khóa của tiến trình đã tắt được lấy lại', () => {
  releaseRunLock();
  assert.equal(acquireRunLock('A').ok, true);
  fs.writeFileSync(LOCK_FILE, JSON.stringify({ pid: 999_999, holder: 'chết', startedAt: new Date().toISOString() }));
  assert.equal(acquireRunLock('B').ok, true);
  fs.writeFileSync(LOCK_FILE, JSON.stringify({ pid: process.ppid, holder: 'cha', startedAt: new Date().toISOString() }));
  const r = acquireRunLock('C');
  assert.equal(r.ok, false);
  assert.equal(acquireRunLock('D', process.ppid).ok, true);
  fs.unlinkSync(LOCK_FILE);
});

// ---------- G-01: phân loại testcase có ghi dữ liệu ----------
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { writeReasons } from '../runner/core/impact';
import { fileWriteMap, suiteImpactDeep } from './impact';
import { getMode, hasLeadPin, modeLog, setMode } from './mode';
import { checkMachine, envFormState, installHook, saveEnvForm } from './health';
import { syncDown, syncStatus, syncUp } from './sync';

const step = (action: string, name: string, component?: string) => ({ action, name, component, data: '', raw: '', line: 1 });

test('TC-WB-I01 bước chỉ xem/tìm/mở form là chỉ đọc; Save, mục menu, nút lạ là có ghi', () => {
  assert.deepEqual(writeReasons([
    step('Mở màn', 'Partner Search'), step('Nhập', 'Partner Name'), step('Bấm', 'Search'), step('Bấm', 'Detail', 'tab'),
    step('Bấm', 'SAINEWSGN', 'liên kết'), step('Bấm', 'Create New'), step('Bấm', 'Edit'), step('Bấm', 'Show/Hide column'), step('Kiểm tra', 'Status'),
  ]), []);
  const r = writeReasons([step('Bấm', 'Save'), step('Bấm', 'Inactive', 'menu item'), step('Bấm', 'Đẩy sang hệ thống khác'), step('Bấm', 'Save')]);
  assert.deepEqual(r, ['Bấm nút "Save"', 'Bấm mục menu "Inactive"', 'Bấm nút "Đẩy sang hệ thống khác" (chưa phân loại, coi là có ghi)']);
});

test('TC-WB-I02 suite chỉ đọc tính theo testcase thực chọn, không theo tên file', async () => {
  const m = await fileWriteMap('specs/modules/Partner.xlsx');
  const ro = m.auto.filter((id) => !m.writes.get(id)?.length);
  assert.ok(ro.length >= 30, 'Partner phải còn nhiều TC chỉ đọc');
  assert.ok(m.writes.get('TC-PRS-CS-001')?.length, 'TC đổi trạng thái phải bị coi là có ghi');
  const ok = await suiteImpactDeep(suite({ tcIds: ro.slice(0, 3) }));
  assert.equal(ok.readOnly, true);
  const bad = await suiteImpactDeep(suite({ tcIds: [ro[0], 'TC-PRS-CS-001', 'TC-TRF-003'] }));
  assert.equal(bad.readOnly, false);
  assert.deepEqual(bad.writing.map((w) => w.id).sort(), ['TC-PRS-CS-001', 'TC-TRF-003']);
  assert.match(bad.reason, /2 testcase có bước lưu\/đổi dữ liệu/);
  // Suite cả file Partner (không chọn mã) cũng không còn được coi là chỉ đọc
  assert.equal((await suiteImpactDeep(suite({ files: ['tests/tc.spec.ts'] }))).readOnly, false);
});

// ---------- Thư mục tạm cho test mode / health / sync ----------
function inTmp<T>(fn: (dir: string) => Promise<T> | T): Promise<T> {
  const prev = process.cwd();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-'));
  process.chdir(dir);
  return Promise.resolve().then(() => fn(dir)).finally(() => { process.chdir(prev); fs.rmSync(dir, { recursive: true, force: true }); });
}
const g = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
function gitInit(dir: string) {
  g(dir, 'init', '-q', '-b', 'main'); g(dir, 'config', 'user.email', 'wb@test.local'); g(dir, 'config', 'user.name', 'wb');
}

test('TC-WB-P01 bật Nâng cao cần PIN Lead: lần đầu đặt PIN, sai PIN bị chặn và ghi log, về Người mới không cần PIN', () => inTmp(() => {
  assert.equal(getMode(), 'nguoi-moi');
  assert.equal(hasLeadPin(), false);
  assert.equal(setMode('nang-cao', '12', 'Lan').ok, false, 'PIN dưới 4 ký tự không được đặt');
  const first = setMode('nang-cao', '2468', 'Trinh');
  assert.deepEqual([first.ok, first.pinCreated, getMode(), hasLeadPin()], [true, true, 'nang-cao', true]);
  const settings = fs.readFileSync('.runner/workbench-settings.json', 'utf8');
  assert.ok(!settings.includes('2468'), 'không lưu PIN dạng chữ');
  assert.equal(setMode('nguoi-moi', undefined, 'Lan').ok, true);
  const wrong = setMode('nang-cao', '1111', 'Lan');
  assert.equal(wrong.ok, false); assert.match(wrong.error!, /PIN không đúng/); assert.equal(getMode(), 'nguoi-moi');
  assert.equal(setMode('nang-cao', '', 'Lan').ok, false);
  assert.equal(setMode('nang-cao', ' 2468 ', 'Trinh').ok, true);
  const log = modeLog() as { to: string; who?: string; ok?: boolean; pinCreated?: boolean }[];
  assert.equal(log.length, 5);
  assert.deepEqual(log.map((x) => [x.to, x.who, x.ok === false]), [['nang-cao', 'Trinh', false], ['nang-cao', 'Lan', true], ['nang-cao', 'Lan', true], ['nguoi-moi', 'Lan', false], ['nang-cao', 'Trinh', false]]);
  assert.ok(!fs.readFileSync('.runner/mode-log.jsonl', 'utf8').includes('2468'), 'log không chứa PIN');
}));

test('TC-WB-E01 form tài khoản: ghi đúng ô, giữ dòng khác, ô trống giữ giá trị cũ, không trả lại mật khẩu', () => inTmp(() => {
  fs.mkdirSync('config');
  fs.writeFileSync('config/.env.example', '# mẫu\nBASE_URL=\n# OPS_USER=\nOPS_PASS=\nOTHER=giu-nguyen\n');
  const r1 = saveEnvForm({ BASE_URL: 'https://test.example/', OPS_USER: 'operator01', OPS_PASS: `a b"c'#\\1`, KHONG_CO: 'x' }, 'test');
  assert.deepEqual(r1, { ok: true, changed: ['BASE_URL', 'OPS_USER', 'OPS_PASS'] });
  const dotenv = require('dotenv') as typeof import('dotenv');
  const v = dotenv.parse(fs.readFileSync('config/.env.test'));
  assert.deepEqual([v.BASE_URL, v.OPS_USER, v.OPS_PASS, v.OTHER, v.KHONG_CO], ['https://test.example/', 'operator01', `a b"c'#\\1`, 'giu-nguyen', undefined]);
  assert.deepEqual(saveEnvForm({ OPS_USER: '' }, 'test').ok, false, 'không điền ô nào thì báo');
  assert.equal(saveEnvForm({ OPS_PASS: 'moi' }, 'test').ok, true);
  const v2 = dotenv.parse(fs.readFileSync('config/.env.test'));
  assert.deepEqual([v2.OPS_USER, v2.OPS_PASS], ['operator01', 'moi'], 'ô để trống giữ giá trị cũ');
  assert.match(saveEnvForm({ BASE_URL: 'ftp://x' }, 'test').error!, /http/);
  assert.match(saveEnvForm({ OPS_PASS: 'a\nB=1' }, 'test').error!, /xuống dòng/);
  const st = JSON.stringify(envFormState('test'));
  assert.ok(!st.includes('moi') && !st.includes('operator01'), 'form không trả tên đăng nhập/mật khẩu');
  assert.ok(st.includes('https://test.example/'));
}));

test('TC-WB-H01 Kiểm tra máy: mục "Chặn đẩy thẳng main" vàng có nút, bấm thì xanh và hook chặn được push lên main', () => inTmp(async (dir) => {
  const remote = path.join(dir, 'remote.git'); g(dir, 'init', '-q', '--bare', '-b', 'main', remote);
  const work = path.join(dir, 'w'); fs.mkdirSync(work); gitInit(work);
  fs.mkdirSync(path.join(work, '.githooks'));
  fs.copyFileSync(path.join(__dirname, '..', '.githooks', 'pre-push'), path.join(work, '.githooks', 'pre-push'));
  fs.chmodSync(path.join(work, '.githooks', 'pre-push'), 0o755);
  fs.writeFileSync(path.join(work, 'a.txt'), '1'); g(work, 'add', '-A'); g(work, 'commit', '-qm', 'init'); g(work, 'remote', 'add', 'origin', remote);
  process.chdir(work);
  const before = (await checkMachine('test')).items.find((i) => i.id === 'hook')!;
  assert.equal(before.status, 'warn'); assert.equal(before.action?.id, 'install-hook');
  assert.deepEqual(await installHook(), { ok: true });
  const after = (await checkMachine('test')).items.find((i) => i.id === 'hook')!;
  assert.equal(after.status, 'ok'); assert.equal(after.action, undefined);
  assert.throws(() => g(work, 'push', '-q', 'origin', 'main'), /không đẩy thẳng lên main/);
  g(work, 'push', '-q', 'origin', 'main:wb/thu'); // nhánh riêng vẫn đẩy được
}));

test('TC-WB-Y01 Đồng bộ lên: chỉ đẩy file testcase/suite lên nhánh wb/, main trên GitHub không đổi, file code ở lại máy', () => inTmp(async (dir) => {
  const remote = path.join(dir, 'remote.git'); g(dir, 'init', '-q', '--bare', '-b', 'main', remote);
  const work = path.join(dir, 'w'); fs.mkdirSync(work); gitInit(work);
  fs.mkdirSync(path.join(work, 'qa')); fs.writeFileSync(path.join(work, 'qa', 'suites.json'), '[]');
  fs.writeFileSync(path.join(work, 'server.ts'), '//1');
  g(work, 'add', '-A'); g(work, 'commit', '-qm', 'init'); g(work, 'remote', 'add', 'origin', remote); g(work, 'push', '-q', 'origin', 'main');
  const mainSha = g(remote, 'rev-parse', 'main');
  process.chdir(work);

  fs.mkdirSync('specs/modules', { recursive: true });
  fs.writeFileSync('specs/modules/Thử nghiệm có dấu.xlsx', 'x');
  fs.writeFileSync('qa/suites.json', '[{"id":"SUITE-X-01"}]');
  fs.writeFileSync('server.ts', '//2');
  const st = await syncStatus(true);
  assert.deepEqual(st.dataChanges.sort(), ['qa/suites.json', 'specs/modules/Thử nghiệm có dấu.xlsx']);
  assert.deepEqual(st.otherChanges, ['server.ts']);

  const down = await syncDown();
  assert.equal(down.ok, false, 'còn thay đổi thì không cho lấy bản mới');

  const up = await syncUp('Thêm suite X', 'Lan Nguyễn');
  assert.equal(up.ok, true, up.error ?? "");
  assert.match(up.branch!, /^wb\/lan-nguyen-\d{8}-\d{4}$/);
  assert.equal(g(remote, 'rev-parse', 'main'), mainSha, 'main trên remote không đổi');
  const files = g(remote, 'diff', '--name-only', '-z', `main..${up.branch}`).split('\0').filter(Boolean).sort();
  assert.deepEqual(files, ['qa/suites.json', 'specs/modules/Thử nghiệm có dấu.xlsx']);
  assert.match(g(work, 'status', '--porcelain'), /server\.ts/, 'file code vẫn chưa commit trên máy');
}));
