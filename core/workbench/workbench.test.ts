import { LIVE_PROJECT, SNAPSHOT_PROJECT } from './fixtures/use-test-project';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { lintModules, loadModulesCfg, moduleUnits, unitOfScreen } from './modules';
import { noviceCanWrite, suiteImpact, tcOnlySuite } from './mode';
import { normalizeSuite, validateSuite } from './store';
import { locateTcIds } from './tc-store';
import { acquireRunLock, releaseRunLock, lockFile } from '../runner/run-lock';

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
  fs.writeFileSync(lockFile(), JSON.stringify({ pid: 999_999, holder: 'chết', startedAt: new Date().toISOString() }));
  assert.equal(acquireRunLock('B').ok, true);
  fs.writeFileSync(lockFile(), JSON.stringify({ pid: process.ppid, holder: 'cha', startedAt: new Date().toISOString() }));
  const r = acquireRunLock('C');
  assert.equal(r.ok, false);
  assert.equal(acquireRunLock('D', process.ppid).ok, true);
  fs.unlinkSync(lockFile());
});

// ---------- G-01: phân loại testcase có ghi dữ liệu ----------
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { writeReasons } from '../runner/core/impact';
import { fileWriteMap, suiteImpactDeep } from './impact';
import { getMode, hasLeadPin, modeLog, setLeadPin, setMode } from './mode';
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
  // G-10: liên kết có tên hành động ghi (Delete, Approve…) là có ghi; liên kết mã bản ghi, View vẫn chỉ đọc
  assert.deepEqual(writeReasons([step('Bấm', 'Delete', 'liên kết'), step('Bấm', 'Approve', 'link'), step('Bấm', 'P_2610_0001', 'link'), step('Bấm', 'View detail', 'liên kết')]),
    ['Bấm liên kết "Delete"', 'Bấm liên kết "Approve"']);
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
/** Repo gốc; PROJ = bản chụp dữ liệu FMS đóng băng (G-39), không phải projects/fms thật */
const REPO = path.resolve(__dirname, '..', '..');
const PROJ = SNAPSHOT_PROJECT;

function inTmp<T>(fn: (dir: string) => Promise<T> | T): Promise<T> {
  const prev = process.cwd();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-'));
  // Thư mục tạm đóng vai project FMS: cần project.json để biết vai/biến tài khoản (S.2)
  fs.copyFileSync(path.join(PROJ, 'project.json'), path.join(dir, 'project.json'));
  process.chdir(dir);
  return Promise.resolve().then(() => fn(dir)).finally(() => { process.chdir(prev); fs.rmSync(dir, { recursive: true, force: true }); });
}
const g = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
function gitInit(dir: string) {
  g(dir, 'init', '-q', '-b', 'main'); g(dir, 'config', 'user.email', 'wb@test.local'); g(dir, 'config', 'user.name', 'wb');
}

test('TC-WB-P01 PIN Lead: nút chuyển chế độ không tạo PIN; Lead đặt PIN riêng; sai PIN bị chặn và ghi log; đổi PIN cần PIN cũ', () => inTmp(() => {
  assert.equal(getMode(), 'nguoi-moi');
  assert.equal(hasLeadPin(), false);
  const noPin = setMode('nang-cao', '2468', 'Lan');
  assert.equal(noPin.ok, false, 'máy chưa có PIN thì bấm Nâng cao không tự đặt PIN (G-09)');
  assert.match(noPin.error!, /chưa đặt mã PIN/);
  assert.equal(hasLeadPin(), false);
  assert.equal(setLeadPin('12', undefined, 'Trinh').ok, false, 'PIN dưới 4 ký tự');
  assert.deepEqual(setLeadPin('2468', undefined, 'Trinh'), { ok: true, created: true });
  assert.equal(setLeadPin('1357', '0000', 'Lan').ok, false, 'đổi PIN cần PIN cũ đúng');
  assert.ok(!fs.readFileSync('.runner/workbench-settings.json', 'utf8').includes('2468'), 'không lưu PIN dạng chữ');
  assert.equal(setMode('nang-cao', '1111', 'Lan').ok, false);
  assert.equal(getMode(), 'nguoi-moi');
  assert.equal(setMode('nang-cao', ' 2468 ', 'Trinh').ok, true);
  assert.equal(setMode('nguoi-moi', undefined, 'Trinh').ok, true);
  assert.deepEqual(setLeadPin('1357', '2468', 'Trinh'), { ok: true, created: false });
  assert.equal(setMode('nang-cao', '2468', 'Trinh').ok, false, 'PIN cũ hết hiệu lực');
  const log = modeLog() as { to?: string; event?: string; who?: string; ok?: boolean; host?: string }[];
  assert.deepEqual(log.map((x) => [x.event ?? x.to, x.who, x.ok !== false]).reverse(), [
    ['nang-cao', 'Lan', false], ['dat-pin', 'Trinh', true], ['doi-pin', 'Lan', false], ['nang-cao', 'Lan', false],
    ['nang-cao', 'Trinh', true], ['nguoi-moi', 'Trinh', true], ['doi-pin', 'Trinh', true], ['nang-cao', 'Trinh', false],
  ]);
  assert.ok(log.every((x) => x.host === os.hostname()), 'log ghi tên máy');
  const raw = fs.readFileSync('.runner/mode-log.jsonl', 'utf8');
  assert.ok(!/2468|1357/.test(raw), 'log không chứa PIN');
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
  fs.copyFileSync(path.join(REPO, '.githooks', 'pre-push'), path.join(work, '.githooks', 'pre-push'));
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

// ---------- Đợt 3: U.6 testcase theo module, U.7 câu tiếng Việt, U.8 catalog theo module ----------
import { loadCatalog } from '../runner/core/catalog';
import { expandAndValidate, loadFlows } from '../runner/core/steps';
import { readTestCases } from '../runner/excel/reader';
import { fromLine, toLine, type Sentence } from './sentences';
import { addFunction, addHarvestScreen, affectedTcs, buildTemplate, checkSentences, linesToSentences, nextTcId, promotePlanned, saveModuleCase, sheetNameFor, startHarvest, harvestStatus, TEMPLATES, unitReadiness, getUnit, unitsOverview } from './tc-module';
import { deleteCase, listCases, readAll } from './tc-store';
import { workbenchHtml } from './ui';

const MODULE_FILES = ['specs/modules/Partner.xlsx', 'specs/modules/Rate-Cost/Tariff.xlsx', 'specs/modules/Rate-Cost/Rate-Cost.xlsx', 'specs/modules/Document/Workspace.xlsx', 'specs/modules/Document/Pending-Approval.xlsx', 'specs/modules/System-Admin/Sales-Config.xlsx'];
const norm = (lines: string[]) => expandAndValidate(lines, loadCatalog(), loadFlows()).steps.map((s) => [s.action, s.component, s.name, s.data].join(' ¦ '));

test('TC-WB-U01 mở lại testcase cũ hiện đúng thành câu: mọi dòng của specs/modules đổi sang câu rồi ghi lại vẫn y nghĩa', async () => {
  const cat = loadCatalog(); const flows = loadFlows();
  let lines = 0, manual = 0, autoTc = 0;
  for (const f of MODULE_FILES) {
    for (const c of await listCases(f)) {
      const raw = (c.fields['Test Steps'] ?? '').split('\n').filter((x) => x.trim());
      const ss = raw.map((l) => fromLine(l, cat, flows));
      const back = ss.map((s) => toLine(s));
      back.forEach((r, i) => assert.ok(r.line, `${c.id} bước ${i + 1}: ${r.error}`));
      lines += raw.length; manual += ss.filter((s) => s.kind === 'tay').length;
      if (c.auto === 'Yes') {
        autoTc++;
        assert.ok(!ss.some((s) => s.kind === 'tay'), `${c.id}: testcase tự động không được có bước làm tay`);
        assert.deepEqual(norm(back.map((r) => r.line!)), norm(raw), `${c.id}: ghi lại phải y nghĩa`);
        // Ghi lại lần hai không đổi gì nữa (ổn định)
        assert.deepEqual(back.map((r) => r.line), back.map((r) => toLine(fromLine(r.line!, cat, flows)).line));
      } else {
        ss.forEach((s, i) => { if (s.kind === 'tay') assert.equal(back[i].line, raw[i].replace(/^\s*\d+\.\s*/, '').trim()); });
      }
    }
  }
  assert.ok(lines > 700 && autoTc >= 60, `đã kiểm ${lines} dòng, ${autoTc} TC tự động`);
  assert.ok(manual > 0, 'bước viết tự do giữ nguyên dạng làm tay');
});

test('TC-WB-U02 câu thiếu chỗ trống, có ký tự |, sai dạng thì báo bằng câu thường', () => {
  const s = (kind: string, name = '', data = '', extra: Partial<Sentence> = {}): Sentence => ({ kind, name, data, ...extra });
  assert.match(toLine(s('nhap', 'Partner Code', '', { component: 'input text' })).error!, /Chưa điền "giá trị"/);
  assert.match(toLine(s('nhap', 'Partner Code', 'a|b', { component: 'input text' })).error!, /Không gõ ký tự \|/);
  assert.match(toLine(s('mo-url', '', 'partner')).error!, /bắt đầu bằng \//);
  assert.match(toLine(s('kt-trang', '', 'hai')).error!, /số nguyên/);
  assert.match(toLine(s('bam', 'Save', '', { component: '' })).error!, /Chưa chọn loại/);
  assert.match(toLine(s('xx')).error!, /Chưa chọn loại bước/);
  assert.equal(toLine(s('kt-cot', '', '', { parts: { items: ['Partner Code', 'Status'] } })).line, 'Kiểm tra | cột |  | Partner Code; Status');
  assert.equal(toLine(s('tick', 'Select row', '', { component: 'checkbox', parts: { tick: { scope: 'dong', cot: 'Partner Code', giaTri: 'P1' } } })).line, 'Tick | checkbox | Select row | dòng Partner Code = P1');
  assert.equal(toLine(s('kt-bang', 'Result', '', { parts: { table: { dk: 'chi-co', cot: 'Status', phep: 'là', giaTri: 'Active' } } })).line, 'Kiểm tra | bảng | Result | chỉ có dòng Status là Active');
  assert.equal(toLine(s('goi', 'Tìm Partner', '', { parts: { flow: { params: [['Partner Code', 'P1'], ['Status', ''], ['Tax Code', '01']], bare: false } } })).line, 'Gọi | luồng | Tìm Partner | Partner Code = P1; Tax Code = 01');
  assert.equal(toLine(s('xoa-o', 'Partner Name', 'bỏ qua', { component: 'input text' })).line, 'Nhập | input text | Partner Name | (để trống)');
});

test('TC-WB-U03 lỗi bước báo tại bước với tên màn; nhãn ở màn khác thì nhắc; bước làm tay không cho chạy tự động', () => {
  const open: Sentence = { kind: 'mo-man', component: 'màn hình', name: 'Partner Search', data: '' };
  const r1 = checkSentences([open, { kind: 'bam', component: 'nút', name: 'Export', data: '' }, { kind: 'kt-chu', name: '', data: 'OK' }], 'Yes', 'PARTNER');
  assert.equal(r1.ok, false);
  assert.ok(r1.issues.some((x) => x.step === 2 && /^Bước 2: màn Partner Search không có nút "Export"/.test(x.message)), JSON.stringify(r1.issues));
  const r2 = checkSentences([open, { kind: 'bam', component: 'nút', name: 'Save', data: '' }, { kind: 'kt-chu', name: '', data: 'OK' }], 'Yes', 'PARTNER');
  assert.ok(r2.issues.some((x) => x.level === 'warn' && /màn Partner Search không có nút "Save" \(nhãn này ở màn/.test(x.message)), JSON.stringify(r2.issues));
  assert.ok(r2.issues.some((x) => /chế độ Người mới sẽ không chạy/.test(x.message)), 'báo trước testcase có ghi dữ liệu');
  const r3 = checkSentences([open, { kind: 'tay', name: '', data: 'Quan sát màn', raw: 'Quan sát màn' }], 'Yes', 'PARTNER');
  assert.ok(r3.issues.some((x) => /1 bước làm tay/.test(x.message)) && r3.issues.some((x) => /ít nhất một bước "Kiểm tra/.test(x.message)));
  assert.equal(checkSentences([open, { kind: 'tay', name: '', data: 'Quan sát màn', raw: 'Quan sát màn' }], 'No').ok, true, 'testcase chạy tay được có bước làm tay');
  const r4 = checkSentences([{ ...open, name: 'Tariff Search' }, { kind: 'kt-chu', name: '', data: 'x' }], 'Yes', 'PARTNER');
  assert.ok(r4.issues.some((x) => /màn Tariff Search không thuộc Partner/.test(x.message)));
});

test('TC-WB-U04 năm mẫu testcase dựng được cho màn Partner, điền chỗ trống bằng chọn (không gõ |) là lưu hợp lệ', () => {
  assert.equal(TEMPLATES.length, 5);
  for (const t of TEMPLATES) {
    const screen = t.id === 'bat-buoc' ? 'Partner Create' : 'Partner Search';
    const b = buildTemplate(t.id, screen);
    assert.ok(b.sentences.length >= 3 && b.sentences[0].kind === 'mo-man' && b.summary.includes(screen));
    const filled = b.sentences.map((s) => {
      const c: Sentence = JSON.parse(JSON.stringify(s));
      if (c.kind === 'nhap' && !c.data) c.data = 'AUTO';
      if (c.parts?.items && !c.parts.items.length) c.parts.items = c.kind === 'kt-form' ? (c.name === 'nút bị khóa' ? ['Change Status'] : ['Partner Name']) : c.kind === 'kt-truong-ds' ? ['Partner Code'] : ['Search'];
      if (c.parts?.table && !c.parts.table.giaTri) c.parts.table.giaTri = 'AUTO';
      if (c.parts?.tick?.scope === 'dong' && !c.parts.tick.giaTri) c.parts.tick.giaTri = 'AUTO';
      return c;
    });
    const r = checkSentences(filled, 'Yes', 'PARTNER');
    assert.equal(r.ok, true, `${t.id}: ${JSON.stringify(r.issues)}`);
    assert.ok(!r.lines.some((l) => l.split('|').length > 4), 'không có | thừa');
  }
  const cols = buildTemplate('mo-kiem-tra', 'Partner Search').sentences[1].parts!.items!;
  assert.ok(cols.includes('Partner Code') && !cols.includes('#'), 'mẫu 1 lấy đủ cột của bảng kết quả');
  assert.throws(() => buildTemplate('mo-kiem-tra', 'Quotation Search'), /chưa có trong danh mục/);
});

/** Thư mục tạm có config + specs/modules giống repo (để ghi Excel mà không đụng file thật) */
function repoCopy(dir: string) {
  const src = PROJ;
  for (const f of ['config/labels.json', 'config/flows.json', 'config/modules.json', 'config/harvest.json', 'config/overrides.json', 'specs/modules/Partner.xlsx']) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    if (fs.existsSync(path.join(src, f))) fs.copyFileSync(path.join(src, f), path.join(dir, f));
  }
}

test('TC-WB-U05 lưu theo module: mã tự sinh, STT tự đánh lại, Lỗi đã biết cần BugID, runner đọc được, mở lại đúng câu', () => inTmp(async (dir) => {
  repoCopy(dir);
  assert.equal(sheetNameFor('Quotation: Search/Filter*'), 'TC-Quotation Search Filter');
  const f1 = await addFunction('SALES.QUO', 'Quotation Search');
  assert.deepEqual([f1.created, f1.file, f1.sheet], [true, 'specs/modules/Sales/Quotation.xlsx', 'TC-Quotation Search']);
  await assert.rejects(addFunction('SALES.QUO', 'quotation search'), /đã có/);
  assert.equal(await nextTcId('SALES.QUO'), 'TC-SALES-QUO-001');
  assert.equal(await nextTcId('PARTNER'), 'TC-PARTNER-001', 'mã cũ TC-PRS-* không tính vào dãy mới');

  const sentences: Sentence[] = [
    { kind: 'mo-man', component: 'màn hình', name: 'Partner Search', data: '' },
    { kind: 'nhap', component: 'input text', name: 'Partner Code', data: 'AUTO' },
    { kind: 'bam', component: 'nút', name: 'Search', data: '', parts: { vung: '' } },
    { kind: 'kt-bang', component: 'bảng', name: 'Result', data: '', parts: { table: { dk: 'chi-co', cot: 'Partner Code', phep: 'chứa', giaTri: 'AUTO' } } },
  ];
  await addFunction('PARTNER', 'Thử');
  const base = { unit: 'PARTNER', sheet: 'TC-Thử', fields: { Summary: 'Tìm theo mã', Priority: 'P2', Role: 'Operation', TestcaseID: 'GO-TAY-001' }, sentences, auto: 'Yes' as const };
  const bad = await saveModuleCase({ ...base, bugKnown: true });
  assert.equal(bad.ok, false); assert.ok(bad.errors!.some((e) => /cần điền BugID/.test(e)));
  const a = await saveModuleCase(base); const b = await saveModuleCase(base); const c = await saveModuleCase({ ...base, auto: 'No' });
  assert.deepEqual([a.id, b.id, c.id], ['TC-PARTNER-001', 'TC-PARTNER-002', 'TC-PARTNER-003'], 'mã người dùng gõ bị bỏ qua, hệ thống tự sinh');
  await deleteCase('specs/modules/Partner.xlsx', 'TC-Thử', 'TC-PARTNER-002');
  const cases = (await listCases('specs/modules/Partner.xlsx')).filter((x) => x.sheet === 'TC-Thử');
  assert.deepEqual(cases.map((x) => [x.fields.STT, x.id]), [['1', 'TC-PARTNER-001'], ['2', 'TC-PARTNER-003']], 'STT đánh lại sau khi xóa');
  assert.equal(await nextTcId('PARTNER'), 'TC-PARTNER-004', 'không dùng lại mã đã xóa giữa dãy');
  const edit = await saveModuleCase({ ...base, originalId: 'TC-PARTNER-001', fields: { ...base.fields, Summary: 'Đã sửa' } });
  assert.equal(edit.id, 'TC-PARTNER-001');

  const runner = (await readTestCases(path.join(dir, 'specs/modules/Partner.xlsx'))).find((x) => x.id === 'TC-PARTNER-001')!;
  assert.equal(runner.auto, 'Yes');
  const reopened = linesToSentences((await listCases('specs/modules/Partner.xlsx')).find((x) => x.id === 'TC-PARTNER-001')!.fields['Test Steps']!.split('\n'));
  assert.deepEqual(reopened.sentences.map((s) => s.kind), ['mo-man', 'nhap', 'bam', 'kt-bang']);
  assert.deepEqual(reopened.sentences[3].parts?.table, { dk: 'chi-co', cot: 'Partner Code', phep: 'chứa', giaTri: 'AUTO' });
  assert.deepEqual(reopened.screens, [null, 'Partner Search', 'Partner Search', 'Partner Search']);
  const sheetHead = (await unitsOverview()).units.find((u) => u.key === 'PARTNER')!.sheets.find((s) => s.name === 'TC-Thử')!;
  assert.deepEqual([sheetHead.cases, sheetHead.auto, sheetHead.editable], [2, 1, true]);
}));

test('TC-WB-U06 trạng thái nhãn theo module: Sẵn sàng / Thiếu nhãn (nêu tên màn) / Chưa thu thập', () => {
  const r = (k: string) => unitReadiness(getUnit(k));
  assert.equal(r('PARTNER').status, 'san-sang');
  assert.equal(r('SALES.QUO').status, 'chua-thu-thap');
  const rc = r('RATE.RC');
  assert.equal(rc.status, 'thieu-nhan'); assert.deepEqual(rc.missing, ['Rate Search']); assert.match(rc.label, /Rate Search/);
});

test('TC-WB-U07 cập nhật nhãn: thêm màn, chạy thu thập (giả lập), màn dự kiến vào module, liệt kê testcase bị ảnh hưởng', () => inTmp(async (dir) => {
  repoCopy(dir);
  assert.equal(addHarvestScreen('SALES.QUO', 'Quotation Search', 'quotation', 'search').ok, false, 'đường dẫn phải bắt đầu bằng /');
  assert.equal(addHarvestScreen('SALES.QUO', 'Quotation Search', '/sales/quotation', 'search').ok, true);
  assert.equal(unitReadiness(getUnit('SALES.QUO')).screens.find((s) => s.name === 'Quotation Search')!.canHarvest, true);
  // Giả lập công cụ thu thập: thêm màn vào catalog và ghi results/labels-diff.json với nhãn "Search" của Partner Search không còn thấy
  const fake = (args: string[]) => {
    assert.ok(args.includes('--merge') && args.includes('Quotation Search') && args[args.indexOf('--role') + 1] === 'ops');
    const code = `const fs=require('fs');const l=JSON.parse(fs.readFileSync('config/labels.json','utf8'));l.screens['Quotation Search']={url:'/sales/quotation',elements:[{name:'Quotation No',component:'input text'}]};fs.writeFileSync('config/labels.json',JSON.stringify(l));fs.mkdirSync('results',{recursive:true});fs.writeFileSync('results/labels-diff.json',JSON.stringify({at:new Date().toISOString(),screens:{'Partner Search':{fresh:[],missing:[{name:'Search',component:'nút'}],matched:1}}}));console.log('Đang lấy nhãn: Quotation Search ... 1 phần tử');`;
    return require('node:child_process').spawn(process.execPath, ['-e', code], { cwd: dir });
  };
  const st = startHarvest('SALES.QUO', fake); // thư mục tạm không có .auth/test-sales.json → dùng phiên ops
  assert.equal(st.ok, true);
  assert.equal(startHarvest('SALES.QUO', fake).ok, false, 'một lượt cập nhật nhãn mỗi lúc');
  for (let i = 0; i < 100 && harvestStatus()!.status === 'running'; i++) await new Promise((r) => setTimeout(r, 50));
  const j = harvestStatus()!;
  assert.equal(j.status, 'done', j.log.join('\n'));
  assert.deepEqual(j.moved, ['Quotation Search']);
  assert.ok(getUnit('SALES.QUO').screens.includes('Quotation Search'));
  assert.deepEqual(promotePlanned(), []);
  const aff = await affectedTcs('PARTNER');
  assert.ok(aff.checked >= 50 && aff.harvest);
  assert.ok(aff.affected.length > 0 && aff.affected.every((a) => a.problems.some((p) => /nút "Search" trên màn Partner Search/.test(p))));
}));

test('TC-WB-UI01 giao diện không trùng id phần tử', () => {
  const ids = [...workbenchHtml().matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  assert.deepEqual(dup, []);
});

test('TC-WB-I03 bấm Save trên form trống rồi kiểm lỗi bắt buộc là chỉ đọc (G-11); đã điền gì đó thì vẫn là có ghi', () => {
  const chk = { action: 'Kiểm tra', component: 'hiển thị', name: 'lỗi bắt buộc', data: 'Partner Name', raw: '', line: 1 };
  assert.deepEqual(writeReasons([step('Mở', 'Partner Create', 'màn hình'), step('Bấm', 'Save', 'nút'), chk]), []);
  assert.deepEqual(writeReasons([step('Mở', 'Partner Create', 'màn hình'), step('Nhập', 'Partner Name', 'input text'), step('Bấm', 'Save', 'nút'), chk]), ['Bấm nút "Save"']);
  assert.deepEqual(writeReasons([step('Mở', 'Partner Create', 'màn hình'), step('Bấm', 'Save', 'nút')]), ['Bấm nút "Save"'], 'không kiểm lỗi bắt buộc thì vẫn coi là ghi');
  // G-15: form sửa đã có dữ liệu thật thì Save là ghi
  assert.deepEqual(writeReasons([step('Mở', 'Partner Edit', 'màn hình'), step('Bấm', 'Save', 'nút'), chk]), ['Bấm nút "Save"'], '(a) màn Edit');
  assert.ok(writeReasons([step('Mở', 'Partner Search', 'màn hình'), step('Bấm', 'Edit Partner', 'nút'), step('Bấm', 'Save', 'nút'), chk]).includes('Bấm nút "Save"'), '(b) Search → Edit Partner → Save là ghi');
  assert.deepEqual(writeReasons([step('Mở', 'Partner Search', 'màn hình'), step('Bấm', 'Create a new Partner', 'nút'), step('Bấm', 'Save', 'nút'), chk]), [], 'Search → nút tạo mới → Save trống là chỉ đọc');
  assert.ok(writeReasons([step('Mở', 'Quotation Detail', 'màn hình'), step('Bấm', 'Add line', 'nút'), step('Bấm', 'Save', 'nút'), chk]).includes('Bấm nút "Save"'), 'G-16: Add line trên màn chi tiết rồi Save là ghi');
  assert.ok(writeReasons([step('Mở', 'Partner Search', 'màn hình'), step('Bấm', 'Create a new Partner', 'nút'), step('Bấm', 'Next', 'nút'), step('Bấm', 'Save', 'nút'), chk]).includes('Bấm nút "Save"'), 'có bước Bấm khác giữa chừng thì không miễn');
  const b = buildTemplate('bat-buoc', 'Partner Create');
  b.sentences[2].parts!.items = ['Partner Name'];
  const r = checkSentences(b.sentences, 'Yes', 'PARTNER');
  assert.ok(r.ok && !r.issues.some((x) => /Người mới sẽ không chạy/.test(x.message)), 'mẫu bỏ trống ô bắt buộc chạy được ở chế độ Người mới');
});

test('TC-WB-U08 lưu vào sheet có cột thừa trống "Cột 1" thì bỏ cột thừa, còn đúng 17 cột; vai mặc định của module (G-13, G-14)', () => inTmp(async (dir) => {
  repoCopy(dir);
  const abs = path.join(dir, 'specs/modules/Partner.xlsx');
  const sentences: Sentence[] = [{ kind: 'mo-man', component: 'màn hình', name: 'Partner Search', data: '' }, { kind: 'kt-nut', component: 'nút', name: '', data: '', parts: { items: ['Search'] } }];
  const before = (await readAll(abs)).find((s) => s.sheet === 'TC-Search')!;
  const hadExtra = before.data[0].length > 17;
  const r = await saveModuleCase({ unit: 'PARTNER', sheet: 'TC-Search', fields: { Summary: 'x' }, sentences, auto: 'Yes' });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const ws = (await readAll(abs)).find((s) => s.sheet === 'TC-Search')!;
  assert.equal(ws.data[0].length, 17, `trước có cột thừa: ${hadExtra}`);
  assert.equal((await readTestCases(abs)).filter((t) => t.id.startsWith('TC-PRS-')).length > 0, true, 'testcase cũ vẫn đọc được');
  const ov = await unitsOverview();
  assert.equal(ov.units.find((u) => u.key === 'PARTNER')!.roleLabel, 'Operation');
  assert.equal(ov.units.find((u) => u.key === 'SALES.QUO')!.roleLabel, 'Sales');
}));

// ---------- Đợt 4: U.9 suite theo module, U.10 plan theo module, U.11 kết quả dễ đọc ----------
import { allSuites, defaultSuites, DEFAULT_PREFIX, nextSuiteId } from './store';
import { countSuite, matchesScope, planCount, scopeCaseList, selectScope, splitRoles, type ScopeCase } from './suite-module';
import { effectiveStatus, groupByModule, mergeRun, planRuns, planSummary, readReport, setPlanRun, summarize } from './results';
import { progressOf, type RunPart } from './run';
import { previewSuite } from './api';
import { explainFailure, CAUSE_LABEL } from '../runner/report/explain';
import type { ResultRecord } from '../runner/report/json-reporter';

test('TC-WB-U09 mỗi module và submodule có suite mặc định "Tất cả testcase tự động", không lưu trong qa/suites.json', () => {
  const d = defaultSuites();
  // 12 module + 30 đơn vị, trùng nhau ở 7 module không có submodule: 5 module có submodule × (1 + số submodule) + 7
  const units = moduleUnits();
  const withSub = new Set(units.filter((u) => u.subId).map((u) => u.moduleId)).size;
  assert.equal(d.length, units.length + withSub);
  assert.ok(d.every((s) => s.builtin && s.id.startsWith(DEFAULT_PREFIX) && s.scope));
  assert.ok(d.some((s) => s.id === 'ALL-SALES' && s.scope!.unit === 'SALES'));
  assert.ok(d.some((s) => s.id === 'ALL-SALES-QUO' && s.name === 'Tất cả testcase tự động – Sales › Quotation'));
  assert.equal(allSuites().filter((s) => s.builtin).length, d.length);
});

test('TC-WB-U10 suite theo module: không cần ô kỹ thuật, mã tự sinh, lọc Priority/Case/Role, kiểm lỗi', () => {
  const s = normalizeSuite({ name: 'Partner P1', scope: { unit: 'partner', priority: ['p1'], role: 'Operation' } });
  assert.match(s.id, /^SUITE-PARTNER-\d{2}$/);
  assert.deepEqual(s.scope, { unit: 'PARTNER', priority: ['P1'], role: ['Operation'] });
  assert.deepEqual(validateSuite(s, [], true), [], 'không nhập ô kỹ thuật nào vẫn hợp lệ');
  assert.equal(nextSuiteId('SALES.QUO', [{ id: 'SUITE-SALES-QUO-01', name: 'x', filter: {} }]), 'SUITE-SALES-QUO-02');
  const msgs = (x: object) => validateSuite(normalizeSuite(x), [], true).map((f) => f.message).join('\n');
  assert.match(msgs({ id: 'ALL-X-1', name: 'x', scope: { unit: 'PARTNER' } }), /dành cho suite mặc định/);
  assert.match(msgs({ name: 'x', scope: { unit: 'KHONGCO' } }), /Không có module\/submodule "KHONGCO"/);
  assert.match(msgs({ name: 'x', scope: { unit: 'PARTNER' }, filter: { tags: ['@smoke'] } }), /không dùng thêm ô kỹ thuật/);
  const c: ScopeCase = { id: 'TC-1', summary: '', priority: 'P1', case: 'Positive', role: 'Operation, Manager', auto: 'Yes', sheet: 'TC-A', file: 'f', unit: 'PARTNER', unitLabel: 'Partner' };
  assert.deepEqual(splitRoles(c.role), ['Operation', 'Manager']);
  assert.equal(matchesScope(c, { role: ['manager'] }), true, 'ô Role nhiều vai: khớp một vai là đủ');
  assert.equal(matchesScope(c, { priority: ['P2', 'P1'], case: ['Positive'] }), true);
  assert.equal(matchesScope(c, { priority: ['P1'], case: ['Negative'] }), false, 'giữa các bộ lọc là VÀ');
});

test('TC-WB-U11 số testcase trên form = số bộ chạy (playwright --list) sẽ chạy; module nhiều submodule tách theo file', async () => {
  const keep = { ...process.env };
  Object.assign(process.env, { BASE_URL: 'http://127.0.0.1:9', OPS_USER: 'x', OPS_PASS: 'x', TEST_ENV: 'test' });
  try {
    const novice = getMode() === 'nguoi-moi';
    for (const id of ['ALL-PARTNER', 'ALL-RATE']) {
      const s = allSuites().find((x) => x.id === id)!;
      const c = await countSuite(s, novice);
      const p = await previewSuite(s) as { tests: unknown[]; planned?: number; error?: string };
      assert.ok(c.total! > 0, id + ' có testcase');
      assert.equal(p.tests.length, c.total, `${id}: form ${c.total}, bộ chạy ${p.tests.length} ${p.error ?? ''}`);
      assert.equal(p.planned, c.total);
    }
    const rate = await selectScope(allSuites().find((x) => x.id === 'ALL-RATE')!, novice);
    assert.ok(rate.parts.length >= 2, 'Rate & Cost có 2 file (Tariff, Rate & Cost) nên tách 2 lượt');
    // Tick tay: chỉ chạy mã đã tick; mã tick không còn trong file thì báo
    const part = await countSuite(normalizeSuite({ name: 't', scope: { unit: 'PARTNER', tcIds: ['TC-PRS-BV-010', 'TC-KHONG-CO-999'] } }), novice);
    assert.equal(part.total, 1);
    assert.deepEqual(part.missing, ['TC-KHONG-CO-999']);
    // Danh sách để tick: mỗi testcase có trạng thái Sẽ chạy hoặc lý do
    const list = await scopeCaseList(normalizeSuite({ name: 't', scope: { unit: 'PARTNER', priority: ['P1'] } }), novice);
    assert.ok(list.every((x) => x.run || x.reason));
    assert.ok(list.filter((x) => !x.match).every((x) => x.priority !== 'P1'));
  } finally { process.env = keep; }
});

test('TC-WB-P02 plan theo module: tổng testcase theo module, bộ kỹ thuật tách riêng', async () => {
  const r = await planCount(['ALL-PARTNER', 'ALL-RATE', 'SUITE-SMOKE-E2E'], true);
  assert.deepEqual(r.technical, ['SUITE-SMOKE-E2E']);
  assert.equal(r.total, r.byModule.reduce((a, x) => a + x.count, 0));
  assert.ok(r.byModule.some((x) => x.label === 'Partner') && r.byModule.some((x) => x.label === 'Rate & Cost › Tariff'));
});

const rec = (id: string, module: string, submodule: string, status: ResultRecord['status'], suite: string): ResultRecord =>
  ({ id, title: id + ' t', file: 'tests/tc.spec.ts', module, submodule, suite, priority: 'P2', tags: [], status, durationMs: 1000, retries: 0, flaky: false, quarantined: false, bugId: null, error: null, screenshots: [] });

test('TC-WB-P03 plan 3 module chạy xong: một bảng tổng khớp 3 file kết quả; trạng thái tự chuyển, Lead sửa tay vẫn thắng', () => inTmp((dir) => {
  fs.mkdirSync(path.join(dir, 'qa'));
  fs.writeFileSync(path.join(dir, 'qa', 'plans.json'), JSON.stringify({ plans: [{ id: 'PLAN-3M', name: '3 module', environment: 'test', suites: ['ALL-PARTNER', 'ALL-RATE-TRF', 'ALL-DOC-WS'], status: 'Ready', updatedAt: '2026-12-01T00:00:00Z' }] }));
  const id = 'wb-plan-3m';
  const parts = [
    { runId: `${id}/p1`, tests: [rec('TC-A1', 'Partner', '', 'passed', 'ALL-PARTNER'), rec('TC-A2', 'Partner', '', 'failed', 'ALL-PARTNER'), rec('TC-A3', 'Partner', '', 'skipped', 'ALL-PARTNER')] },
    { runId: `${id}/p2`, tests: [rec('TC-B1', 'Rate & Cost', 'Tariff', 'passed', 'ALL-RATE-TRF'), rec('TC-B2', 'Rate & Cost', 'Tariff', 'passed', 'ALL-RATE-TRF')] },
    { runId: `${id}/p3`, tests: [rec('TC-C1', 'Document', 'Workspace', 'failed', 'ALL-DOC-WS'), rec('login', 'Đăng nhập', '', 'passed', 'ALL-DOC-WS')] },
  ];
  for (const p of parts) {
    fs.mkdirSync(path.join(dir, 'results', p.runId), { recursive: true });
    fs.writeFileSync(path.join(dir, 'results', p.runId, 'results.json'), JSON.stringify({ runId: p.runId, build: 'b', environment: 'test', environmentStatus: 'OK', generatedAt: '', summary: summarize(p.tests, 1), tests: p.tests }));
  }
  const start = new Date(Date.now() - 5000).toISOString();
  setPlanRun('PLAN-3M', { status: 'Running', runId: id, at: start });
  const plan = { id: 'PLAN-3M', name: '', environment: 'test', suites: [], status: 'Ready' as const, updatedAt: '2026-12-01T00:00:00Z' };
  assert.deepEqual(effectiveStatus(plan), { status: 'Running', auto: true }, 'đang chạy thì Running');
  const m = mergeRun({ runId: id, kind: 'plan', target: 'PLAN-3M', environment: 'test', startedAt: start, plan: 'PLAN-3M' },
    parts.map((p, i) => ({ label: 'p' + i, suiteId: 'S', runId: p.runId, status: 'failed', exitCode: 1, planned: p.tests.filter((t) => t.module !== 'Đăng nhập').length })));
  assert.equal(m.summary.total, 6, 'đăng nhập không tính là testcase');
  assert.deepEqual([m.summary.passed, m.summary.failed, m.summary.skipped], [3, 2, 1]);
  setPlanRun('PLAN-3M', { status: 'Done', runId: id, at: start, endedAt: new Date().toISOString() });
  const sum = planSummary('PLAN-3M');
  assert.equal(sum.status.status, 'Done');
  const g = (sum as { groups: { module: string; submodule: string; total: number; passed: number; failed: number; skipped: number }[] }).groups;
  // Mỗi dòng của bảng tổng = đúng file kết quả của module đó
  for (const p of parts) {
    const own = p.tests.filter((t) => t.module !== 'Đăng nhập');
    const row = g.find((x) => x.module === own[0].module)!;
    assert.deepEqual([row.total, row.passed, row.failed, row.skipped], [own.length, own.filter((t) => t.status === 'passed').length, own.filter((t) => t.status === 'failed').length, own.filter((t) => t.status === 'skipped').length]);
  }
  assert.equal(g.length, 3);
  assert.ok(fs.existsSync(path.join(dir, 'results', id, 'results.json')), 'một lần chạy gộp ở results/<id>/');
  // Lead sửa tay sau lần chạy: trạng thái Lead chọn thắng
  assert.deepEqual(effectiveStatus({ ...plan, status: 'Cancelled', updatedAt: new Date(Date.now() + 1000).toISOString() }), { status: 'Cancelled', auto: false });
  // Lượt dừng giữa chừng không đổi trạng thái Lead đặt
  setPlanRun('PLAN-3M', { status: 'Stopped', runId: id, at: new Date().toISOString() });
  assert.deepEqual(effectiveStatus(plan), { status: 'Ready', auto: false });
  assert.deepEqual(groupByModule([rec('X', 'Đăng nhập', '', 'failed', '')]), []);
}));

test('TC-WB-R01 lỗi bằng câu thường: bước, màn, mong đợi, thực tế, gợi ý nguyên nhân cho các kiểu fail mẫu', () => {
  const steps = ['Mở | màn hình | Partner Search', 'Nhập | input text | Partner Name | ABC', 'Bấm | button | Tìm kiếm', 'Kiểm tra | bảng | trống'];
  const ex = (message: string, failedIndex: number, extra: object = {}) => explainFailure({ message, stepTitles: steps, failedIndex, status: 'failed', ...extra });
  // 1. Nhãn đã đổi (có gợi ý tên gần giống) → lỗi kịch bản
  let f = ex("RunnerError: [Nghi bug] Không thấy button 'Tìm kiếm' trên màn hình. Có phải: Search?", 2);
  assert.equal(f.cause, 'kich-ban'); assert.equal(f.stepNo, 3); assert.equal(f.screen, 'Partner Search');
  assert.equal(f.actual, 'Không thấy button "Tìm kiếm" trên màn Partner Search'); assert.match(f.hint, /Search/);
  // 2. Phần tử mất, không có gợi ý → nghi lỗi ứng dụng
  f = ex("RunnerError: [Nghi bug] Không thấy button 'Tìm kiếm' trên màn hình", 2);
  assert.equal(f.cause, 'ung-dung'); assert.equal(f.expected, 'Có button "Tìm kiếm" trên màn Partner Search');
  // 3. Giá trị khác (kiểm tra có thử lại) → nghi lỗi ứng dụng, thực tế là mô tả sai lệch
  f = ex('Error: Bảng không trống\n\nexpect(received).toBe(expected)\n\nExpected: ""\nReceived: "Có 3 dòng dữ liệu"\n\nCall log:\n  - x', 3, { sentences: ['Mở màn Partner Search', 'Nhập ABC vào Partner Name', 'Bấm nút Tìm kiếm', 'Bảng không có dòng dữ liệu'] });
  assert.equal(f.cause, 'ung-dung'); assert.equal(f.stepText, 'Bảng không có dòng dữ liệu'); assert.equal(f.actual, 'Có 3 dòng dữ liệu'); assert.equal(f.expected, 'Bảng không có dòng dữ liệu');
  assert.deepEqual(f.repro.length, 4, 'bước tái hiện tới bước lỗi');
  // 4. Bước viết sai → lỗi kịch bản
  f = ex('RunnerError: [Cần sửa TC] chưa có keyword cho Kiểm tra | bảng', 3);
  assert.equal(f.cause, 'kich-ban'); assert.equal(f.causeLabel, CAUSE_LABEL['kich-ban']);
  assert.equal(f.actual, 'Bộ chạy chưa hỗ trợ loại bước "Kiểm tra bảng"', 'G-19: câu thường, không lộ chữ keyword');
  // 5. Môi trường: không kết nối, 503, tài khoản chưa cấu hình, đăng nhập hỏng
  assert.equal(ex('page.goto: net::ERR_CONNECTION_REFUSED at http://x', 0).cause, 'moi-truong');
  assert.equal(ex('Error: 503 Service Unavailable', 1).actual, 'Máy chủ môi trường test đang lỗi');
  assert.match(ex('Error: 503 Service Unavailable', 1).hint, /báo dev/i, 'G-18: TEST lỗi → báo dev');
  // G-18: việc nên làm khớp nguyên nhân, người mới không phải gõ lệnh
  const nb = explainFailure({ message: "browserType.launch: Executable doesn't exist at /x/chrome", stepTitles: [], failedIndex: -1, status: 'failed', isSetup: true });
  assert.match(nb.hint, /cai-dat\.bat/); assert.doesNotMatch(nb.hint + nb.actual, /npx|playwright install/);
  const pw = explainFailure({ message: 'Error: Invalid username or password', stepTitles: [], failedIndex: -1, status: 'failed', isSetup: true });
  assert.match(pw.actual, /Sai tên đăng nhập hoặc mật khẩu/); assert.match(pw.hint, /Kiểm tra máy/);
  assert.match(ex('Your account has not been configured', 1).actual, /tài khoản chưa được cấu hình/);
  f = explainFailure({ message: 'Timeout waiting for Username', stepTitles: [], failedIndex: -1, status: 'failed', isSetup: true });
  assert.equal(f.cause, 'moi-truong'); assert.equal(f.stepNo, null);
  // 6. Quá giờ: ở bước Mở là môi trường, bước khác là nghi ứng dụng
  assert.equal(ex('Test timeout of 90000ms exceeded.', 0).cause, 'moi-truong');
  f = ex('Test timeout of 90000ms exceeded.', 2);
  assert.equal(f.cause, 'ung-dung'); assert.equal(f.actual, 'Màn không phản hồi sau 90 giây');
  // 7. Bug-known
  assert.equal(ex('x', 2, { expectedFail: true }).cause, 'bug-da-biet');
  assert.equal(explainFailure({ message: '', stepTitles: steps, failedIndex: -1, status: 'passed', expectedFail: true }).cause, 'bug-da-sua');
  // Trùng tên phần tử → kịch bản (ghi rõ vùng)
  assert.equal(ex("[Nghi bug] Có 2 button tên 'Search' trên màn hình: cần ghi rõ vùng", 2).cause, 'kich-ban');
});

test('TC-WB-R02 chạy thật các kiểu fail mẫu qua bộ ghi kết quả: câu lỗi đúng bước và màn, ảnh chép vào results/, tiến độ đủ', { timeout: 120_000 }, (t) => {
  const exe = process.env.WB_TEST_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : '');
  let ok = !!exe;
  if (!exe) { try { ok = fs.existsSync(require('playwright').chromium.executablePath()); } catch { ok = false; } }
  if (!ok) { t.skip('máy không có Chromium cho Playwright'); return; }
  const runId = 'wb-test-r02-' + process.pid;
  const cli = require.resolve('@playwright/test/cli');
  let out = '';
  try {
    out = execFileSync(process.execPath, [cli, 'test', '-c', path.join(__dirname, 'fixtures', 'report', 'playwright.config.ts')], { encoding: 'utf8', env: { ...process.env, RUN_ID: runId, ...(exe ? { WB_TEST_CHROMIUM: exe } : {}), FORCE_COLOR: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) { out = String((e as { stdout?: string }).stdout ?? ''); }
  const dir = path.join(process.cwd(), 'results', runId);
  try {
    const r = JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8')) as { tests: ResultRecord[] };
    const by = (id: string) => r.tests.find((x) => x.id === id)!;
    const want: [string, string, number | null][] = [['TC-SAMPLE-001', 'kich-ban', 2], ['TC-SAMPLE-002', 'ung-dung', 2], ['TC-SAMPLE-003', 'kich-ban', 2], ['TC-SAMPLE-004', 'moi-truong', 1], ['TC-SAMPLE-005', 'ung-dung', 2], ['TC-SAMPLE-006', 'bug-da-sua', null]];
    for (const [id, cause, stepNo] of want) {
      const f = by(id).failure!;
      assert.equal(f.cause, cause, id); assert.equal(f.stepNo, stepNo, id);
      if (stepNo === 2) assert.equal(f.screen, 'Customer Search', id);
    }
    assert.equal(by('TC-SAMPLE-002').failure!.actual, 'Màn hiện: Customer A');
    assert.equal(by('TC-SAMPLE-007').failure, undefined);
    for (const id of ['TC-SAMPLE-001', 'TC-SAMPLE-002', 'TC-SAMPLE-005']) {
      const shot = by(id).screenshots[0];
      assert.ok(shot && shot.startsWith(`results/${runId}/shots/`) && fs.existsSync(path.join(process.cwd(), shot)), id + ' có ảnh trong results/');
    }
    const ev = out.split('\n').filter((l) => l.startsWith('@@wb ')).map((l) => JSON.parse(l.slice(5)));
    assert.equal(ev.find((e) => e.e === 'begin').total, 7);
    assert.equal(ev.filter((e) => e.e === 'end').length, 7);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('TC-WB-R03 tiến độ "đang chạy testcase 5/23": số dự kiến cho lượt chưa chạy, số thật cho lượt đã chạy', () => {
  const part = (o: Partial<RunPart>): RunPart => ({ suiteId: 'S', label: 'S', runId: 'r', exitCode: null, status: 'waiting', planned: null, total: null, done: 0, passed: 0, failed: 0, skipped: 0, ...o });
  let p = progressOf({ parts: [part({ status: 'passed', planned: 10, total: 10, done: 10, passed: 9, failed: 1 }), part({ status: 'running', planned: 13, total: 13, done: 4, passed: 4, current: 'TC-X-005' }), part({ planned: 5 })] });
  assert.deepEqual([p.done, p.total, p.passed, p.failed, p.current, p.unknown], [14, 28, 13, 1, 'TC-X-005', false]);
  p = progressOf({ parts: [part({ status: 'failed', planned: 41, total: 41, done: 0 }), part({ planned: null })] });
  assert.equal(p.notRun, 41, 'đăng nhập hỏng: 41 testcase không chạy được');
  assert.equal(p.unknown, true, 'bộ kỹ thuật chưa chạy thì chưa biết tổng');
});

test('TC-WB-UI02 mọi id mà script Đợt 4 dùng đều có trên trang', () => {
  const js = fs.readFileSync(path.join(__dirname, 'ui-run.js'), 'utf8');
  const used = [...new Set([...js.matchAll(/\$\('([a-z0-9-]+)'\)/g)].map((m) => m[1]))];
  const ids = new Set([...workbenchHtml().matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual(used.filter((x) => !ids.has(x)), []);
  assert.match(workbenchHtml(), /<script src="\/workbench\/run\.js"><\/script>/);
});

// ---------- Đợt 5: U.13 tài liệu nhập môn ----------
import { SENTENCES } from './sentences';

test('TC-WB-D01 mỗi loại bước có ví dụ trên form; đáp án bài tập nhập môn qua bộ kiểm bước không lỗi; tài liệu có đủ hình', () => {
  assert.deepEqual(SENTENCES.filter((d) => !d.example).map((d) => d.id), []);
  const ans = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'onboarding', 'dap-an-bai-tap.json'), 'utf8'));
  assert.equal(ans.exercises.length, 3);
  for (const ex of ans.exercises) {
    const r = linesToSentences(ex.lines) as { sentences: Sentence[] };
    assert.ok(r.sentences.every((s) => s.kind !== 'tay'), ex.id + ': mọi dòng thành câu có sẵn');
    const c = checkSentences(r.sentences, 'Yes', ans.unit) as { ok: boolean; issues: { level: string; message: string }[]; lines: string[] };
    assert.equal(c.ok, true, ex.id + ': ' + JSON.stringify(c.issues));
    assert.deepEqual(c.issues.filter((x) => x.level !== 'info'), [], ex.id + ' không cảnh báo (chỉ đọc, chạy được ở Người mới)');
    assert.deepEqual(writeReasons(expandAndValidate(c.lines, loadCatalog(), loadFlows()).steps), [], ex.id + ' chỉ đọc');
  }
  const doc = fs.readFileSync(path.join(REPO, 'docs', 'automation-plan', '08-huong-dan-nhap-mon.md'), 'utf8');
  const imgs = [...doc.matchAll(/\]\((hinh-nhap-mon\/[^)]+)\)/g)].map((m) => m[1]);
  // Ảnh 4 bước bắt buộc; U.15.6 thêm ảnh Tổng quan và 1.1 Project (chọn project)
  for (const need of ['1-kiem-tra-may.png', '2-viet-testcase.png', '3-tao-suite.png', '4-doc-ket-qua.png', '0-tong-quan.png', '0b-chon-project.png']) assert.ok(imgs.includes('hinh-nhap-mon/' + need), 'tài liệu có ảnh ' + need);
  for (const i of imgs) assert.ok(fs.existsSync(path.join(REPO, 'docs', 'automation-plan', i)), i);
  for (const ex of ans.exercises) for (const l of ex.lines) assert.ok(doc.includes(l.replace(/ \| \| /g, ' | | ')) || doc.includes(l), 'đáp án trong tài liệu khớp file: ' + l);
});

test('TC-WB-P04 (G-21) plan gặp lỗi đăng nhập ở suite đầu: các suite sau không chạy, ghi rõ lý do; plan giữ trạng thái Lead đặt', () => inTmp((dir) => {
  const id = 'wb-plan-env';
  const login = { ...rec('ĐĂNG-NHẬP', 'Đăng nhập', '', 'failed', 'ALL-PARTNER') };
  fs.mkdirSync(path.join(dir, 'results', id, 'p1'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'results', id, 'p1', 'results.json'), JSON.stringify({ runId: `${id}/p1`, build: 'b', environment: 'test', environmentStatus: 'ENVIRONMENT_ERROR', environmentError: 'Không đăng nhập được', generatedAt: '', summary: summarize([login], 1), tests: [login] }));
  assert.equal(readReport(`${id}/p1`)?.environmentStatus, 'ENVIRONMENT_ERROR', 'bộ chạy đọc được lỗi môi trường sau lượt đầu để dừng');
  const m = mergeRun({ runId: id, kind: 'plan', target: 'PLAN-X', environment: 'test', startedAt: new Date().toISOString(), plan: 'PLAN-X' }, [
    { label: 'Partner', suiteId: 'ALL-PARTNER', runId: `${id}/p1`, status: 'failed', exitCode: 1, planned: 41 },
    { label: 'Tariff', suiteId: 'ALL-RATE-TRF', runId: `${id}/p2`, status: 'stopped', exitCode: null, planned: 2 },
  ]);
  assert.equal(m.environmentStatus, 'ENVIRONMENT_ERROR');
  assert.match(m.parts![0].note ?? '', /41 testcase không chạy vì không đăng nhập được/);
  assert.equal(m.parts![1].note, 'Không chạy vì không đăng nhập được ở suite trước');
  setPlanRun('PLAN-X', { status: 'Error', runId: id, at: new Date().toISOString() });
  assert.deepEqual(effectiveStatus({ id: 'PLAN-X', name: '', environment: 'test', suites: [], status: 'Draft' }), { status: 'Draft', auto: false });
}));

import { migrateLayout } from '../tools/migrate-layout';

test('TC-CORE-S01 tách lõi: file cục bộ kiểu cũ (mật khẩu, phiên, PIN, kết quả) tự chuyển vào projects/<tên>, chạy lại không hỏng', () => inTmp((dir) => {
  fs.mkdirSync(path.join(dir, 'projects', 'p1', 'config'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'config')); fs.writeFileSync(path.join(dir, 'config', '.env.test'), 'BASE_URL=x');
  fs.writeFileSync(path.join(dir, 'config', '.env.example'), 'mẫu');
  fs.mkdirSync(path.join(dir, '.auth')); fs.writeFileSync(path.join(dir, '.auth', 'ops.json'), '{}');
  fs.mkdirSync(path.join(dir, '.runner')); fs.writeFileSync(path.join(dir, '.runner', 'workbench-settings.json'), '{"pin":"h"}');
  fs.mkdirSync(path.join(dir, 'results', 'run-1'), { recursive: true }); fs.writeFileSync(path.join(dir, 'results', 'run-1', 'results.json'), '{}');
  fs.mkdirSync(path.join(dir, 'projects', 'p1', 'results', 'run-2'), { recursive: true });
  const r = migrateLayout(dir, 'p1');
  assert.deepEqual(r.moved.sort(), ['.auth', '.runner', path.join('config', '.env.test'), path.join('results', 'run-1')].sort());
  assert.equal(fs.readFileSync(path.join(dir, 'projects', 'p1', '.runner', 'workbench-settings.json'), 'utf8'), '{"pin":"h"}', 'PIN đi theo');
  assert.ok(fs.existsSync(path.join(dir, 'projects', 'p1', 'results', 'run-2')), 'kết quả mới giữ nguyên');
  assert.ok(fs.existsSync(path.join(dir, 'config', '.env.example')), 'file mẫu không chuyển');
  assert.ok(!fs.existsSync(path.join(dir, '.auth')) && !fs.existsSync(path.join(dir, 'results')));
  // Chạy lại: không còn gì để chuyển; chỗ mới đã có thì giữ, không ghi đè
  fs.writeFileSync(path.join(dir, 'config', '.env.test'), 'BASE_URL=cu');
  const r2 = migrateLayout(dir, 'p1');
  assert.deepEqual(r2.moved, []); assert.deepEqual(r2.kept, [path.join('config', '.env.test')]);
  assert.equal(fs.readFileSync(path.join(dir, 'projects', 'p1', 'config', '.env.test'), 'utf8'), 'BASE_URL=x');
}));

test('TC-CORE-S02 Đồng bộ khi Workbench chạy trong projects/<tên>: chỉ nhận thay đổi dữ liệu của project, đường dẫn tính từ project', () => inTmp(async (dir) => {
  gitInit(dir);
  const proj = path.join(dir, 'projects', 'p1');
  fs.mkdirSync(path.join(proj, 'specs'), { recursive: true });
  fs.writeFileSync(path.join(proj, 'specs', 'a.xlsx'), '1'); fs.writeFileSync(path.join(dir, 'README.md'), '1');
  g(dir, 'add', '.'); g(dir, 'commit', '-qm', 'init');
  fs.writeFileSync(path.join(proj, 'specs', 'a.xlsx'), '2'); fs.writeFileSync(path.join(dir, 'README.md'), '2');
  fs.mkdirSync(path.join(dir, 'core')); fs.writeFileSync(path.join(dir, 'core', 'x.ts'), '1');
  process.chdir(proj);
  const st = await syncStatus(false);
  assert.deepEqual(st.dataChanges, ['specs/a.xlsx']);
  assert.ok(st.otherChanges.every((f) => f.startsWith('/')), 'thay đổi ngoài project không bao giờ được đồng bộ');
}));

test('TC-CORE-S03 đổi project giữa chừng (QA_PROJECT_DIR) không khởi động lại: PIN, chế độ, khóa chạy, trạng thái plan, kết quả tách riêng từng project', () => inTmp((dir) => {
  const a = path.join(dir, 'a'); const b = path.join(dir, 'b');
  fs.mkdirSync(a); fs.mkdirSync(b);
  const prev = process.env.QA_PROJECT_DIR;
  try {
    process.env.QA_PROJECT_DIR = a;
    assert.deepEqual(setLeadPin('2468', undefined, 'Lead A'), { ok: true, created: true });
    assert.equal(setMode('nang-cao', '2468', 'Lead A').ok, true);
    assert.equal(acquireRunLock('lượt A').ok, true);
    setPlanRun('PLAN-1', { status: 'Done', runId: 'r-a', at: new Date().toISOString() });
    process.env.QA_PROJECT_DIR = b;
    assert.equal(hasLeadPin(), false, 'PIN của project A không mở được project B');
    assert.equal(getMode(), 'nguoi-moi');
    assert.equal(setMode('nang-cao', '2468', 'X').ok, false);
    assert.equal(acquireRunLock('lượt B').ok, true, 'mỗi project một khóa chạy');
    assert.equal(planRuns()['PLAN-1'], undefined, 'trạng thái plan không lẫn');
    assert.ok(fs.existsSync(path.join(a, '.runner', 'run.lock')) && fs.existsSync(path.join(b, '.runner', 'run.lock')));
    releaseRunLock();
    process.env.QA_PROJECT_DIR = a;
    assert.equal(getMode(), 'nang-cao', 'quay lại project A vẫn đúng chế độ của A');
    assert.equal(planRuns()['PLAN-1'].runId, 'r-a');
    releaseRunLock();
  } finally {
    if (prev === undefined) delete process.env.QA_PROJECT_DIR; else process.env.QA_PROJECT_DIR = prev;
  }
}));

// ---- S.2: cấu hình project (project.json) ----
import { loadProject, validateProject, requiredEnvVars, type ProjectConfig } from '../project';
import { irreversibleSteps, isIrreversibleName } from '../guard';

const baseCfg = (): ProjectConfig => ({
  name: 'demo', title: 'Demo',
  environments: { test: { baseUrl: 'http://127.0.0.1:4010' } },
  roles: [{ id: 'user', label: 'Người dùng', userVar: 'APP_USER', passVar: 'APP_PASS', required: true }],
  login: { path: '/login', username: { label: 'Email' }, password: { label: 'Password' }, submit: { role: 'button', name: 'Sign in' } },
});

test('TC-CORE-S04 project.json hợp lệ không báo lỗi; cấu hình FMS thật cũng hợp lệ', () => {
  assert.deepEqual(validateProject(baseCfg()), []);
  // Tính chất trên dữ liệu thật (G-39: chỉ kiểm hợp lệ, không kiểm con số)
  assert.deepEqual(validateProject(loadProject(LIVE_PROJECT)), []);
  assert.deepEqual(validateProject(loadProject(PROJ)), []);
});

test('TC-CORE-S05 project.json sai báo lỗi bằng câu tiếng Việt dễ hiểu: thiếu baseUrl, trùng vai, login thiếu ô mật khẩu', () => {
  const noUrl = { ...baseCfg(), environments: { test: {} } };
  assert.match(validateProject(noUrl).join('\n'), /Không môi trường nào có baseUrl/);
  const badUrl = { ...baseCfg(), environments: { test: { baseUrl: 'localhost:4010' } } };
  assert.match(validateProject(badUrl).join('\n'), /phải bắt đầu bằng http/);
  const noEnv = { ...baseCfg(), environments: {} };
  assert.match(validateProject(noEnv).join('\n'), /Chưa khai môi trường nào/);
  const dup = baseCfg(); dup.roles.push({ ...dup.roles[0] });
  assert.match(validateProject(dup).join('\n'), /Vai "user" khai hai lần/);
  const noPass = baseCfg(); delete (noPass.login as Partial<NonNullable<ProjectConfig['login']>>).password;
  assert.match(validateProject(noPass).join('\n'), /Mục login thiếu "password"/);
  const noReq = baseCfg(); noReq.roles[0].required = false;
  assert.match(validateProject(noReq).join('\n'), /ít nhất một vai bắt buộc/);
  const badDefault = { ...baseCfg(), defaultRole: 'admin' };
  assert.match(validateProject(badDefault).join('\n'), /defaultRole "admin" không có trong roles/);
  const badRe = { ...baseCfg(), irreversibleButtons: ['(Issue'] };
  assert.match(validateProject(badRe).join('\n'), /irreversibleButtons: mẫu "\(Issue" viết sai/);
  // Q-GATE: project.json có baseUrl cho môi trường thì máy không phải đặt BASE_URL
  assert.deepEqual(requiredEnvVars(baseCfg(), 'test'), ['APP_USER', 'APP_PASS']);
  assert.deepEqual(requiredEnvVars({ ...baseCfg(), environments: { test: {} } }, 'test'), ['BASE_URL', 'APP_USER', 'APP_PASS']);
});

test('TC-CORE-S06 bước không đảo ngược theo danh sách project: FMS chặn Issue/Post/Cancel chứng từ, nút Cancel đóng hộp thoại vẫn chạy; project không khai thì không chặn gì', () => {
  const fms = loadProject(PROJ);
  const st = (name: string) => ({ action: 'Bấm', component: 'nút', name, data: '', raw: `Bấm nút "${name}"`, line: 1 });
  for (const n of ['Issue', 'Post', 'Issue & Post', 'Mark Sent', 'Mark as Sent', 'Cancel Shipment', 'Reverse', 'Refund']) assert.ok(isIrreversibleName(n, fms), n);
  for (const n of ['Cancel', 'Save', 'Search', 'Change Status', 'Post code', 'Issued list']) {
    // "Post code"/"Issued list" khớp ^Post\b / không khớp ^Issue\b: kiểm cả hai chiều để thấy mẫu không bắt nhầm chữ dài hơn
    if (n === 'Post code') assert.ok(isIrreversibleName(n, fms));
    else assert.ok(!isIrreversibleName(n, fms), n);
  }
  assert.deepEqual(irreversibleSteps([st('Save'), st('Issue'), st('Issue')], fms), ['Bấm nút "Issue"']);
  const demo = baseCfg();
  assert.deepEqual(irreversibleSteps([st('Issue'), st('Post')], demo), []);
});

/** Chromium cho test chạy trình duyệt thật: biến WB_TEST_CHROMIUM, bản cài sẵn, hoặc bản Playwright đã tải (CI tải ở bước riêng) */
function chromiumExe(): string | null {
  const exe = process.env.WB_TEST_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : '');
  if (exe) return exe;
  try { return fs.existsSync(require('playwright').chromium.executablePath()) ? '' : null; } catch { return null; }
}

test('TC-CORE-S07 đăng nhập theo project.json (ConfiguredLogin) trên trang mẫu: điền tài khoản, bấm nút, chờ dấu hiệu đã vào, làm bước sau đăng nhập', async (t) => {
  const exe = chromiumExe();
  if (exe === null) { t.skip('máy không có Chromium cho Playwright'); return; }
  const http = await import('node:http');
  const { chromium } = await import('@playwright/test');
  const { ConfiguredLogin } = await import('../pages/login');
  const pages: Record<string, string> = {
    '/login': '<label>Email <input id="u"></label><label>Password <input id="p" type="password"></label><button onclick="location.href=\'/home?u=\'+encodeURIComponent(u.value)">Sign in</button>',
    '/home': '<h1>Welcome</h1><button onclick="this.textContent=\'EN\'">VI</button>',
  };
  const srv = http.createServer((q, s) => { s.setHeader('content-type', 'text/html'); s.end(pages[(q.url ?? '/').split('?')[0]] ?? 'not found'); });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  const port = (srv.address() as { port: number }).port;
  await inTmp(async (dir) => {
    fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify({ ...baseCfg(), login: {
      path: '/login', username: { label: 'Email' }, password: { label: 'Password' }, submit: { role: 'button', name: 'Sign in' },
      successUrl: '/home', successVisible: { role: 'heading', name: 'Welcome' },
      after: [{ click: { role: 'button', name: 'VI' } }],
    } }));
    const browser = await chromium.launch(exe ? { executablePath: exe } : {});
    try {
      const page = await browser.newPage({ baseURL: `http://127.0.0.1:${port}` });
      const login = new ConfiguredLogin(page);
      await login.goto();
      await login.login('lan@test.local', 'không-in-ra');
      await login.expectLoggedIn();
      assert.match(page.url(), /\/home\?u=lan%40test\.local$/);
      assert.equal(await page.getByRole('button').textContent(), 'EN', 'bước sau đăng nhập đã chạy');
    } finally { await browser.close(); srv.close(); }
  });
});

/** Máy chủ trang mẫu cho test page object: trả HTML theo đường dẫn */
async function servePages(pages: Record<string, string>) {
  const http = await import('node:http');
  const srv = http.createServer((q, s) => { s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(pages[(q.url ?? '/').split('?')[0]] ?? '<h1>404</h1>'); });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${(srv.address() as { port: number }).port}`, close: () => srv.close() };
}
async function withBrowser<T>(t: { skip: (m: string) => void }, fn: (b: import('@playwright/test').Browser) => Promise<T>) {
  const exe = chromiumExe();
  if (exe === null) { t.skip('máy không có Chromium cho Playwright'); return; }
  const { chromium } = await import('@playwright/test');
  const b = await chromium.launch(exe ? { executablePath: exe } : {});
  try { return await fn(b); } finally { await b.close(); }
}

test('TC-CORE-S08 cấu hình đăng nhập FMS trong project.json chạy đúng trên trang giả lập màn login FMS (chọn ENG trước, Username/Password, Login, Dashboard, ENG)', async (t) => {
  // Trang giả lập: mặc định tiếng Việt (nút "Đăng nhập"), chọn ENG trong listbox thì nút thành "Login"
  const login = `<div role="combobox" tabindex="0" onclick="document.getElementById('lb').hidden=false">VIE</div>
    <ul role="listbox" id="lb" hidden><li role="option">VIE</li><li role="option" onclick="document.getElementById('go').textContent='Login';document.getElementById('lb').hidden=true">ENG</li></ul>
    <input placeholder="Enter username" id="u"><input placeholder="Enter password" type="password" id="p">
    <button id="go" onclick="if(u.value&&p.value&&this.textContent==='Login')location.href='/dashboard'">Đăng nhập</button>`;
  const dash = '<header><span>ENG</span></header><main><h1>Dashboard</h1></main>';
  const srv = await servePages({ '/login': login, '/dashboard': dash });
  const prev = process.env.QA_PROJECT_DIR;
  process.env.QA_PROJECT_DIR = PROJ;
  try {
    await withBrowser(t, async (b) => {
      const { ConfiguredLogin } = await import('../pages/login');
      const page = await b.newPage({ baseURL: srv.url });
      const l = new ConfiguredLogin(page);
      await l.goto();
      await l.login('x', 'y');
      await l.expectLoggedIn();
      assert.match(page.url(), /\/dashboard$/);
      // Không chọn được ENG thì dừng ngay ở bước trước đăng nhập với câu báo rõ
      const p2 = await b.newPage({ baseURL: srv.url });
      await p2.route('**/login', (r) => r.fulfill({ contentType: 'text/html', body: login.replace('>ENG<', '>DEU<') }));
      const l2 = new ConfiguredLogin(p2);
      await assert.rejects(l2.goto(), (e: Error) => /ENG|ANH/.test(e.message) || /Không chuyển được sang giao diện English/.test(e.message));
    });
  } finally { srv.close(); if (prev === undefined) delete process.env.QA_PROJECT_DIR; else process.env.QA_PROJECT_DIR = prev; }
});

test('TC-CORE-S09 page object lớp nền trên trang mẫu: BaseUi (field, input, choose, row, confirm, toast), Table (cột, ô, dòng), Select, SideMenu tự dò menu', async (t) => {
  const html = `<aside><ul><li><button aria-expanded="false" onclick="this.setAttribute('aria-expanded','true');this.nextElementSibling.hidden=false">Sales</button>
      <ul hidden><li><a href="/orders">Orders</a></li><li><a href="/customers">Customers</a></li></ul></li><li><a href="/home">Home</a></li></ul></aside>
    <main><h1>Orders</h1>
      <div><span>Customer *</span><input></div>
      <label for="ref">Reference</label><input id="ref">
      <div><span>Status</span><button role="combobox" id="st" onclick="lb.hidden=false">All</button></div>
      <ul role="listbox" id="lb" hidden><li role="option" onclick="st.textContent='Open';lb.hidden=true">Open</li><li role="option" onclick="st.textContent='Closed';lb.hidden=true">Closed</li></ul>
      <table><thead><tr><th>No</th><th>Customer</th><th>Amount</th></tr></thead>
        <tbody><tr><td>ORD-1</td><td>Alpha</td><td>1.664,00</td></tr><tr><td>ORD-2</td><td>Beta</td><td>4.924.314</td></tr></tbody></table>
      <button onclick="dlg.hidden=false">Delete</button>
      <div role="alertdialog" aria-label="Confirm delete" id="dlg" hidden><button onclick="dlg.hidden=true;msg.hidden=false">Yes</button></div>
      <div role="status" id="msg" hidden>Deleted</div>
    </main>`;
  const srv = await servePages({ '/orders': html });
  try {
    await withBrowser(t, async (b) => {
      const { BaseUi, BasePage } = await import('../pages/BasePage');
      const { SideMenu } = await import('../pages/components/SideMenu');
      const { parseVn } = await import('../pages/text');
      const page = await b.newPage({ baseURL: srv.url });
      // tsx (chạy unit test) giữ tên hàm bằng __name trong hàm gửi vào trình duyệt; Playwright test không làm vậy nên chỉ test cần dòng này
      await page.addInitScript('window.__name = (f) => f');
      class OrdersPage extends BasePage { readonly path = '/orders'; readonly heading = 'Orders'; }
      const op = new OrdersPage(page);
      await op.open();
      const ui: InstanceType<typeof BaseUi> = op.ui;
      await ui.field('Customer *').locator('input').fill('Alpha');
      await ui.input('Reference').fill('R-1');
      assert.equal(await page.locator('#ref').inputValue(), 'R-1');
      await ui.choose(page.locator('#st'), 'Closed', undefined, 5_000);
      assert.equal(await page.locator('#st').textContent(), 'Closed');
      const t = await ui.table();
      assert.deepEqual(await t.columns(), ['No', 'Customer', 'Amount']);
      assert.deepEqual(await t.column('No'), ['ORD-1', 'ORD-2']);
      assert.equal(parseVn(await t.cell('Beta', 'Amount')), 4924314);
      assert.equal(parseVn(await t.cell('ORD-1', 'Amount')), 1664);
      assert.equal(await t.rowCount(), 2);
      await assert.rejects(t.column('Tax'), /không có cột 'Tax'/);
      assert.equal(await ui.row('Beta').locator('td').first().textContent(), 'ORD-2');
      await page.getByRole('button', { name: 'Delete' }).click();
      await ui.confirm('Confirm delete', 'Yes');
      assert.equal(await ui.toast().textContent(), 'Deleted');
      const menu = await new SideMenu(page).discoverAll();
      assert.deepEqual(menu.map((m) => m.path).sort(), ['/customers', '/home', '/orders']);
    });
  } finally { srv.close(); }
});

// ---- S.4: check-core ----
import { checkImports, checkVersion, checkWords, forbiddenWords } from '../tools/check-core';

test('TC-CORE-S10 check-core: bắt chữ riêng project trong lõi (lấy từ project.json), import từ project, sửa lõi mà không tăng version/CHANGELOG', () => inTmp((dir) => {
  const core = path.join(dir, 'core'); const projects = path.join(dir, 'projects', 'shop');
  fs.mkdirSync(path.join(core, 'workbench', 'fixtures'), { recursive: true }); fs.mkdirSync(projects, { recursive: true });
  fs.writeFileSync(path.join(projects, 'project.json'), JSON.stringify({ name: 'shop', title: 'Shop', coreForbiddenWords: ['Basket', 'Voucher'],
    environments: { test: { baseUrl: 'https://shop-admin.example.com/' }, local: { baseUrl: 'http://localhost:4010' } },
    roles: [{ id: 'clerk', label: 'Clerk', userVar: 'CLERK_USER', passVar: 'CLERK_PASS', required: true }] }));
  const words = forbiddenWords(path.join(dir, 'projects'));
  for (const w of ['basket', 'voucher', 'shop-admin.example.com', 'shop-admin', 'example', 'clerk_user', 'clerk_pass']) assert.ok(words.has(w), w);
  assert.ok(![...words.keys()].some((w) => w.includes('localhost')), 'máy local không thành từ cấm');
  fs.writeFileSync(path.join(core, 'a.ts'), "// mở giỏ Basket\nconst user = process.env.CLERK_USER;\nconst ok = 'basketball';\n");
  fs.writeFileSync(path.join(core, 'workbench', 'fixtures', 'x.json'), '{"t":"Basket"}');
  const fw = checkWords(core, words, dir);
  assert.deepEqual(fw.map((f) => `${f.file}:${f.line}`), ['core/a.ts:1', 'core/a.ts:2'], 'nguyên từ (basketball không tính), bỏ qua fixtures');
  assert.match(fw[0].message, /chữ "Basket" của project shop/);
  fs.writeFileSync(path.join(core, 'b.ts'), "import { x } from '../projects/shop/pages/x';\nimport { y } from '@pages/shop';\nimport { z } from './a';\nimport * as fs from 'node:fs';\n");
  const fi = checkImports(core);
  assert.deepEqual(fi.map((f) => f.line), [1, 2]);
  // version: repo git tạm, nhánh gốc có lõi 0.1.0; sửa mã lõi mà không tăng version thì báo, tăng + CHANGELOG thì hết
  gitInit(dir);
  fs.writeFileSync(path.join(core, 'package.json'), JSON.stringify({ name: '@qa/core', version: '0.1.0' }));
  fs.writeFileSync(path.join(core, 'CHANGELOG.md'), '# Log\n\n## 0.1.0 – 01/12\n- đầu tiên\n');
  g(dir, 'add', '-A'); g(dir, 'commit', '-qm', 'base'); g(dir, 'branch', 'base');
  fs.writeFileSync(path.join(core, 'c.ts'), 'export const c = 1;\n'); g(dir, 'add', '-A'); g(dir, 'commit', '-qm', 'sua loi');
  const v1 = checkVersion(core, 'base', dir);
  assert.equal(v1.length, 1); assert.match(v1[0].message, /mã lõi đổi .* version vẫn là 0\.1\.0/);
  fs.writeFileSync(path.join(core, 'package.json'), JSON.stringify({ name: '@qa/core', version: '0.2.0' }));
  assert.match(checkVersion(core, 'base', dir).map((f) => f.message).join('\n'), /chưa có mục "## 0\.2\.0"/);
  fs.appendFileSync(path.join(core, 'CHANGELOG.md'), '\n## 0.2.0 – 02/12\n- thêm c\n');
  assert.deepEqual(checkVersion(core, 'base', dir), []);
}));

test('TC-CORE-S11 lõi thật sạch: check-core trên repo không có lỗi chữ riêng project và import ngược', () => {
  assert.deepEqual(checkWords().map((f) => `${f.file}:${f.line} ${f.message}`), []);
  assert.deepEqual(checkImports().map((f) => `${f.file}:${f.line} ${f.message}`), []);
});

// ---- U.15 (plan giao diện của giám sát): Tổng quan, Màn & nhãn, tiến độ thu nhãn ----
import { unitGaps, unitChip, unitRows, nextActions, type OverviewUnitIn } from './overview';
import { unitScreens, screenLabels, screenImpact, saveScreen, deleteScreen } from './labels';
import { explainHarvestError } from './harvest-explain';
import { applyHarvestLine } from './tc-module';

const ovUnit = (o: Partial<OverviewUnitIn> & { screens?: OverviewUnitIn['readiness']['screens'] }): OverviewUnitIn => ({
  key: o.key ?? 'M.A', label: o.label ?? 'M › A', cases: o.cases ?? 0, auto: o.auto ?? 0, lastRun: o.lastRun ?? null,
  readiness: { status: 'x', screens: o.screens ?? [] },
});
const sc = (name: string, elements: number, canHarvest = true) => ({ name, elements, inCatalog: elements > 0, canHarvest });

test('TC-WB-U15-01 Tổng quan: việc còn thiếu, chip thống nhất, việc nên làm tiếp (chưa có nhãn, chưa có TC tự động, lần chạy Fail, máy thiếu trình duyệt)', () => {
  const none = ovUnit({ key: 'S.L', label: 'Sales › Lead', screens: [sc('Lead Search', 0, false)] });
  assert.deepEqual(unitGaps(none), ['1 màn chưa có đường dẫn', 'Chưa có testcase']);
  assert.equal(unitChip(none), 'chua-lam');
  const noAuto = ovUnit({ key: 'S.Q', label: 'Sales › Quotation', cases: 5, screens: [sc('Q Search', 10), sc('Q Detail', 0)] });
  assert.deepEqual(unitGaps(noAuto), ['1 màn chưa thu nhãn', 'Chưa có testcase tự động']);
  assert.equal(unitChip(noAuto), 'can-xem');
  const failed = ovUnit({ key: 'P', label: 'Partner', cases: 10, auto: 8, screens: [sc('P Search', 50)], lastRun: { runId: 'r1', at: '2026-12-12T10:00:00Z', total: 8, passed: 6, failed: 2, skipped: 0 } });
  assert.deepEqual(unitGaps(failed), ['Lần chạy gần nhất có 2 testcase lỗi']);
  assert.equal(unitChip(failed), 'phai-sua');
  const ready = ovUnit({ key: 'R', label: 'Rate', cases: 3, auto: 3, screens: [sc('R', 5)], lastRun: { runId: 'r2', at: '2026-12-12T11:00:00Z', total: 3, passed: 3, failed: 0, skipped: 0 } });
  assert.deepEqual(unitGaps(ready), []);
  assert.equal(unitChip(ready), 'san-sang');
  const neverRun = ovUnit({ key: 'N', label: 'N', cases: 2, auto: 2, screens: [sc('N', 3)] });
  assert.deepEqual(unitGaps(neverRun), ['Chưa chạy lần nào']);
  // Lượt thu nhãn lỗi của đơn vị → Phải sửa
  assert.equal(unitChip(noAuto, { unitKey: 'S.Q', status: 'done', screens: [{ name: 'Q Detail', status: 'loi' }] }), 'phai-sua');
  assert.ok(unitGaps(noAuto, { unitKey: 'S.Q', status: 'done', screens: [{ name: 'Q Detail', status: 'loi' }] }).includes('1 màn thu nhãn lỗi'));
  const rows = unitRows([none, noAuto, failed, ready]);
  assert.deepEqual(rows.map((r) => r.chipLabel), ['⚪ Chưa làm', '🟡 Cần xem', '🔴 Phải sửa', '🟢 Sẵn sàng']);
  assert.deepEqual(rows[1].screens + '/' + rows[1].screensReady, '2/1');
  // Máy thiếu trình duyệt đứng đầu; sau đó đơn vị Phải sửa; tối đa 3 việc
  const nx = nextActions(rows, { browserOk: false, envOk: true });
  assert.equal(nx.length, 3);
  assert.deepEqual(nx.map((x) => x.page), ['kiem-tra-may', 'chay', 'man-nhan']);
  assert.match(nx[1].text, /^Partner: lần chạy gần nhất có 2 testcase lỗi$/);
  assert.match(nx[2].text, /^Sales › Quotation: 1 màn chưa thu nhãn$/);
  assert.equal(nextActions(rows, { browserOk: true, envOk: false })[0].page, 'moi-truong');
  assert.deepEqual(nextActions([unitRows([ready])[0]], { browserOk: true, envOk: true }), []);
});

test('TC-WB-G38 màn có nhãn nhưng mất đường dẫn: chip vàng "Thiếu đường dẫn – bấm Sửa để nhập", không xanh "Đã thu"; Tổng quan đếm vào việc còn thiếu', () => inTmp(async (dir) => {
  repoCopy(dir);
  // Bỏ đường dẫn của Partner Search trong harvest.json (giống khi file mất lúc đổi nhánh), nhãn trong danh mục giữ nguyên
  const hf = path.join(dir, 'config/harvest.json');
  const hv = JSON.parse(fs.readFileSync(hf, 'utf8'));
  hv.screens = hv.screens.filter((s: { name: string }) => s.name !== 'Partner Search');
  fs.writeFileSync(hf, JSON.stringify(hv, null, 2));
  const ps = (await unitScreens('PARTNER')).screens.find((s) => s.name === 'Partner Search')!;
  assert.ok(ps.elements > 0, 'nhãn vẫn còn');
  assert.equal(ps.url, '');
  assert.equal(ps.status, 'co-nhan-thieu-duong-dan');
  assert.equal(ps.statusLabel, 'Thiếu đường dẫn – bấm Sửa để nhập');
  // Đường dẫn rỗng trong harvest.json cũng tính là thiếu
  hv.screens.push({ name: 'Partner Search', url: '  ', kind: 'search' }); fs.writeFileSync(hf, JSON.stringify(hv, null, 2));
  assert.equal((await unitScreens('PARTNER')).screens.find((s) => s.name === 'Partner Search')!.status, 'co-nhan-thieu-duong-dan');
  // Tổng quan: đơn vị có màn thiếu đường dẫn (dù đã có nhãn) → có việc còn thiếu, không Sẵn sàng
  const u = ovUnit({ key: 'P', label: 'Partner', cases: 3, auto: 3, screens: [sc('P Search', 40, false), sc('P Detail', 20)], lastRun: { runId: 'r', at: '2026-12-12T11:00:00Z', total: 3, passed: 3, failed: 0, skipped: 0 } });
  assert.deepEqual(unitGaps(u), ['1 màn chưa có đường dẫn']);
  assert.equal(unitChip(u), 'can-xem');
  const ov = await unitsOverview();
  const pu = ov.units.find((x) => x.key === 'PARTNER')!;
  assert.ok(pu.readiness.screens.find((s) => s.name === 'Partner Search')!.canHarvest === false);
  // Thu nhãn từ chối màn thiếu đường dẫn bằng lời thường
  const r = startHarvest('PARTNER', () => { throw new Error('không được chạy'); }, ['Partner Search']);
  assert.equal(r.ok, false); assert.match(r.error!, /chưa có đường dẫn/);
}));

test('TC-WB-U15-02 Màn & nhãn: danh sách màn đủ cột, xem nhãn có số TC dùng và phần khác lần thu trước, thêm/sửa/xóa màn dự kiến, màn có TC dùng cần PIN', () => inTmp(async (dir) => {
  repoCopy(dir);
  const p = await unitScreens('PARTNER');
  const ps = p.screens.find((s) => s.name === 'Partner Search')!;
  assert.equal(ps.status, 'da-thu'); assert.equal(ps.statusLabel, 'Đã thu');
  assert.ok(ps.elements > 0 && ps.tcCount > 40, `Partner Search có nhãn và nhiều TC dùng (${ps.tcCount})`);
  assert.ok(ps.url.startsWith('/') && ps.kindLabel);
  // Màn dự kiến không phải lỗi (U.15.2 c)
  const q0 = await unitScreens('SALES.QUO');
  assert.ok(q0.screens.length && q0.screens.every((s) => s.status === 'thieu-duong-dan' || s.status === 'du-kien'));
  assert.ok(q0.screens.every((s) => !/lỗi/i.test(s.statusLabel)));
  // Thêm màn mới, sửa đường dẫn, đổi tên (màn chưa có nhãn), xóa: không cần PIN
  assert.equal((await saveScreen('SALES.QUO', { name: 'Quotation List', url: 'sales', kind: 'search' })).ok, false);
  assert.deepEqual(await saveScreen('SALES.QUO', { name: 'Quotation List', url: '/sales/quotation', kind: 'search' }), { ok: true, created: true });
  assert.equal((await saveScreen('SALES.QUO', { name: 'Quotation List', url: '/sales/quotation/list', kind: 'search', originalName: 'Quotation List' })).ok, true);
  assert.equal((await saveScreen('SALES.QUO', { name: 'Quotation Search 2', url: '/sales/quotation/list', kind: 'search', originalName: 'Quotation List' })).ok, true);
  const q1 = (await unitScreens('SALES.QUO')).screens.find((s) => s.name === 'Quotation Search 2')!;
  assert.deepEqual([q1.url, q1.status, q1.planned], ['/sales/quotation/list', 'du-kien', true]);
  assert.equal((await screenImpact('Quotation Search 2')).needPin, false);
  assert.equal((await deleteScreen('SALES.QUO', 'Quotation Search 2')).ok, true);
  assert.ok(!(await unitScreens('SALES.QUO')).screens.some((s) => s.name === 'Quotation Search 2'));
  assert.ok(!JSON.parse(fs.readFileSync(path.join(dir, 'config/harvest.json'), 'utf8')).screens.some((s: { name: string }) => s.name === 'Quotation Search 2'));
  // Màn đã có nhãn và có testcase dùng: không đổi tên, đổi đường dẫn/xóa cần PIN Lead
  assert.match((await saveScreen('PARTNER', { name: 'Partner List', url: ps.url, kind: ps.kind, originalName: 'Partner Search' })).error!, /không đổi tên/);
  const imp = await screenImpact('Partner Search');
  assert.ok(imp.needPin && imp.tcs.length === ps.tcCount);
  const noPin = await deleteScreen('PARTNER', 'Partner Search');
  assert.deepEqual([noPin.ok, (noPin as { needPin?: boolean }).needPin], [false, true]);
  assert.match(noPin.error!, /đang được \d+ testcase dùng: cần mã PIN Lead QA/);
  const urlNoPin = await saveScreen('PARTNER', { name: 'Partner Search', url: '/partner-x', kind: ps.kind, originalName: 'Partner Search' });
  assert.equal((urlNoPin as { needPin?: boolean }).needPin, true);
  // Nhãn của màn + so sánh lần thu (results/labels-diff.json): nhãn mất kèm testcase cần sửa
  fs.mkdirSync(path.join(dir, 'results'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'results', 'labels-diff.json'), JSON.stringify({ at: '2026-12-12T15:00:00Z', screens: { 'Partner Search': { fresh: [{ name: 'Export', component: 'nút' }], missing: [{ name: 'Search', component: 'nút' }], matched: 10 } } }));
  const lb = await screenLabels('Partner Search');
  assert.ok(lb.ok);
  if (lb.ok) {
    assert.equal(lb.labels.length, ps.elements);
    const search = lb.labels.find((l) => l.name === 'Search' && l.component === 'nút')!;
    assert.ok(search.tcCount > 40);
    assert.deepEqual(lb.diff!.fresh, [{ name: 'Export', component: 'nút' }]);
    assert.equal(lb.diff!.missing[0].tcs.length, search.tcCount);
  }
  assert.equal((await screenLabels('Không Có Màn')).ok, false);
  // Có PIN thì xóa được, nhãn bị bỏ có bản sao lưu
  setLeadPin('2468', undefined, 'test');
  const withPin = await deleteScreen('PARTNER', 'Partner Search', '2468');
  assert.equal(withPin.ok, true, String(withPin.error ?? ''));
  assert.ok((withPin as { removedLabels: number }).removedLabels > 0);
  assert.ok(fs.existsSync(path.join(dir, '.runner', 'labels.json.bak')));
  assert.ok(!JSON.parse(fs.readFileSync(path.join(dir, 'config/labels.json'), 'utf8')).screens['Partner Search']);
}));

test('TC-WB-U15-03 thu nhãn: tiến độ từng màn, màn lỗi có câu dễ hiểu, trạng thái giữ qua tải lại/khởi động lại', () => inTmp(async (dir) => {
  repoCopy(dir);
  // Đọc dòng của bộ thu nhãn
  const j0 = { screens: [{ name: 'A', status: 'cho' as const }, { name: 'B', status: 'cho' as const }] } as { screens: { name: string; status: string; elements?: number; error?: string }[] };
  applyHarvestLine(j0 as never, 'Đang lấy nhãn: A ... '); assert.equal(j0.screens[0].status, 'dang');
  applyHarvestLine(j0 as never, 'Đang lấy nhãn: A ... 12 phần tử'); assert.deepEqual([j0.screens[0].status, j0.screens[0].elements], ['xong', 12]);
  applyHarvestLine(j0 as never, 'Đang lấy nhãn: B ... LỖI: page.goto: net::ERR_NAME_NOT_RESOLVED'); assert.equal(j0.screens[1].status, 'loi');
  // Câu báo lỗi dễ hiểu
  assert.match(explainHarvestError('Chưa có phiên đã lưu .auth/test-ops.json'), /Đăng nhập và lưu phiên/);
  assert.match(explainHarvestError('net::ERR_NAME_NOT_RESOLVED'), /Không vào được môi trường test/);
  assert.match(explainHarvestError('Timeout 30000ms exceeded waiting for locator'), /kiểm tra lại đường dẫn/);
  assert.match(explainHarvestError("browserType.launch: Executable doesn't exist"), /trình duyệt/);
  // Lượt thu giả: màn 1 xong, màn 2 lỗi; dòng "Đang lấy nhãn: X ... " và số phần tử đến ở hai lần ghi khác nhau.
  // G-39: test tự dựng danh sách màn có đường dẫn (không phụ thuộc màn nào đã có đường dẫn trong dữ liệu chụp)
  fs.writeFileSync(path.join(dir, 'config', 'harvest.json'), JSON.stringify({ screens: [] }));
  assert.equal(addHarvestScreen('SALES.INQ', 'Inquiry Search', '/sale-management/inquiry', 'search').ok, true);
  assert.equal(addHarvestScreen('SALES.INQ', 'Inquiry Create', '/sale-management/inquiry/create', 'form').ok, true);
  const fake = () => {
    const code = `const w=(s)=>process.stdout.write(s);w('Đang lấy nhãn: Inquiry Search ... ');setTimeout(()=>{w('7 phần tử\\n');w('Đang lấy nhãn: Inquiry Create ... ');setTimeout(()=>{w('LỖI: page.goto: Timeout 30000ms exceeded\\n');},150)},150);`;
    return require('node:child_process').spawn(process.execPath, ['-e', code], { cwd: dir });
  };
  assert.equal(startHarvest('SALES.INQ', fake).ok, true);
  let sawRunning = false;
  for (let i = 0; i < 100 && harvestStatus()!.status === 'running'; i++) {
    const s = harvestStatus()!; if (s.screens.some((x) => x.status === 'dang')) sawRunning = true;
    await new Promise((r) => setTimeout(r, 30));
  }
  assert.ok(sawRunning, 'thấy màn đang thu khi lượt đang chạy');
  const j = harvestStatus()!;
  assert.equal(j.status, 'done');
  assert.deepEqual(j.screens.map((s) => [s.name, s.status, s.elements ?? null]), [['Inquiry Search', 'xong', 7], ['Inquiry Create', 'loi', null]]);
  assert.match(j.screens[1].error!, /kiểm tra lại đường dẫn/);
  // Trạng thái lưu ra file (tải lại trang / mở lại Workbench vẫn thấy)
  const saved = JSON.parse(fs.readFileSync(path.join(dir, '.runner', 'harvest-job.json'), 'utf8'));
  assert.equal(saved.status, 'done'); assert.equal(saved.screens[1].status, 'loi');
  const inq = await unitScreens('SALES.INQ');
  assert.equal(inq.screens.find((s) => s.name === 'Inquiry Create')!.status, 'loi');
  assert.match(inq.screens.find((s) => s.name === 'Inquiry Create')!.error!, /đường dẫn/);
  // Workbench tắt giữa lượt thu: file còn "running" ở project khác → báo dừng giữa chừng
  const other = path.join(dir, 'other'); fs.mkdirSync(path.join(other, '.runner'), { recursive: true });
  fs.writeFileSync(path.join(other, '.runner', 'harvest-job.json'), JSON.stringify({ project: other, unit: 'X', unitKey: 'X', status: 'running', startedAt: '2026-12-12T15:00:00Z', log: [], screens: [{ name: 'S1', status: 'xong', elements: 3 }, { name: 'S2', status: 'dang' }], skipped: [] }));
  process.chdir(other);
  try {
    const r = harvestStatus()!;
    assert.equal(r.status, 'failed'); assert.match(r.error!, /tắt hoặc khởi động lại/);
    assert.deepEqual(r.screens.map((s) => s.status), ['xong', 'loi']);
  } finally { process.chdir(dir); }
}));

// ---------- G-28: mọi file Workbench ghi đều được "Đồng bộ lên" ----------
import { isDataPath, DATA_PATHS } from './sync';
import { upsertSuite, upsertPlan } from './store';

/** Mọi file trong thư mục (bỏ .runner, results, .auth), kèm mtime để biết file nào vừa bị ghi */
function snapshot(dir: string): Map<string, number> {
  const out = new Map<string, number>();
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const abs = path.join(d, e.name);
      const rel = path.relative(dir, abs).replace(/\\/g, '/');
      if (/^(\.runner|results|\.auth|node_modules)(\/|$)/.test(rel)) continue;
      if (e.isDirectory()) walk(abs); else out.set(rel, fs.statSync(abs).mtimeMs);
    }
  };
  walk(dir);
  return out;
}

test('TC-WB-G28 mọi file cấu hình/testcase mà Workbench ghi đều nằm trong DATA_PATHS (thêm màn, sửa màn, thêm chức năng, lưu testcase, suite, plan)', () => inTmp(async (dir) => {
  repoCopy(dir);
  fs.mkdirSync(path.join(dir, 'qa'), { recursive: true });
  const before = snapshot(dir);
  await new Promise((r) => setTimeout(r, 20));
  // Các thao tác ghi của Workbench mà người dùng làm hằng ngày
  assert.equal(addHarvestScreen('SALES.INQ', 'Inquiry Search', '/sale-management/inquiry', 'search').ok, true, 'thêm màn (ghi harvest.json + modules.json)');
  assert.equal((await saveScreen('SALES.INQ', { name: 'Inquiry Search', url: '/sale-management/inquiry/list', kind: 'search' })).ok, true, 'sửa đường dẫn màn');
  await addFunction('SALES.INQ', 'Inquiry Search');
  const saved = await saveModuleCase({ unit: 'SALES.INQ', sheet: 'TC-Inquiry Search', fields: { Summary: 'Mở màn', Priority: 'P2', Role: 'Sales' }, sentences: [{ kind: 'mo-man', component: 'màn hình', name: 'Partner Search', data: '' }], auto: 'No' });
  assert.equal(saved.ok, true, JSON.stringify(saved));
  assert.equal(upsertSuite({ id: 'SUITE-G28', name: 'G28', filter: { tcIds: [saved.id] } }, true).ok, true);
  assert.equal(upsertPlan({ id: 'PLAN-G28', name: 'G28', suites: ['SUITE-G28'] }, true).ok, true);

  const after = snapshot(dir);
  const written = [...after.keys()].filter((f) => before.get(f) !== after.get(f));
  assert.ok(written.includes('config/harvest.json'), 'thao tác thêm màn có ghi harvest.json (kiểm thật, không rỗng)');
  assert.ok(written.includes('config/modules.json') && written.some((f) => f.startsWith('specs/modules/')) && written.some((f) => f.startsWith('qa/')), 'có cả module, testcase, suite/plan: ' + written.join(', '));
  const missed = written.filter((f) => !isDataPath(f));
  assert.deepEqual(missed, [], 'file Workbench ghi nhưng Đồng bộ lên sẽ bỏ sót: ' + missed.join(', '));
  // File sinh ra/riêng máy không bao giờ lên GitHub
  for (const f of ['config/.env.test', 'config/labels.harvested.json', '.runner/workbench-settings.json', '.auth/test-ops.json', 'results/x/results.json']) assert.equal(isDataPath(f), false, f);
  assert.ok(DATA_PATHS.includes('config/harvest.json'));
}));

// ---------- G-31: thu nhãn tự đăng nhập khi chưa có phiên / phiên hết hạn, không thử lại khi sai mật khẩu ----------
import { roleSessions, startLogin, loginStatus } from './session';

/** Trang mẫu: màn login giống FMS (chọn ENG, Username/Password, Login); mật khẩu đúng là "dung"; "/" chưa đăng nhập thì về /login */
/** Web giả có trang đăng nhập. Nút Đăng nhập gửi /submit và CHỜ máy chủ nhận xong rồi mới chuyển trang:
 * trước đây gửi rồi chuyển trang ngay, trình duyệt có thể hủy yêu cầu /submit nên bộ đếm lúc có lúc không (TC-WB-G31 đỏ trên Windows ở PR 63). */
async function mockApp() {
  const http = await import('node:http');
  const hits = { login: 0, submit: 0 };
  const login = `<div role="combobox" tabindex="0" onclick="document.getElementById('lb').hidden=false">VIE</div>
    <ul role="listbox" id="lb" hidden><li role="option">VIE</li><li role="option" onclick="document.getElementById('go').textContent='Login';document.getElementById('lb').hidden=true">ENG</li></ul>
    <input placeholder="Enter username" id="u"><input placeholder="Enter password" type="password" id="p">
    <button id="go" onclick="const ok=u.value&&p.value==='dung'&&this.textContent==='Login';fetch('/submit').finally(()=>{if(ok){document.cookie='sid=1;path=/';location.href='/dashboard'}})">Đăng nhập</button>`;
  const pages: Record<string, string> = {
    '/login': login,
    '/dashboard': '<header><span>ENG</span></header><main><h1>Dashboard</h1></main>',
    '/mock/other': '<header><button role="combobox" data-slot="select-trigger">ENG</button></header><main><label>Other Field</label><input></main>',
    '/mock/list': '<header><button role="combobox" data-slot="select-trigger">ENG</button></header><main><h1>Orders</h1><label>Order No</label><input><label>Customer</label><input><button>Search</button><table><thead><tr><th>Order No</th><th>Customer</th></tr></thead><tbody><tr><td>1</td><td>A</td></tr></tbody></table></main>',
  };
  const srv = http.createServer((q, s) => {
    const p = (q.url ?? '/').split('?')[0];
    if (p === '/submit') { hits.submit++; s.end('ok'); return; }
    if (p === '/login') hits.login++;
    const logged = /sid=1/.test(String(q.headers.cookie ?? ''));
    if ((p === '/' || p === '/mock/list') && !logged) { s.writeHead(302, { location: '/login' }); s.end(); return; }
    s.setHeader('content-type', 'text/html; charset=utf-8');
    s.end(p === '/' ? pages['/dashboard'] : pages[p] ?? '<h1>404</h1>');
  });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${(srv.address() as { port: number }).port}`, hits, close: () => srv.close() };
}

/** Chạy bộ thu nhãn thật (tsx) trong thư mục project tạm */
function runHarvestTool(dir: string, exe: string): Promise<{ code: number | null; out: string }> {
  return new Promise((resolve) => {
    const tsx = require.resolve('tsx/cli');
    const child = require('node:child_process').spawn(process.execPath, [tsx, path.join(__dirname, '..', 'tools', 'harvest-labels.ts'), '--merge', '--screen', 'Mock List'], {
      cwd: dir, env: { ...process.env, QA_PROJECT_DIR: dir, TEST_ENV: 'test', WB_TEST_CHROMIUM: exe, HARVEST_LOGIN_TIMEOUT_MS: '4000' },
    });
    let out = '';
    child.stdout.on('data', (b: Buffer) => { out += b; });
    child.stderr.on('data', (b: Buffer) => { out += b; });
    child.on('close', (code: number | null) => resolve({ code, out }));
  });
}

test('TC-WB-G31 thu nhãn khi máy chưa có phiên: tự đăng nhập 1 lần rồi thu; phiên hết hạn thì đăng nhập lại; sai mật khẩu thì dừng, không thử lại; Kiểm tra máy có nút Đăng nhập và lưu phiên', async (t) => {
  const exe = chromiumExe();
  if (exe === null) { t.skip('máy không có Chromium cho Playwright'); return; }
  const app = await mockApp();
  try {
    await inTmp(async (dir) => {
      const roles = JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')).roles as { userVar: string; passVar: string }[];
      const envLines = (pass: string) => [`BASE_URL=${app.url}`, ...roles.flatMap((r) => [`${r.userVar}=u`, `${r.passVar}=${pass}`])].join('\n') + '\n';
      fs.mkdirSync(path.join(dir, 'config'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'config', '.env.test'), envLines('dung'));
      fs.writeFileSync(path.join(dir, 'config', 'harvest.json'), JSON.stringify({ screens: [{ name: 'Mock List', url: '/mock/list', kind: 'search' }] }));
      fs.writeFileSync(path.join(dir, 'config', 'labels.json'), JSON.stringify({ version: 1, screens: {} }));
      const auth = path.join(dir, '.auth', 'test-ops.json');

      // Kiểm tra máy: có tài khoản, chưa có phiên → vàng, có nút đăng nhập, câu nói rõ thu nhãn cần đăng nhập
      const h = await checkMachine('test');
      const ops = h.items.find((x) => x.id === 'role-ops')!;
      assert.equal(ops.status, 'warn');
      assert.match(ops.fix ?? '', /Thu nhãn màn hình .* cần phiên đăng nhập/);
      assert.deepEqual(ops.action, { id: 'login-ops', label: 'Đăng nhập và lưu phiên' });
      assert.equal(roleSessions('test').find((x) => x.role === 'ops')!.session, 'chua-co');

      // 1) Chưa có phiên: tự đăng nhập một lần, lưu phiên, thu được nhãn
      const r1 = await runHarvestTool(dir, exe);
      assert.equal(r1.code, 0, r1.out);
      assert.match(r1.out, /Chưa có phiên đăng nhập: đăng nhập vai ops/);
      assert.ok(fs.existsSync(auth), 'đã lưu phiên .auth/test-ops.json');
      const lab = JSON.parse(fs.readFileSync(path.join(dir, 'config', 'labels.json'), 'utf8'));
      assert.ok((lab.screens['Mock List']?.elements ?? []).some((e: { name: string }) => e.name === 'Order No'), 'đã thu nhãn Order No');
      assert.equal(app.hits.submit, 1, 'chỉ bấm đăng nhập một lần');

      // 2) Phiên hết hạn (phiên lưu không còn cookie): mở "/" bị về /login → đăng nhập lại một lần
      fs.writeFileSync(auth, JSON.stringify({ cookies: [], origins: [] }));
      app.hits.submit = 0;
      const r2 = await runHarvestTool(dir, exe);
      assert.equal(r2.code, 0, r2.out);
      assert.match(r2.out, /Phiên đăng nhập đã hết hạn: đăng nhập vai ops/);
      assert.equal(app.hits.submit, 1);

      // 3) Sai mật khẩu, chưa có phiên: dừng, câu báo dễ hiểu, KHÔNG thử lại
      fs.rmSync(auth);
      fs.writeFileSync(path.join(dir, 'config', '.env.test'), envLines('sai'));
      app.hits.submit = 0;
      const r3 = await runHarvestTool(dir, exe);
      assert.equal(r3.code, 1, r3.out);
      assert.match(r3.out, /Không đăng nhập được vai ops/);
      assert.ok(!/sai\b/.test(r3.out.replace(/Kiểm tra|sai mật khẩu/g, '')), 'không in mật khẩu');
      assert.equal(app.hits.submit, 1, 'chỉ thử đăng nhập một lần');
      assert.match(explainHarvestError(r3.out), /Không đăng nhập được vai ops để thu nhãn: .*không thử lại/);

      // 4) Nút "Đăng nhập và lưu phiên" (startLogin) chạy lệnh đăng nhập; mật khẩu sai báo bằng lời thường
      process.env.TEST_ENV = 'test';
      const fake = () => { const { PassThrough } = require('node:stream'); const ee = new (require('node:events').EventEmitter)(); ee.stdout = new PassThrough(); ee.stderr = new PassThrough(); setTimeout(() => { ee.stdout.write('LỖI: Timeout 4000ms exceeded\n'); ee.emit('close', 1); }, 20); return ee; };
      assert.equal(startLogin('ops', fake as never).ok, true);
      for (let i = 0; i < 50 && loginStatus()?.status === 'running'; i++) await new Promise((r) => setTimeout(r, 20));
      assert.equal(loginStatus()!.status, 'failed');
      assert.match(loginStatus()!.error ?? '', /sai tên đăng nhập\/mật khẩu/);
      delete process.env.TEST_ENV;
    });
  } finally { app.close(); }
});

test('TC-WB-G33 thu nhãn chọn tất cả hoặc một số màn: chỉ màn đã chọn bị ghi lại nhãn, màn khác giữ nguyên; màn không thuộc module/chưa có đường dẫn bị từ chối; tiến độ theo số màn đã chọn', async (t) => {
  const exe = chromiumExe();
  if (exe === null) { t.skip('máy không có Chromium cho Playwright'); return; }
  const app = await mockApp();
  const prevEnv = { WB_TEST_CHROMIUM: process.env.WB_TEST_CHROMIUM, HARVEST_LOGIN_TIMEOUT_MS: process.env.HARVEST_LOGIN_TIMEOUT_MS, TEST_ENV: process.env.TEST_ENV };
  try {
    await inTmp(async (dir) => {
      const roles = JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')).roles as { userVar: string; passVar: string }[];
      fs.mkdirSync(path.join(dir, 'config'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'config', '.env.test'), [`BASE_URL=${app.url}`, ...roles.flatMap((r) => [`${r.userVar}=u`, `${r.passVar}=dung`])].join('\n') + '\n');
      fs.writeFileSync(path.join(dir, 'config', 'modules.json'), JSON.stringify({ version: 1, modules: [{ id: 'SHOP', name: 'Shop', role: 'ops', file: 'specs/modules/Shop.xlsx', screens: ['Mock Other'], planned: ['Mock List', 'Mock NoUrl'] }] }));
      fs.writeFileSync(path.join(dir, 'config', 'harvest.json'), JSON.stringify({ screens: [{ name: 'Mock List', url: '/mock/list', kind: 'search' }, { name: 'Mock Other', url: '/mock/other', kind: 'page' }] }));
      const other = { url: '/mock/other', elements: [{ name: 'Keep Me', component: 'input text' }] };
      fs.writeFileSync(path.join(dir, 'config', 'labels.json'), JSON.stringify({ version: 1, screens: { 'Mock Other': other } }, null, 2));
      process.env.WB_TEST_CHROMIUM = exe; process.env.HARVEST_LOGIN_TIMEOUT_MS = '4000'; process.env.TEST_ENV = 'test';

      // (b) từ chối bằng lời thường
      assert.match(String(startHarvest('SHOP', undefined, []).error), /Chưa chọn màn nào/);
      assert.match(String(startHarvest('SHOP', undefined, ['Partner Search']).error), /không thuộc Shop/);
      assert.match(String(startHarvest('SHOP', undefined, ['Mock NoUrl']).error), /chưa có đường dẫn/);

      // (a)(c)(d) chỉ thu "Mock List"
      const r = startHarvest('SHOP', undefined, ['Mock List']);
      assert.equal(r.ok, true, JSON.stringify(r));
      assert.deepEqual(harvestStatus()!.screens.map((x) => x.name), ['Mock List'], 'tiến độ tính theo số màn đã chọn (1/1)');
      for (let i = 0; i < 600 && harvestStatus()!.status === 'running'; i++) await new Promise((ok) => setTimeout(ok, 100));
      const j = harvestStatus()!;
      assert.equal(j.status, 'done', j.log.join('\n'));
      assert.match(j.log[0], /Thu thập nhãn 1 màn đã chọn: Mock List/);
      const lab = JSON.parse(fs.readFileSync(path.join(dir, 'config', 'labels.json'), 'utf8'));
      assert.deepEqual(lab.screens['Mock Other'], other, 'màn không chọn giữ nguyên từng nhãn');
      assert.ok((lab.screens['Mock List']?.elements ?? []).some((e: { name: string }) => e.name === 'Order No'), 'màn đã chọn có nhãn mới');
    });
  } finally {
    app.close();
    for (const [k, v] of Object.entries(prevEnv)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
});

// ---------- G-36: dải "có bản mới" khi lõi trên đĩa khác bản đang chạy; tab Đồng bộ không báo lỗi mạng khi chỉ xem nhanh ----------
import { versionState } from './api';
test('TC-WB-G36 Workbench biết đang chạy bản lõi cũ sau khi lấy bản mới; trang có dải nhắc mở lại; Đồng bộ xem nhanh không báo "không kiểm tra được GitHub"', () => {
  const pkg = path.join(__dirname, '..', 'package.json');
  const raw = fs.readFileSync(pkg, 'utf8');
  const v = versionState();
  assert.equal(v.stale, false);
  assert.equal(v.running, JSON.parse(raw).version);
  try {
    fs.writeFileSync(pkg, raw.replace(/"version": "[^"]+"/, '"version": "99.0.0"'));
    const s = versionState();
    assert.deepEqual([s.running, s.onDisk, s.stale], [v.running, '99.0.0', true]);
  } finally { fs.writeFileSync(pkg, raw); }
  const html = workbenchHtml();
  assert.ok(html.includes('id="ver-banner"') && html.includes("/api/qa/version"), 'trang có dải nhắc và hỏi phiên bản');
  assert.ok(html.includes('Chưa hỏi lại GitHub sau thao tác vừa rồi'), 'xem nhanh (không fetch) không nói là lỗi mạng');
});

// ---------- G-37: không kẹt trên bản gửi duyệt; nói rõ máy đang ở đâu; file không phải dữ liệu được giải thích ----------
import { describeWhere, reviewTime } from './sync';
test('TC-WB-G37 sau Đồng bộ lên: báo "bản gửi duyệt lúc …"; Lấy bản mới khi chưa gộp thì giữ thay đổi và lấy thêm main; đã gộp (merge hoặc squash) thì về bản chính; file chỉ đổi xuống dòng tự bỏ; file sửa thật thì nói rõ file nào và cách xử lý', () => inTmp(async (dir) => {
  assert.equal(reviewTime('wb/desktop-jrep4qd-20261213-0003'), '00:03 ngày 13/12');
  assert.match(describeWhere('main'), /bản chính/);
  const remote = path.join(dir, 'remote.git'); g(dir, 'init', '-q', '--bare', '-b', 'main', remote);
  const work = path.join(dir, 'w'); fs.mkdirSync(work); gitInit(work); g(work, 'config', 'core.autocrlf', 'false');
  fs.mkdirSync(path.join(work, 'qa')); fs.writeFileSync(path.join(work, 'qa', 'suites.json'), '[]');
  fs.writeFileSync(path.join(work, 'qa.js'), 'a\nb\n');
  g(work, 'add', '-A'); g(work, 'commit', '-qm', 'init'); g(work, 'remote', 'add', 'origin', remote); g(work, 'push', '-q', 'origin', 'main');
  // Máy thứ hai (Lead) để đẩy thay đổi lên main
  const lead = path.join(dir, 'lead'); g(dir, 'clone', '-q', remote, lead); g(lead, 'config', 'user.email', 'l@t'); g(lead, 'config', 'user.name', 'lead');
  process.chdir(work);

  // 1) Đồng bộ lên → máy ở bản gửi duyệt, câu nói rõ
  fs.writeFileSync('qa/suites.json', '[{"id":"SUITE-A"}]');
  const up = await syncUp('Thêm suite A', 'Trinh');
  assert.equal(up.ok, true, up.error ?? "");
  let st = await syncStatus(true);
  assert.equal(st.review?.merged, false);
  assert.match(st.where!, /bản gửi duyệt lúc \d\d:\d\d ngày \d\d\/\d\d, chưa về bản chính/);

  // 2) Chưa gộp: Lấy bản mới → vẫn ở wb/, giữ suite A, có thêm thay đổi mới của main
  fs.writeFileSync(path.join(lead, 'NEW.md'), 'x'); g(lead, 'add', '-A'); g(lead, 'commit', '-qm', 'lead'); g(lead, 'push', '-q', 'origin', 'main');
  let down = await syncDown();
  assert.equal(down.ok, true, down.error ?? "");
  assert.match(down.log.join(' '), /chưa được Lead QA gộp: máy vẫn ở bản gửi duyệt/);
  assert.match(g(work, 'rev-parse', '--abbrev-ref', 'HEAD'), /^wb\//);
  assert.ok(fs.existsSync('NEW.md') && fs.readFileSync('qa/suites.json', 'utf8').includes('SUITE-A'));

  // 3) Lead gộp bản gửi duyệt (squash) → Lấy bản mới đưa máy về main
  g(lead, 'pull', '-q', 'origin', 'main'); g(lead, 'fetch', '-q', 'origin', up.branch!);
  g(lead, 'merge', '--squash', `origin/${up.branch}`); g(lead, 'commit', '-qm', 'squash wb'); g(lead, 'push', '-q', 'origin', 'main');
  st = await syncStatus(true);
  assert.equal(st.review?.merged, true, 'squash cũng nhận ra đã gộp');
  assert.match(st.where!, /đã được Lead QA gộp vào bản chính/);

  // 4) File không phải dữ liệu: chỉ đổi xuống dòng → tự bỏ; sửa thật → dừng, nói rõ file và cách xử lý
  fs.writeFileSync('qa.js', 'a\r\nb\r\n');
  fs.writeFileSync('server.ts', '//moi');
  g(work, 'add', 'server.ts'); g(work, 'commit', '-qm', 'tmp'); g(work, 'reset', '-q', '--soft', 'HEAD~1'); g(work, 'reset', '-q');
  st = await syncStatus(false);
  assert.deepEqual(st.eolOnly, ['qa.js']);
  down = await syncDown();
  assert.equal(down.ok, false);
  assert.match(down.error!, /file không phải testcase bị sửa: server\.ts.*Discard changes/);
  assert.match(down.log.join(' '), /chỉ khác ký tự xuống dòng .*qa\.js/);
  assert.equal(fs.readFileSync('qa.js', 'utf8'), 'a\nb\n', 'đã bỏ thay đổi xuống dòng');
  fs.rmSync('server.ts');
  down = await syncDown();
  assert.equal(down.ok, true, down.error ?? "");
  assert.equal(g(work, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main', 'đã về bản chính');
  assert.match(down.log.join(' '), /đã được gộp vào bản chính: đã đưa máy về bản chính/);
  assert.match(down.where!, /Máy đang ở bản chính/);
  assert.ok(fs.readFileSync('qa/suites.json', 'utf8').includes('SUITE-A'), 'thay đổi đã nằm trong main');
}));

test('TC-WB-G37b (Q-GATE J13 Windows) bấm "Kiểm tra lại" rồi bấm ngay "Lấy bản mới nhất" sau khi Lead đã gộp: hai lần lấy bản mới không giẫm nhau, máy về bản chính', () => inTmp(async (dir) => {
  const remote = path.join(dir, 'remote.git'); g(dir, 'init', '-q', '--bare', '-b', 'main', remote);
  const work = path.join(dir, 'w'); fs.mkdirSync(work); gitInit(work); g(work, 'config', 'core.autocrlf', 'false');
  fs.mkdirSync(path.join(work, 'qa')); fs.writeFileSync(path.join(work, 'qa', 'suites.json'), '[]');
  g(work, 'add', '-A'); g(work, 'commit', '-qm', 'init'); g(work, 'remote', 'add', 'origin', remote); g(work, 'push', '-q', 'origin', 'main');
  const lead = path.join(dir, 'lead'); g(dir, 'clone', '-q', remote, lead); g(lead, 'config', 'user.email', 'l@t'); g(lead, 'config', 'user.name', 'lead');
  process.chdir(work);
  // Giả lập git trên Windows: lệnh fetch chạy lâu và giữ khóa; fetch thứ hai chạy chồng thì hỏng (như khóa file của Windows)
  const realGit = execFileSync(process.platform === 'win32' ? 'where' : 'which', ['git'], { encoding: 'utf8' }).split(/\r?\n/)[0].trim();
  const prevPath = process.env.PATH;
  if (process.platform !== 'win32') {
    const bin = path.join(dir, 'bin'); fs.mkdirSync(bin);
    const lock = path.join(dir, 'fetch.lock');
    fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh
if [ "$1" = "fetch" ]; then
  if ! mkdir "${lock}" 2>/dev/null; then echo "fatal: Unable to create FETCH_HEAD.lock: File exists" >&2; exit 128; fi
  sleep 0.6; "${realGit}" "$@"; rc=$?; rmdir "${lock}"; exit $rc
fi
exec "${realGit}" "$@"
`, { mode: 0o755 });
    process.env.PATH = bin + path.delimiter + prevPath;
  }
  try {
  for (let i = 1; i <= 3; i++) {
    fs.writeFileSync('qa/suites.json', `[{"id":"SUITE-${i}"}]`);
    const up = await syncUp('Thêm suite ' + i, 'Lan' + i);
    assert.equal(up.ok, true, up.error ?? '');
    g(lead, 'pull', '-q', 'origin', 'main'); g(lead, 'fetch', '-q', 'origin', up.branch!);
    g(lead, 'merge', '--no-ff', '-q', '-m', 'Merge ' + up.branch, `origin/${up.branch}`); g(lead, 'push', '-q', 'origin', 'main');
    // Như người dùng: trang Đồng bộ đang "Kiểm tra lại" (có lấy bản mới) thì bấm "Lấy bản mới nhất"
    const [, down] = await Promise.all([syncStatus(true), new Promise((r) => setTimeout(r, 150)).then(() => syncDown())]);
    assert.equal(down.ok, true, down.error ?? '');
    assert.equal(g(work, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main', `lần ${i}: đã về bản chính (${down.log.join(' | ')})`);
    assert.equal(g(work, 'rev-parse', 'HEAD'), g(remote, 'rev-parse', 'main'));
  }
  } finally { process.env.PATH = prevPath; }
}));

test('TC-WB-G44a luật file của Đồng bộ: project.json, README, .env.example là dữ liệu; mọi .env khác, .auth/, .runner/ không bao giờ là dữ liệu; .env.example có giá trị thật thì bị phát hiện', async () => {
  const { isSecretPath, envExampleSecrets } = await import('./sync');
  for (const f of ['project.json', 'README.md', 'config/.env.example', 'config/harvest.json', 'config/labels.json', 'config/modules.json', 'qa/suites.json', 'specs/modules/A.xlsx'])
    assert.equal(isDataPath(f), true, f + ' là dữ liệu');
  for (const f of ['config/.env.test', 'config/.env.uat', 'config/.env', '.env', '.env.test', 'specs/.env.test', 'qa/.env', '.auth/test-user.json', 'specs/.auth/x.json', '.runner/workbench-settings.json', 'config/.ENV.TEST', '/projects/b/config/.env.test'])
    { assert.equal(isSecretPath(f), true, f + ' là file bí mật'); assert.equal(isDataPath(f), false, f + ' không bao giờ đồng bộ'); }
  assert.equal(isSecretPath('config/.env.example'), false);
  assert.deepEqual(envExampleSecrets('# mẫu\nBASE_URL=https://x.test\nUI_LANG=en\nOPS_USER=\nOPS_PASS=\nAPI_KEY=<điền>\n'), []);
  assert.deepEqual(envExampleSecrets('OPS_USER=lan\nOPS_PASS="MatKhau 1"\nAPP_TOKEN=abc # cũ\nX_PIN=2468\nNOTE=ok\n'), ['OPS_USER', 'OPS_PASS', 'APP_TOKEN', 'X_PIN']);
});

test('TC-WB-G44b project mới tạo cạnh FMS: không chặn Lấy bản mới của FMS; mở project mới rồi Đồng bộ lên thì gửi project.json, README, .env.example, harvest.json (G-28), KHÔNG gửi .env.test/.auth/.runner; .env.example có mật khẩu thật thì chặn, không gửi gì', () => inTmp(async (dir) => {
  const remote = path.join(dir, 'remote.git'); g(dir, 'init', '-q', '--bare', '-b', 'main', remote);
  const work = path.join(dir, 'w'); fs.mkdirSync(work); gitInit(work); g(work, 'config', 'core.autocrlf', 'false');
  const a = path.join(work, 'projects', 'fms'), b = path.join(work, 'projects', 'demo2');
  fs.mkdirSync(path.join(a, 'qa'), { recursive: true }); fs.writeFileSync(path.join(a, 'project.json'), '{"name":"fms"}'); fs.writeFileSync(path.join(a, 'qa', 'suites.json'), '[]');
  g(work, 'add', '-A'); g(work, 'commit', '-qm', 'init'); g(work, 'remote', 'add', 'origin', remote); g(work, 'push', '-q', 'origin', 'main');
  const lead = path.join(dir, 'lead'); g(dir, 'clone', '-q', remote, lead); g(lead, 'config', 'user.email', 'l@t'); g(lead, 'config', 'user.name', 'lead');
  // Project mới trên máy (như trang 1.1 tạo), kèm file bí mật; repo giả KHÔNG có .gitignore để luật chặn tự đứng được
  const put = (f: string, c: string) => { fs.mkdirSync(path.dirname(path.join(b, f)), { recursive: true }); fs.writeFileSync(path.join(b, f), c); };
  put('project.json', '{"name":"demo2"}'); put('README.md', '# Demo 2'); put('config/.env.example', 'DEMO2_USER=\nDEMO2_PASS=\n');
  put('config/harvest.json', '{"screens":[]}'); put('config/modules.json', '{}'); put('qa/suites.json', '[{"id":"S1"}]');
  put('config/.env.test', 'DEMO2_USER=lan\nDEMO2_PASS=bimat\n'); put('.auth/test-user.json', '{}'); put('.runner/workbench-settings.json', '{}');
  const prevDir = process.env.QA_PROJECT_DIR;
  try {
    // 1) Đang mở FMS: file của demo2 không phải "file lạ" của FMS, Lấy bản mới vẫn được
    process.env.QA_PROJECT_DIR = a; process.chdir(a);
    let st = await syncStatus(false);
    assert.deepEqual(st.otherChanges, [], 'file project khác không chặn');
    assert.deepEqual(st.dataChanges, []);
    assert.equal(st.otherProjects?.[0]?.name, 'demo2');
    assert.ok(!st.otherProjects![0].files.some((f) => /\.env\.test|\.auth|\.runner/.test(f)), 'danh sách không nêu file bí mật');
    fs.writeFileSync(path.join(lead, 'NEW.md'), 'x'); g(lead, 'add', '-A'); g(lead, 'commit', '-qm', 'lead'); g(lead, 'push', '-q', 'origin', 'main');
    const down = await syncDown();
    assert.equal(down.ok, true, down.error ?? '');
    assert.ok(fs.existsSync(path.join(work, 'NEW.md')), 'đã lấy bản mới');
    // 2) Mở demo2: Đồng bộ lên gửi đủ khung project, không gửi file bí mật
    process.env.QA_PROJECT_DIR = b; process.chdir(b);
    st = await syncStatus(false);
    for (const f of ['project.json', 'README.md', 'config/.env.example', 'config/harvest.json', 'config/modules.json', 'qa/suites.json']) assert.ok(st.dataChanges.includes(f), 'gửi ' + f);
    assert.ok(!st.dataChanges.some((f) => /\.env\.test|\.auth|\.runner/.test(f)));
    // .env.example lỡ có mật khẩu thật: chặn, không tạo nhánh, không gửi gì
    put('config/.env.example', 'DEMO2_USER=\nDEMO2_PASS=bimat\n');
    let up = await syncUp('Thêm project demo2', 'Lead');
    assert.equal(up.ok, false);
    assert.match(up.error!, /\.env\.example đang có giá trị thật ở DEMO2_PASS/);
    assert.equal(g(work, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main', 'không tạo nhánh khi bị chặn');
    put('config/.env.example', 'DEMO2_USER=\nDEMO2_PASS=\n');
    up = await syncUp('Thêm project demo2', 'Lead');
    assert.equal(up.ok, true, up.error ?? '');
    const sent = g(remote, 'ls-tree', '-r', '--name-only', up.branch!).split('\n');
    for (const f of ['project.json', 'README.md', 'config/.env.example', 'config/harvest.json', 'qa/suites.json']) assert.ok(sent.includes('projects/demo2/' + f), 'trên GitHub có ' + f);
    assert.deepEqual(sent.filter((f) => /\.env\.test|\/\.auth\/|\/\.runner\//.test(f)), [], 'không file bí mật nào lên GitHub');
    // Workbench chạy trong projects/<tên>/: vừa gửi xong thì CHƯA được gộp (trước đây báo nhầm "đã được gộp" vì đường dẫn tính sai gốc)
    st = await syncStatus(false);
    assert.equal(st.review?.merged, false, 'vừa gửi, Lead chưa gộp');
    assert.match(st.where!, /chưa về bản chính \(chờ Lead QA gộp\)/);
    g(lead, 'pull', '-q', 'origin', 'main'); g(lead, 'fetch', '-q', 'origin', up.branch!);
    g(lead, 'merge', '--squash', `origin/${up.branch}`); g(lead, 'commit', '-qm', 'squash'); g(lead, 'push', '-q', 'origin', 'main');
    st = await syncStatus(true);
    assert.equal(st.review?.merged, true, 'Lead gộp (squash) thì nhận ra đã gộp');
  } finally { if (prevDir === undefined) delete process.env.QA_PROJECT_DIR; else process.env.QA_PROJECT_DIR = prevDir; }
}));

// ---------- G-42 + G-41 + G-40: đăng nhập theo đúng đường người dùng bấm ----------
test('TC-WB-G42 nút "Đăng nhập lại" trên Workbench → API → tiến trình con login-role.ts, project.json có path tương đối "/login": đăng nhập được, lưu phiên; sai mật khẩu thì dòng vai đỏ và câu báo không bị ghi đè (G-41); vai có phiên vẫn có nút Đăng nhập lại (G-40)', { timeout: 180_000 }, async (t) => {
  const exe = chromiumExe();
  if (exe === null) { t.skip('máy không có Chromium cho Playwright'); return; }
  const http = await import('node:http');
  // Trang giả lập: /login (Email, Password, Sign in) → /home nếu đúng mật khẩu, sai thì ở lại /login và báo lỗi
  const app = http.createServer((q, s) => {
    s.setHeader('content-type', 'text/html; charset=utf-8');
    const u = new URL(q.url ?? '/', 'http://x');
    if (u.pathname === '/login') return s.end('<label>Email <input id="u"></label><label>Password <input id="p" type="password"></label><button onclick="if(p.value===\'dung-mk\')location.href=\'/home\';else document.body.insertAdjacentHTML(\'beforeend\',\'<b>Sai mật khẩu</b>\')">Sign in</button>');
    if (u.pathname === '/home') return s.end('<h1>Welcome</h1>');
    s.statusCode = 404; s.end('');
  });
  await new Promise<void>((r) => app.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(app.address() as { port: number }).port}`;
  const prev = { QA_PROJECT_DIR: process.env.QA_PROJECT_DIR, WB_TEST_CHROMIUM: process.env.WB_TEST_CHROMIUM, TEST_ENV: process.env.TEST_ENV, BASE_URL: process.env.BASE_URL, cwd: process.cwd() };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-g42-'));
  let wb: import('node:http').Server | undefined;
  try {
    fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify({ ...baseCfg(), environments: { test: { baseUrl: base } }, login: { path: '/login', username: { label: 'Email' }, password: { label: 'Password' }, submit: { role: 'button', name: 'Sign in' }, successUrl: '/home', successVisible: { role: 'heading', name: 'Welcome' } } }));
    fs.mkdirSync(path.join(dir, 'config'));
    fs.writeFileSync(path.join(dir, 'config', '.env.test'), 'APP_USER=lan@test.local\nAPP_PASS=sai-mk\n');
    process.env.QA_PROJECT_DIR = dir; process.env.TEST_ENV = 'test'; delete process.env.BASE_URL; process.chdir(dir);
    if (exe) process.env.WB_TEST_CHROMIUM = exe;
    const { handleWorkbench } = await import('./api');
    wb = http.createServer(async (q, s) => { if (!(await handleWorkbench(q, s, new URL(q.url ?? '/', 'http://127.0.0.1')))) { s.statusCode = 404; s.end(); } });
    await new Promise<void>((r) => wb!.listen(0, '127.0.0.1', r));
    const wbUrl = `http://127.0.0.1:${(wb.address() as { port: number }).port}`;
    const H = { 'x-workbench': '1' };
    const waitLogin = async () => {
      for (let i = 0; i < 200; i++) {
        const j = await (await fetch(wbUrl + '/api/qa/health/login')).json() as { login: { status: string; error?: string } | null };
        if (j.login && j.login.status !== 'running') return j.login;
        await new Promise((r) => setTimeout(r, 150));
      }
      throw new Error('đăng nhập không xong');
    };
    // 1) Sai mật khẩu, bấm trên giao diện Kiểm tra máy: dòng vai đỏ, câu báo nằm ở ô riêng, Kiểm tra máy chạy lại không xóa câu báo
    const { chromium } = await import('@playwright/test');
    const b = await chromium.launch(exe ? { executablePath: exe } : {});
    try {
      const page = await b.newPage();
      await page.goto(wbUrl + '/workbench#health');
      await page.click('#t-health');
      const btn = page.locator('#h-body tr', { hasText: 'Người dùng' }).getByRole('button', { name: 'Đăng nhập và lưu phiên' });
      await btn.click();
      await page.locator('#h-loginmsg .msg.err').waitFor({ timeout: 60_000 });
      await page.waitForFunction(() => /mục đỏ|sẵn sàng|chưa có phiên/.test(document.getElementById('h-msg')!.textContent ?? ''), null, { timeout: 30_000 });
      assert.match((await page.locator('#h-loginmsg').textContent()) ?? '', /Người dùng: .*(Đăng nhập không thành công|sai tên đăng nhập\/mật khẩu)/, 'câu báo vẫn còn sau khi Kiểm tra máy chạy lại (G-41)');
      const row = page.locator('#h-body tr', { hasText: 'Người dùng' });
      assert.match((await row.textContent()) ?? '', /🔴/, 'dòng vai đỏ');
      assert.match((await row.textContent()) ?? '', /không thành công/);
    } finally { await b.close(); }
    assert.ok(!fs.existsSync(path.join(dir, '.auth', 'test-user.json')), 'sai mật khẩu thì không lưu phiên');
    // 2) Sửa mật khẩu, bấm qua API (đúng route nút gọi): đăng nhập được, có phiên, dòng vai hết đỏ và vẫn có nút Đăng nhập lại (G-40)
    fs.writeFileSync(path.join(dir, 'config', '.env.test'), 'APP_USER=lan@test.local\nAPP_PASS=dung-mk\n');
    const start = await (await fetch(wbUrl + '/api/qa/health/login-user', { method: 'POST', headers: H })).json() as { ok: boolean };
    assert.equal(start.ok, true);
    const done = await waitLogin();
    assert.equal(done.status, 'done', done.error ?? '');
    assert.ok(fs.existsSync(path.join(dir, '.auth', 'test-user.json')), 'đã lưu phiên');
    const items = (await checkMachine('test')).items;
    const role = items.find((x) => x.id === 'role-user')!;
    assert.equal(role.status, 'ok');
    assert.deepEqual(role.action, { id: 'login-user', label: 'Đăng nhập lại' }, 'phiên còn hạn vẫn có nút Đăng nhập lại');
    // 3) G-40 lịch sử: mỗi lần bấm ghi "Bấm đăng nhập lại", kết quả ghi thành công / không thành công; không lộ mật khẩu
    const { readAudit } = await import('./audit');
    const hist = readAudit('env', 20).map((e) => e.action + ' ' + (e.detail ?? '')).reverse();
    assert.equal(hist.filter((x) => /^Bấm đăng nhập lại vai Người dùng/.test(x)).length, 2, hist.join(' | '));
    assert.ok(hist.some((x) => /Người dùng: không thành công/.test(x)), hist.join(' | '));
    assert.ok(hist.some((x) => /Người dùng: thành công, đã lưu phiên/.test(x)), hist.join(' | '));
    const raw = fs.readFileSync(path.join(dir, '.runner', 'audit.jsonl'), 'utf8');
    assert.ok(!/dung-mk/.test(raw) && !/sai-mk/.test(raw), 'lịch sử không chứa mật khẩu');
  } finally {
    wb?.close(); app.close();
    process.chdir(prev.cwd);
    for (const k of ['QA_PROJECT_DIR', 'WB_TEST_CHROMIUM', 'TEST_ENV', 'BASE_URL'] as const) { if (prev[k] === undefined) delete process.env[k]; else process.env[k] = prev[k]; }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('TC-WB-G42b ConfiguredLogin ghép địa chỉ trang đăng nhập với baseUrl; path tuyệt đối giữ nguyên; trang không có baseURL báo câu thường thay cho "invalid URL"', async (t) => {
  const { ConfiguredLogin } = await import('../pages/login');
  await inTmp(async (dir) => {
    fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(baseCfg()));
    const fake = { goto: async (u: string) => { if (!/^https?:/.test(u)) throw new Error('page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL'); } } as never;
    assert.equal(new ConfiguredLogin(fake, 'https://app.test').loginUrl(), 'https://app.test/login');
    assert.equal(new ConfiguredLogin(fake, 'https://app.test/').loginUrl(), 'https://app.test/login');
    assert.equal(new ConfiguredLogin(fake).loginUrl(), '/login');
    await assert.rejects(new ConfiguredLogin(fake).goto(), /Chưa có địa chỉ môi trường để mở trang đăng nhập "\/login"/);
    await new ConfiguredLogin(fake, 'https://app.test').goto();
  });
  void t;
});
