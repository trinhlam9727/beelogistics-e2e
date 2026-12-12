/**
 * Test chuyển file cục bộ kiểu cũ (G-29, PR A): chạy thử không đổi gì, sao lưu đúng mục sẽ chuyển,
 * Kiểm tra máy báo file kiểu cũ còn ở gốc repo bằng lời thường.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { migrateLayout, legacyLeftovers } from './migrate-layout';
import { checkMachine } from '../workbench/health';

function world() {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'mig-core-'));
  const proj = path.join(repo, 'projects', 'p1');
  fs.mkdirSync(path.join(proj, 'config'), { recursive: true });
  fs.writeFileSync(path.join(proj, 'project.json'), JSON.stringify({ name: 'p1', roles: [{ id: 'user', label: 'Người dùng', userVar: 'APP_USER', passVar: 'APP_PASS', required: true }] }));
  fs.mkdirSync(path.join(repo, 'config')); fs.writeFileSync(path.join(repo, 'config', '.env.test'), 'BASE_URL=http://127.0.0.1:9\nAPP_PASS=bimat\n');
  fs.mkdirSync(path.join(repo, '.auth')); fs.writeFileSync(path.join(repo, '.auth', 'user.json'), '{}');
  fs.mkdirSync(path.join(repo, '.runner')); fs.writeFileSync(path.join(repo, '.runner', 'workbench-settings.json'), '{"pin":"h"}');
  return { repo, proj };
}
const tree = (d: string): string[] => fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(d, path.join(e.parentPath, e.name))).sort();

test('TC-CORE-S12 migrate-layout --dry-run không đổi gì; --backup chỉ sao lưu mục thật sự chuyển, không ghi đè chỗ mới', () => {
  const { repo, proj } = world();
  try {
    const before = tree(repo);
    const dry = migrateLayout(repo, 'p1', { dryRun: true });
    assert.deepEqual(dry.moved.sort(), ['.auth', '.runner', path.join('config', '.env.test')].sort());
    assert.equal(dry.dryRun, true);
    assert.deepEqual(tree(repo), before, 'chạy thử không đổi file nào');
    // chỗ mới đã có .env.test riêng: không ghi đè, không sao lưu mục đó
    fs.writeFileSync(path.join(proj, 'config', '.env.test'), 'BASE_URL=moi\n');
    const bk = path.join(repo + '-sao-luu');
    const r = migrateLayout(repo, 'p1', { backupDir: bk });
    assert.deepEqual(r.moved.sort(), ['.auth', '.runner'].sort());
    assert.deepEqual(r.kept, [path.join('config', '.env.test')]);
    assert.equal(r.backup, bk);
    assert.deepEqual(tree(bk), [path.join('.auth', 'user.json'), path.join('.runner', 'workbench-settings.json')].sort());
    assert.equal(fs.readFileSync(path.join(proj, 'config', '.env.test'), 'utf8'), 'BASE_URL=moi\n', 'bản ở chỗ mới giữ nguyên');
    assert.match(fs.readFileSync(path.join(repo, 'config', '.env.test'), 'utf8'), /bimat/, 'bản cũ còn ở gốc, không xoá');
    // chạy lại: không còn gì chuyển → không tạo thư mục sao lưu mới
    const bk2 = repo + '-sao-luu-2';
    const r2 = migrateLayout(repo, 'p1', { backupDir: bk2 });
    assert.deepEqual(r2.moved, []); assert.equal(r2.backup, undefined); assert.ok(!fs.existsSync(bk2));
    fs.rmSync(bk, { recursive: true, force: true });
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
});

test('TC-CORE-S13 Kiểm tra máy báo file kiểu cũ còn ở gốc repo (sẽ tự chuyển / bị trùng / đã sạch)', async () => {
  const { repo, proj } = world();
  const prev = process.cwd();
  const prevEnv = process.env.QA_PROJECT_DIR;
  process.env.QA_PROJECT_DIR = proj;
  process.chdir(proj);
  try {
    const pick = async () => (await checkMachine('test')).items.filter((i) => i.id.startsWith('legacy'));
    let it = await pick();
    assert.equal(it.length, 1);
    assert.equal(it[0].status, 'warn');
    assert.match(it[0].detail, /config\/\.env\.test, \.auth, \.runner/);
    assert.match(it[0].fix ?? '', /mo-workbench\.bat/);
    // .env.test có ở cả hai chỗ
    fs.writeFileSync(path.join(proj, 'config', '.env.test'), 'BASE_URL=moi\n');
    it = await pick();
    const dup = it.find((i) => i.id === 'legacy-dup')!;
    assert.ok(dup, 'báo trùng');
    assert.match(dup.detail, /config\/\.env\.test có cả ở gốc repo và trong projects\/p1/);
    // dọn xong
    migrateLayout(repo, 'p1');
    fs.rmSync(path.join(repo, 'config'), { recursive: true, force: true });
    it = await pick();
    assert.deepEqual(it.map((i) => [i.id, i.status]), [['legacy', 'ok']]);
    assert.equal(legacyLeftovers(path.join(repo, 'khac')), null, 'ngoài projects/ thì không kiểm');
  } finally {
    process.chdir(prev);
    if (prevEnv === undefined) delete process.env.QA_PROJECT_DIR; else process.env.QA_PROJECT_DIR = prevEnv;
    fs.rmSync(repo, { recursive: true, force: true });
  }
});
