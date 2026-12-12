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

// ---------- Đợt 3: U.6 testcase theo module, U.7 câu tiếng Việt, U.8 catalog theo module ----------
import { loadCatalog } from '../runner/core/catalog';
import { expandAndValidate, loadFlows } from '../runner/core/steps';
import { readTestCases } from '../runner/excel/reader';
import { fromLine, toLine, type Sentence } from './sentences';
import { addFunction, addHarvestScreen, affectedTcs, buildTemplate, checkSentences, linesToSentences, nextTcId, promotePlanned, saveModuleCase, sheetNameFor, startHarvest, harvestStatus, TEMPLATES, unitReadiness, getUnit, unitsOverview } from './tc-module';
import { deleteCase, listCases, readAll } from './tc-store';
import { WORKBENCH_HTML } from './ui';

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
  const src = path.join(__dirname, '..');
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
  const ids = [...WORKBENCH_HTML.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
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
