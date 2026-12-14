import * as fs from 'node:fs';
import * as path from 'node:path';
import { projectRoot } from './paths';

/**
 * Cấu hình của một project (file project.json ở thư mục project). Lõi chỉ đọc thông tin riêng của project từ đây,
 * không gắn cứng tên ứng dụng, vai, tài khoản, trang đăng nhập hay ví dụ nghiệp vụ (file 09, S.2).
 */
export interface RoleCfg {
  /** Mã vai dùng trong Excel/modules.json và tên file phiên .auth/<môi trường>-<id>.json */
  id: string;
  /** Tên hiện trên Workbench, ví dụ "Kế toán" */
  label: string;
  /** Tên biến tài khoản trong config/.env.<môi trường> */
  userVar: string;
  passVar: string;
  nameVar?: string;
  /** Bắt buộc phải có để chạy test (thiếu thì báo đỏ ở Kiểm tra máy) */
  required?: boolean;
  /** Giá trị ghi ở cột Role của Excel cho vai này (mặc định = label) */
  excelRole?: string;
  /** false: không hiện ở Kiểm tra máy và form tài khoản (ví dụ tài khoản bị khóa chỉ dùng cho một testcase) */
  showInHealth?: boolean;
}

export interface LoginCfg {
  /** Đường dẫn trang đăng nhập, ví dụ /login */
  path: string;
  /** Ô tên đăng nhập, ô mật khẩu, nút đăng nhập: theo placeholder, nhãn hoặc selector CSS */
  username: LocatorCfg;
  password: LocatorCfg;
  submit: LocatorCfg;
  /** Dấu hiệu đã vào được: URL khớp mẫu và/hoặc thấy phần tử */
  successUrl?: string;
  successVisible?: LocatorCfg;
  /** Bước làm trước khi nhập tài khoản, ví dụ chọn ngôn ngữ giao diện */
  before?: LoginStep[];
  /** Bước kiểm tra sau khi vào được */
  after?: LoginStep[];
}

export interface LocatorCfg {
  placeholder?: string;
  label?: string;
  role?: string;
  name?: string;
  text?: string;
  css?: string;
  /** placeholder/name/text hiểu là biểu thức chính quy (không phân biệt hoa thường) */
  regex?: boolean;
  exact?: boolean;
  /** Tìm bên trong phần tử này */
  within?: LocatorCfg;
}

export interface LoginStep { click?: LocatorCfg; expectVisible?: LocatorCfg; message?: string }

/**
 * Giữ ngôn ngữ giao diện (ứng dụng lưu ngôn ngữ theo tài khoản và có thể bị người khác đổi):
 * trước mỗi màn, nếu nút chọn ngôn ngữ không hiện `current` thì bấm nút rồi chọn `option`.
 */
export interface LanguageGuardCfg { trigger: LocatorCfg; current: string; option: LocatorCfg; message?: string }

export interface ProjectConfig {
  /** Tên ngắn (thư mục), ví dụ crm */
  name: string;
  /** Tên hiện trên Workbench */
  title: string;
  /** Ngôn ngữ giao diện ứng dụng được test */
  uiLang?: string;
  locale?: string;
  /** Địa chỉ mặc định theo môi trường; BASE_URL trong .env vẫn được ưu tiên */
  environments?: Record<string, { baseUrl?: string; label?: string }>;
  roles: RoleCfg[];
  /** Vai mặc định cho testcase không ghi vai */
  defaultRole?: string;
  /** Giá trị gợi ý cho cột Role trong Excel */
  roleOptions?: string[];
  login?: LoginCfg;
  languageGuard?: LanguageGuardCfg;
  /** Ví dụ hiện dưới từng loại bước trên form (theo mã loại bước); không có thì dùng ví dụ chung của lõi */
  examples?: Record<string, string>;
  /** Gợi ý ô nhập trên Workbench (tên màn, module…) */
  placeholders?: Record<string, string>;
  /** Mã nhóm trong ID testcase → tên module (cho bản nháp bug của testcase cũ) */
  bugModules?: Record<string, string>;
  /** Log bug cho dashboard, tính từ thư mục project */
  bugLog?: string;
  /** Nguồn số liệu cho dashboard (độ phủ Auto) */
  dashboard?: {
    keywordFiles?: { suite: string; file: string }[];
    taggedSheets?: { suite: string; file: string; sheet: string; tagColumn?: string }[];
    autoColumnSheets?: { suite: string; file: string; sheet: string }[];
  };
  /** Mã nhóm trong ID testcase → tag module, cho file Excel cũ chưa khai trong modules.json */
  legacyModuleTags?: Record<string, string>;
  /** Mẫu ID testcase đổi dữ liệu dùng chung (gắn @state-change, chạy sau và lần lượt) */
  stateChangeIdPattern?: string;
  /** File testcase mặc định khi không chọn module */
  defaultTcFile?: string;
  /**
   * Nút/liên kết không đảo ngược được (Issue, Post, Huỷ chứng từ…), viết dạng biểu thức chính quy, không phân biệt hoa thường.
   * Testcase keyword có bấm một nút khớp mẫu sẽ bị bỏ qua (skip) nếu máy không đặt ALLOW_IRREVERSIBLE=1.
   * Không khai thì không chặn nút nào.
   */
  irreversibleButtons?: string[];
  /**
   * Web chạy ngay trên máy (thư mục trang tĩnh trong project), ví dụ project demo. Lõi tự bật khi chạy test
   * (Playwright webServer) hoặc bằng lệnh `qa app`. dir tính từ thư mục project.
   */
  localApp?: { dir: string; port: number };
}

const FILE = 'project.json';
let cache: { dir: string; mtime: number; cfg: ProjectConfig } | null = null;

const GENERIC: ProjectConfig = {
  name: 'project',
  title: 'Project',
  roles: [{ id: 'user', label: 'Người dùng', userVar: 'APP_USER', passVar: 'APP_PASS', required: true }],
};

/** Đọc project.json của thư mục project (mặc định thư mục đang chạy). Không có file thì dùng cấu hình chung tối thiểu. */
export function loadProject(dir = projectRoot()): ProjectConfig {
  const f = path.join(dir, FILE);
  let mtime = -1;
  try { mtime = fs.statSync(f).mtimeMs; } catch { /* không có file */ }
  if (cache && cache.dir === dir && cache.mtime === mtime) return cache.cfg;
  let cfg: ProjectConfig = GENERIC;
  if (mtime >= 0) {
    const raw = JSON.parse(fs.readFileSync(f, 'utf8')) as Partial<ProjectConfig>;
    cfg = { ...GENERIC, ...raw, roles: raw.roles?.length ? raw.roles : GENERIC.roles } as ProjectConfig;
  }
  cache = { dir, mtime, cfg };
  return cfg;
}

export function roleIds(p = loadProject()): string[] { return p.roles.map((r) => r.id); }
export function defaultRole(p = loadProject()): string { return p.defaultRole ?? p.roles[0]?.id ?? 'user'; }
export function roleLabel(id: string, p = loadProject()): string { return p.roles.find((r) => r.id === id)?.label ?? ''; }
/** Giá trị cột Role trong Excel cho vai (modules.json → form testcase) */
export function excelRole(id: string, p = loadProject()): string { const r = p.roles.find((x) => x.id === id); return r ? r.excelRole ?? r.label : ''; }
/** Giá trị gợi ý cho cột Role */
export function roleOptions(p = loadProject()): string[] { return p.roleOptions ?? p.roles.map((r) => r.excelRole ?? r.label); }
/** Vai hiện ở Kiểm tra máy */
export function healthRoles(p = loadProject()): RoleCfg[] { return p.roles.filter((r) => r.showInHealth !== false); }
/** Địa chỉ web mặc định của môi trường trong project.json (máy không cần đặt BASE_URL khi có) */
export function projectBaseUrl(envName = (process.env.TEST_ENV ?? 'test').toLowerCase(), p = loadProject()): string {
  return (p.environments?.[envName]?.baseUrl ?? '').trim();
}
/** Biến môi trường bắt buộc để chạy: BASE_URL (chỉ khi project.json không có địa chỉ cho môi trường này) + tài khoản các vai bắt buộc */
export function requiredEnvVars(p = loadProject(), envName = (process.env.TEST_ENV ?? 'test').toLowerCase()): string[] {
  return [...(projectBaseUrl(envName, p) ? [] : ['BASE_URL']), ...p.roles.filter((r) => r.required).flatMap((r) => [r.userVar, r.passVar])];
}
/** Mọi biến tài khoản mà project khai (để hiện có/không, không bao giờ hiện giá trị) */
export function accountEnvVars(p = loadProject()): string[] {
  return p.roles.flatMap((r) => [r.userVar, r.passVar, ...(r.nameVar ? [r.nameVar] : [])]);
}

/** Kiểm cấu hình project, trả danh sách lỗi bằng câu thường */
export function validateProject(p: ProjectConfig): string[] {
  const err: string[] = [];
  if (!/^[a-z0-9][a-z0-9-]*$/.test(p.name)) err.push(`name "${p.name}" chỉ dùng chữ thường, số, gạch ngang`);
  if (!p.title?.trim()) err.push('Thiếu title');
  const ids = new Set<string>();
  for (const r of p.roles) {
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(r.id)) err.push(`Vai "${r.id}": mã chỉ dùng chữ, số, gạch`);
    if (ids.has(r.id)) err.push(`Vai "${r.id}" khai hai lần`);
    ids.add(r.id);
    if (!/^[A-Z][A-Z0-9_]*$/.test(r.userVar) || !/^[A-Z][A-Z0-9_]*$/.test(r.passVar)) err.push(`Vai "${r.id}": userVar/passVar phải là tên biến viết hoa`);
  }
  if (!p.roles.some((r) => r.required)) err.push('Cần ít nhất một vai bắt buộc (required: true)');
  if (p.defaultRole && !ids.has(p.defaultRole)) err.push(`defaultRole "${p.defaultRole}" không có trong roles`);
  if (!p.roles.length) err.push('Chưa khai vai nào (roles)');
  if (p.login) {
    for (const k of ['username', 'password', 'submit'] as const) if (!p.login[k]) err.push(`Mục login thiếu "${k}" (ô hoặc nút cần bấm khi đăng nhập)`);
    if (p.login.path !== undefined && !p.login.path.startsWith('/')) err.push(`login.path "${p.login.path}" phải bắt đầu bằng /`);
  }
  const envs = Object.entries(p.environments ?? {});
  if (!envs.length) err.push('Chưa khai môi trường nào (environments), ví dụ "test": { "baseUrl": "https://..." }');
  else if (!envs.some(([, e]) => e.baseUrl)) err.push('Không môi trường nào có baseUrl: khai ít nhất một địa chỉ web (hoặc mỗi máy phải tự đặt BASE_URL trong config/.env.<môi trường>)');
  for (const [k, e] of envs) if (e.baseUrl && !/^https?:\/\//.test(e.baseUrl)) err.push(`Môi trường "${k}": baseUrl "${e.baseUrl}" phải bắt đầu bằng http:// hoặc https://`);
  for (const x of p.irreversibleButtons ?? []) { try { new RegExp(x, 'i'); } catch { err.push(`irreversibleButtons: mẫu "${x}" viết sai`); } }
  if (p.localApp) {
    if (!p.localApp.dir?.trim()) err.push('localApp thiếu "dir" (thư mục trang web trong project)');
    if (!Number.isInteger(p.localApp.port) || p.localApp.port < 1024 || p.localApp.port > 65535) err.push(`localApp.port "${p.localApp.port}" phải là số từ 1024 đến 65535`);
  }
  if (p.stateChangeIdPattern) { try { new RegExp(p.stateChangeIdPattern); } catch { err.push(`stateChangeIdPattern "${p.stateChangeIdPattern}" viết sai`); } }
  return err;
}
