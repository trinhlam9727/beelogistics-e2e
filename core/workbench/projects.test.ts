/**
 * S.5 – đổi project trên Workbench không cài lại (tiêu chí d của file 09), tạo project mới từ khung.
 * Chạy trên thư mục tạm projects/{alpha,beta,hong}: alpha chép từ bản chụp dữ liệu, beta tạo bằng createProject, hong có project.json lỗi.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const SNAP = path.join(__dirname, 'fixtures', 'fms-snapshot');

async function inProjects(fn: (root: string, alpha: string) => Promise<void>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-s5-'));
  const alpha = path.join(root, 'projects', 'alpha');
  fs.mkdirSync(path.dirname(alpha), { recursive: true });
  fs.cpSync(SNAP, alpha, { recursive: true });
  const cfg = JSON.parse(fs.readFileSync(path.join(alpha, 'project.json'), 'utf8'));
  cfg.name = 'alpha'; cfg.title = 'Dự án Alpha';
  fs.writeFileSync(path.join(alpha, 'project.json'), JSON.stringify(cfg));
  fs.mkdirSync(path.join(root, 'projects', 'hong'));
  fs.writeFileSync(path.join(root, 'projects', 'hong', 'project.json'), '{ "name": "hong", "title": "Hỏng", "roles": [] }');
  const prev = { cwd: process.cwd(), dir: process.env.QA_PROJECT_DIR, env: process.env.TEST_ENV };
  process.env.QA_PROJECT_DIR = alpha; process.chdir(alpha); process.env.TEST_ENV = 'test';
  try { await fn(root, alpha); } finally {
    process.chdir(prev.cwd);
    if (prev.dir === undefined) delete process.env.QA_PROJECT_DIR; else process.env.QA_PROJECT_DIR = prev.dir;
    if (prev.env === undefined) delete process.env.TEST_ENV; else process.env.TEST_ENV = prev.env;
    for (const k of ['ALPHA_ONLY', 'BETA_USER', 'BETA_PASS']) delete process.env[k];
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 40, retryDelay: 250 });
  }
}

test('TC-WB-S5-01 tạo project mới từ khung: kiểm đầu vào, khung hợp lệ (project.json, module mẫu, lint module, suite/plan rỗng), không ghi đè project có sẵn', async () => inProjects(async (root) => {
  const { createProject, templateDir } = await import('./projects');
  const { loadProject, validateProject } = await import('../project');
  assert.ok(fs.existsSync(path.join(templateDir(), 'project.json')), 'khung nằm trong lõi');
  assert.match(createProject({ name: 'Ke Toan', title: 'Kế toán', baseUrl: 'https://kt.test' }).error!, /Mã project/);
  assert.match(createProject({ name: 'beta', title: '', baseUrl: 'https://kt.test' }).error!, /tên hiển thị/);
  assert.match(createProject({ name: 'beta', title: 'Beta', baseUrl: 'kt.test' }).error!, /http/);
  assert.match(createProject({ name: 'alpha', title: 'Trùng', baseUrl: 'https://a.test' }).error!, /Đã có/);
  const r = createProject({ name: 'beta', title: 'Dự án Beta', baseUrl: 'https://beta.test/', loginPath: 'dang-nhap', submitName: 'Đăng nhập' });
  assert.equal(r.ok, true, r.error ?? '');
  const dir = path.join(root, 'projects', 'beta');
  const cfg = loadProject(dir);
  assert.deepEqual(validateProject(cfg), []);
  assert.equal(cfg.environments!.test.baseUrl, 'https://beta.test');
  assert.equal(cfg.login!.path, '/dang-nhap');
  assert.deepEqual(cfg.roles.map((x) => [x.userVar, x.passVar]), [['BETA_USER', 'BETA_PASS']]);
  assert.match(fs.readFileSync(path.join(dir, 'config', '.env.example'), 'utf8'), /BETA_USER=\nBETA_PASS=/);
  for (const f of ['config/modules.json', 'config/harvest.json', 'config/labels.json', 'qa/suites.json', 'qa/plans.json']) assert.ok(fs.existsSync(path.join(dir, f)), f);
  assert.ok(fs.statSync(path.join(dir, 'specs', 'modules')).isDirectory());
  // Khung mới qua được lint module và lint QA của lõi khi mở project đó
  const prev = process.env.QA_PROJECT_DIR; process.env.QA_PROJECT_DIR = dir;
  try {
    const { lintModules } = await import('./modules');
    assert.deepEqual(lintModules().filter((x) => x.level === 'error'), []);
  } finally { process.env.QA_PROJECT_DIR = prev; }
}));

test('TC-WB-S5-02 danh sách project: project đang mở, project khác, project cấu hình lỗi có lý do; đổi được khi có từ 2 project', async () => inProjects(async () => {
  const { createProject, listProjects } = await import('./projects');
  createProject({ name: 'beta', title: 'Dự án Beta', baseUrl: 'https://beta.test' });
  const l = listProjects();
  assert.equal(l.current, 'alpha');
  assert.equal(l.canSwitch, true);
  assert.deepEqual(l.projects.map((p) => [p.name, p.current]).sort(), [['alpha', true], ['beta', false], ['hong', false]]);
  assert.ok(l.projects.find((p) => p.name === 'hong')!.problems.length > 0, 'project lỗi có lý do');
  assert.deepEqual(l.projects.find((p) => p.name === 'beta')!.problems, []);
}));

test('TC-WB-S5-03 (tiêu chí d) đổi project không cài lại: thư mục làm việc, biến môi trường của project cũ gỡ ra, của project mới nạp vào; chế độ, PIN, môi trường riêng từng project; nhớ lựa chọn cho lần mở sau', async () => inProjects(async (root, alpha) => {
  const { createProject, switchProject, rememberedProject } = await import('./projects');
  const { projectRoot } = await import('../paths');
  const { setLeadPin, setMode, getMode, hasLeadPin, getEnvName } = await import('./mode');
  const { roleSessions } = await import('./session');
  createProject({ name: 'beta', title: 'Dự án Beta', baseUrl: 'https://beta.test' });
  const beta = path.join(root, 'projects', 'beta');
  fs.writeFileSync(path.join(alpha, 'config', '.env.test'), 'ALPHA_ONLY=1\n');
  process.env.ALPHA_ONLY = '1';
  fs.writeFileSync(path.join(beta, 'config', '.env.test'), 'BETA_USER=lan@beta\nBETA_PASS=mk-beta\n');
  setLeadPin('2468', undefined, 'Trinh'); assert.equal(setMode('nang-cao', '2468', 'Trinh').ok, true);

  assert.match((await switchProject('hong')).error!, /cấu hình còn lỗi/);
  assert.match((await switchProject('khong-co')).error!, /Không có project/);
  assert.match((await switchProject('../alpha')).error!, /không hợp lệ/);

  const r = await switchProject('beta');
  assert.equal(r.ok, true, r.error ?? '');
  assert.equal(projectRoot(), beta); assert.equal(process.cwd(), fs.realpathSync(beta));
  assert.equal(process.env.ALPHA_ONLY, undefined, 'biến của project cũ đã gỡ');
  assert.equal(process.env.BETA_USER, 'lan@beta', 'biến của project mới đã nạp');
  assert.equal(getEnvName(), 'test');
  assert.equal(getMode(), 'nguoi-moi', 'project mới có chế độ riêng'); assert.equal(hasLeadPin(), false, 'PIN riêng từng project');
  assert.deepEqual(roleSessions().map((x) => [x.role, x.hasAccount]), [['user', true]], 'tài khoản đọc từ project mới');
  assert.equal(rememberedProject(), beta, 'nhớ project chọn gần nhất');
  assert.equal(rememberedProject(alpha), beta, 'mở Workbench ở thư mục project khác vẫn về project chọn gần nhất');

  const back = await switchProject('alpha');
  assert.equal(back.ok, true);
  assert.equal(process.env.BETA_USER, undefined); assert.equal(process.env.ALPHA_ONLY, '1');
  assert.equal(getMode(), 'nang-cao', 'quay lại thì chế độ cũ còn nguyên'); assert.equal(hasLeadPin(), true);
}));

test('TC-WB-S5-04 không đổi project khi đang chạy test hoặc có tiến trình khác giữ khóa chạy', async () => inProjects(async (root, alpha) => {
  const { createProject, switchProject } = await import('./projects');
  const { acquireRunLock, releaseRunLock } = await import('../runner/run-lock');
  createProject({ name: 'beta', title: 'Dự án Beta', baseUrl: 'https://beta.test' });
  assert.equal(acquireRunLock('Chạy suite thử').ok, true);
  try {
    const r = await switchProject('beta');
    assert.equal(r.ok, false);
    assert.match(r.error!, /đợi xong/);
    assert.equal(process.cwd(), fs.realpathSync(alpha), 'vẫn ở project cũ');
  } finally { releaseRunLock(); }
  assert.equal((await switchProject('beta')).ok, true, 'hết khóa thì đổi được');
}));

test('TC-WB-S5-05 project lẻ (không nằm trong thư mục projects/): không có project khác để chọn, không tạo được project cạnh nó', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-s5-le-'));
  fs.cpSync(path.join(SNAP, 'project.json'), path.join(dir, 'project.json'));
  const prev = process.env.QA_PROJECT_DIR; process.env.QA_PROJECT_DIR = dir;
  try {
    const { listProjects, switchProject, createProject, rememberedProject } = await import('./projects');
    const l = listProjects();
    assert.equal(l.canSwitch, false); assert.equal(l.projects.length, 1);
    assert.match((await switchProject('x')).error!, /không nằm trong thư mục projects/);
    assert.match(createProject({ name: 'x1', title: 'X', baseUrl: 'https://x.test' }).error!, /không nằm trong thư mục projects/);
    assert.equal(rememberedProject(), null);
  } finally { if (prev === undefined) delete process.env.QA_PROJECT_DIR; else process.env.QA_PROJECT_DIR = prev; fs.rmSync(dir, { recursive: true, force: true, maxRetries: 40, retryDelay: 250 }); }
});
