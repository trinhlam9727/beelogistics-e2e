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
