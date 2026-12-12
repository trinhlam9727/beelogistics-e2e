import * as fs from 'node:fs';
import * as path from 'node:path';
import dotenv from 'dotenv';
import { coreRoot, projectRoot } from '../paths';
import { loadProject, validateProject, type ProjectConfig } from '../project';
import { readRunLock, describeLock } from '../runner/run-lock';
import { getEnvName } from './mode';
import { loginBusy, resetLoginJob } from './session';
import { runBusy, resetRunState } from './run';
import { harvestStatus } from './tc-module';
import { startLocalApp } from '../tools/local-app';

/**
 * U.15.4 + S.5 – trang 1.1 Project: liệt kê project cùng thư mục projects/, đổi project ngay trên Workbench (không cài lại,
 * không khởi động lại), tạo project mới từ khung core/templates/project.
 *
 * Mỗi project giữ riêng: cấu hình, testcase, kết quả (results/), khóa chạy, PIN, chế độ, môi trường đang chọn, phiên đăng nhập
 * (.runner/ và .auth/ nằm trong thư mục project). Project chọn lần cuối được nhớ ở projects/.runner/workbench-project.json
 * để mở Workbench lần sau vào đúng project đó.
 */
export interface ProjectInfo { name: string; title: string; current: boolean; envs: number; roles: number; modules: number; problems: string[] }

/** Thư mục projects/ chứa project đang mở; null khi project không nằm trong projects/ (chạy một project lẻ) */
export function projectsParent(cur = projectRoot()): string | null {
  const parent = path.dirname(cur);
  return path.basename(parent) === 'projects' ? parent : null;
}

function readCfg(dir: string): ProjectConfig | null {
  try { return loadProject(dir); } catch { return null; }
}

export function listProjects(): { current: string; canSwitch: boolean; projects: ProjectInfo[] } {
  const cur = projectRoot();
  const parent = projectsParent(cur);
  const dirs = parent
    ? fs.readdirSync(parent, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(parent, d.name, 'project.json'))).map((d) => path.join(parent, d.name))
    : [cur];
  if (!dirs.includes(cur)) dirs.unshift(cur);
  const projects = dirs.map((dir) => {
    const p = readCfg(dir);
    let modules = 0;
    try { modules = JSON.parse(fs.readFileSync(path.join(dir, 'config', 'modules.json'), 'utf8')).modules?.length ?? 0; } catch { /* chưa có modules.json */ }
    const problems = p ? validateProject(p) : ['project.json hỏng hoặc thiếu mục bắt buộc'];
    return { name: p?.name ?? path.basename(dir), title: p?.title ?? path.basename(dir), current: dir === cur, envs: Object.keys(p?.environments ?? {}).length, roles: (p?.roles ?? []).length, modules, problems };
  });
  return { current: projects.find((x) => x.current)?.name ?? '', canSwitch: Boolean(parent) && projects.length > 1, projects };
}

const rememberFile = (parent: string) => path.join(parent, '.runner', 'workbench-project.json');

/** Lúc mở Workbench: project chọn lần cuối trong cùng thư mục projects/ (nếu còn và hợp lệ), không có thì null */
export function rememberedProject(cur = projectRoot()): string | null {
  const parent = projectsParent(cur);
  if (!parent) return null;
  try {
    const name = String(JSON.parse(fs.readFileSync(rememberFile(parent), 'utf8')).name ?? '');
    const dir = path.join(parent, name);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || !fs.existsSync(path.join(dir, 'project.json'))) return null;
    const cfg = readCfg(dir);
    return cfg && !validateProject(cfg).length ? dir : null;
  } catch { return null; }
}
function remember(parent: string, name: string) {
  try { fs.mkdirSync(path.dirname(rememberFile(parent)), { recursive: true }); fs.writeFileSync(rememberFile(parent), JSON.stringify({ name, at: new Date().toISOString() }, null, 2) + '\n', 'utf8'); } catch { /* chỉ là ghi nhớ, không chặn */ }
}

/** Việc đang chạy làm đổi project không an toàn: lượt chạy, đăng nhập, thu nhãn, hoặc tiến trình khác giữ khóa chạy */
export function busyReason(): string | null {
  if (runBusy()) return 'Đang chạy test';
  if (loginBusy()) return 'Đang đăng nhập';
  if (harvestStatus()?.status === 'running') return 'Đang thu nhãn màn hình';
  const lock = readRunLock();
  if (lock) return describeLock(lock);
  return null;
}

const envFileOf = (dir: string, envName: string) => path.join(dir, 'config', `.env.${envName}`);
const parseEnv = (f: string): Record<string, string> => (fs.existsSync(f) ? dotenv.parse(fs.readFileSync(f)) : {});
/** Môi trường dùng cho project vừa mở: môi trường chọn lần cuối ở project đó, không có thì "test", không có "test" thì môi trường đầu tiên */
function envFor(dir: string, cfg: ProjectConfig): string {
  const ids = Object.keys(cfg.environments ?? {});
  let saved = '';
  try { saved = String(JSON.parse(fs.readFileSync(path.join(dir, '.runner', 'workbench-settings.json'), 'utf8')).env ?? ''); } catch { /* chưa chọn lần nào */ }
  if (saved && ids.includes(saved)) return saved;
  return ids.includes('test') || !ids.length ? 'test' : ids[0];
}

const startedApps = new Set<string>();

/**
 * S.5: đổi project đang mở. Không cài lại, không khởi động lại Workbench:
 * gỡ biến của file .env project cũ khỏi tiến trình, chuyển thư mục làm việc, nạp .env của project mới, quên trạng thái
 * đăng nhập/lượt chạy của project cũ, bật web mẫu nếu project có localApp, ghi nhớ lựa chọn.
 */
export async function switchProject(name: string): Promise<{ ok: boolean; error?: string; project?: { name: string; title: string; env: string } }> {
  const cur = projectRoot();
  const parent = projectsParent(cur);
  if (!parent) return { ok: false, error: 'Project này không nằm trong thư mục projects/ nên không có project khác để chọn' };
  if (!/^[a-z0-9][a-z0-9-]*$/.test(String(name ?? ''))) return { ok: false, error: 'Tên project không hợp lệ' };
  const dir = path.join(parent, name);
  if (!fs.existsSync(path.join(dir, 'project.json'))) return { ok: false, error: `Không có project "${name}" trên máy này` };
  const cfg = readCfg(dir);
  const problems = cfg ? validateProject(cfg) : ['project.json hỏng'];
  if (!cfg || problems.length) return { ok: false, error: `Project "${name}" chưa mở được vì cấu hình còn lỗi: ${problems.join('; ')}` };
  if (dir === cur) return { ok: true, project: { name: cfg.name, title: cfg.title, env: getEnvName() } };
  const busy = busyReason();
  if (busy) return { ok: false, error: `${busy}: đợi xong (hoặc bấm Dừng) rồi mới đổi project` };

  // Gỡ biến của project cũ (chỉ biến còn đúng giá trị file cũ, biến người dùng đặt khi chạy lệnh thì giữ)
  for (const [k, v] of Object.entries(parseEnv(envFileOf(cur, getEnvName())))) if (process.env[k] === v) delete process.env[k];
  process.env.QA_PROJECT_DIR = dir;
  process.chdir(dir);
  const envName = envFor(dir, cfg);
  process.env.TEST_ENV = envName;
  for (const [k, v] of Object.entries(parseEnv(envFileOf(dir, envName)))) process.env[k] = v;
  resetLoginJob(); resetRunState();
  remember(parent, cfg.name);
  if (cfg.localApp && !startedApps.has(dir)) {
    startedApps.add(dir);
    startLocalApp(dir).catch(() => { /* cổng đã có web chạy sẵn: dùng luôn */ });
  }
  return { ok: true, project: { name: cfg.name, title: cfg.title, env: envName } };
}

export interface NewProjectInput { name?: string; title?: string; baseUrl?: string; loginPath?: string; userLabel?: string; passLabel?: string; submitName?: string }

/** Khung project mới nằm trong lõi (đi cùng gói @qa/core) */
export const templateDir = () => path.join(coreRoot(), 'templates', 'project');

/** S.5: tạo project mới cạnh project đang mở, từ khung core/templates/project. Không đổi project; người dùng bấm Mở sau. */
export function createProject(input: NewProjectInput): { ok: boolean; error?: string; name?: string } {
  const parent = projectsParent();
  if (!parent) return { ok: false, error: 'Project đang mở không nằm trong thư mục projects/ nên chưa tạo được project mới cạnh nó' };
  const name = String(input.name ?? '').trim().toLowerCase();
  const title = String(input.title ?? '').trim();
  const baseUrl = String(input.baseUrl ?? '').trim().replace(/\/+$/, '');
  if (!/^[a-z0-9][a-z0-9-]{1,30}$/.test(name)) return { ok: false, error: 'Mã project: 2–31 ký tự, chữ thường không dấu, số, gạch ngang (ví dụ ke-toan)' };
  if (!title) return { ok: false, error: 'Nhập tên hiển thị của project' };
  if (!/^https?:\/\/[^\s]+$/.test(baseUrl)) return { ok: false, error: 'Địa chỉ web môi trường test phải bắt đầu bằng http:// hoặc https://' };
  const dir = path.join(parent, name);
  if (fs.existsSync(dir)) return { ok: false, error: `Đã có thư mục project "${name}" trên máy này` };
  const varBase = name.toUpperCase().replace(/-/g, '_');
  const loginPath = String(input.loginPath ?? '').trim() || '/login';
  const cfg = JSON.parse(fs.readFileSync(path.join(templateDir(), 'project.json'), 'utf8')) as ProjectConfig & { login: Record<string, unknown> };
  cfg.name = name; cfg.title = title;
  cfg.environments = { test: { label: 'Môi trường test', baseUrl } };
  cfg.roles = cfg.roles.map((r) => ({ ...r, userVar: `${varBase}_USER`, passVar: `${varBase}_PASS` }));
  cfg.login = { ...cfg.login, path: loginPath.startsWith('/') ? loginPath : '/' + loginPath,
    username: { label: String(input.userLabel ?? '').trim() || 'Username' },
    password: { label: String(input.passLabel ?? '').trim() || 'Password' },
    submit: { role: 'button', name: String(input.submitName ?? '').trim() || 'Sign in' } };
  const problems = validateProject(cfg);
  if (problems.length) return { ok: false, error: problems.join('; ') };
  fs.cpSync(templateDir(), dir, { recursive: true });
  fs.mkdirSync(path.join(dir, 'specs', 'modules'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'config', '.env.example'), `# Tài khoản môi trường test của ${title}. Chép thành .env.test rồi điền (hoặc điền ở trang 1.4 Môi trường & tài khoản)\n${varBase}_USER=\n${varBase}_PASS=\n`, 'utf8');
  return { ok: true, name };
}
