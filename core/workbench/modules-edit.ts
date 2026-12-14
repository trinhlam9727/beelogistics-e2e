import * as fs from 'node:fs';
import * as path from 'node:path';
import { projectRoot } from '../paths';
import { lintModules, loadModulesCfg, modulesFile, type ModuleCfg, type ModulesCfg } from './modules';

/**
 * U.15.4 – trang 1.2 Module & Submodule: thêm, đổi tên hiển thị, đổi thứ tự, xóa đơn vị còn trống.
 * Không bao giờ đổi mã (id) hay tên file Excel của đơn vị đã có: mã TC (TC-<MOD>-<SUB>-…), suite theo module
 * và file testcase đều dựa vào hai thứ này, đổi thì testcase cũ gãy.
 * Mỗi lần ghi: sao lưu .runner/modules.json.bak, ghi xong chạy lint-modules; nếu sinh lỗi mới thì trả lại bản cũ.
 */

export interface EditResult { ok: boolean; error?: string; message?: string; key?: string }

/** Bỏ dấu tiếng Việt để dựng mã và tên file */
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const fileSafe = (s: string) => plain(s).trim().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'Module';

/** Mã từ tên: chữ hoa và số, 2–12 ký tự, không trùng các mã đã có */
export function idFromName(name: string, taken: string[]): string {
  let base = plain(name).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (base.length < 2) base = (base + 'MOD').slice(0, 3);
  let id = base;
  for (let i = 2; taken.includes(id); i++) id = base.slice(0, 12 - String(i).length) + i;
  return id;
}

const errorsOf = (c: ModulesCfg) => lintModules(c).filter((f) => f.level === 'error').map((f) => `${f.where}: ${f.message}`);

function write(cfg: ModulesCfg): EditResult {
  const before = new Set(errorsOf(loadModulesCfg()));
  const added = errorsOf(cfg).filter((e) => !before.has(e));
  if (added.length) return { ok: false, error: 'Không lưu vì cấu hình sẽ bị lỗi: ' + added.join('; ') };
  const f = modulesFile();
  const bak = path.join(projectRoot(), '.runner', 'modules.json.bak');
  fs.mkdirSync(path.dirname(bak), { recursive: true });
  if (fs.existsSync(f)) fs.copyFileSync(f, bak);
  fs.writeFileSync(f, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  return { ok: true };
}

const cleanName = (n: unknown) => String(n ?? '').trim().replace(/\s+/g, ' ');
function checkName(n: string): string | null {
  if (n.length < 2 || n.length > 40) return 'Tên cần 2–40 ký tự';
  if (/[<>/\\]/.test(n)) return 'Tên không chứa các ký tự < > / \\';
  return null;
}

function find(cfg: ModulesCfg, key: string): { m?: ModuleCfg; si: number; mi: number } {
  const [mid, sid] = String(key ?? '').split('.');
  const mi = cfg.modules.findIndex((m) => m.id === mid);
  const m = cfg.modules[mi];
  const si = sid && m?.submodules ? m.submodules.findIndex((s) => s.id === sid) : -1;
  return { m, mi, si: sid ? si : -2 };
}

/** Thêm module. Có submodule thì cần tên submodule đầu tiên (module có submodule nhưng chưa có cái nào là cấu hình lỗi). */
export function addModule(name: unknown, firstSub?: unknown, role?: unknown): EditResult {
  const n = cleanName(name);
  const bad = checkName(n);
  if (bad) return { ok: false, error: bad };
  const cfg = loadModulesCfg();
  if (cfg.modules.some((m) => m.name.toLowerCase() === n.toLowerCase())) return { ok: false, error: `Đã có module "${n}"` };
  const id = idFromName(n, cfg.modules.map((m) => m.id));
  const m: ModuleCfg = { id, name: n, ...(role ? { role: String(role) } : {}) };
  const sub = cleanName(firstSub);
  if (sub) {
    const sb = checkName(sub);
    if (sb) return { ok: false, error: 'Submodule: ' + sb };
    m.submodules = [{ id: idFromName(sub, []), name: sub, file: `specs/modules/${fileSafe(n)}/${fileSafe(sub)}.xlsx`, screens: [], planned: [] }];
  } else {
    m.file = `specs/modules/${fileSafe(n)}.xlsx`;
    m.screens = [];
    m.planned = [];
  }
  cfg.modules.push(m);
  const r = write(cfg);
  return r.ok ? { ok: true, key: id, message: `Đã thêm module ${n}${sub ? ` (submodule ${sub})` : ''}` } : r;
}

/** Thêm submodule vào module đã có submodule. Module một file (không submodule) thì không thêm được, vì file cũ sẽ mồ côi. */
export function addSubmodule(moduleId: string, name: unknown): EditResult {
  const n = cleanName(name);
  const bad = checkName(n);
  if (bad) return { ok: false, error: bad };
  const cfg = loadModulesCfg();
  const { m } = find(cfg, moduleId);
  if (!m) return { ok: false, error: 'Không có module này' };
  if (!m.submodules?.length) return { ok: false, error: `Module ${m.name} đang dùng một file testcase chung, không chia submodule. Muốn chia thì nhờ người làm automation chuyển testcase sang file theo submodule trước.` };
  if (m.submodules.some((s) => s.name.toLowerCase() === n.toLowerCase())) return { ok: false, error: `Module ${m.name} đã có submodule "${n}"` };
  const dir = path.posix.dirname(m.submodules[0].file);
  const id = idFromName(n, m.submodules.map((s) => s.id));
  m.submodules.push({ id, name: n, file: `${dir}/${fileSafe(n)}.xlsx`, screens: [], planned: [] });
  const r = write(cfg);
  return r.ok ? { ok: true, key: `${m.id}.${id}`, message: `Đã thêm submodule ${m.name} › ${n}` } : r;
}

/** Đổi tên hiển thị (không đổi mã, không đổi file) */
export function renameUnit(key: string, name: unknown): EditResult & { from?: string } {
  const n = cleanName(name);
  const bad = checkName(n);
  if (bad) return { ok: false, error: bad };
  const cfg = loadModulesCfg();
  const { m, si } = find(cfg, key);
  if (!m || si === -1) return { ok: false, error: 'Không có module/submodule này' };
  const target = si >= 0 ? m.submodules![si] : m;
  const siblings = si >= 0 ? m.submodules!.filter((_, i) => i !== si) : cfg.modules.filter((x) => x !== m);
  if (siblings.some((x) => x.name.toLowerCase() === n.toLowerCase())) return { ok: false, error: `Đã có "${n}" cùng cấp` };
  const from = target.name;
  if (from === n) return { ok: false, error: 'Tên mới giống tên cũ' };
  target.name = n;
  const r = write(cfg);
  return r.ok ? { ok: true, from, message: `Đã đổi tên "${from}" thành "${n}"` } : r;
}

/** Đổi thứ tự: dir = -1 lên, 1 xuống (trong cùng cấp) */
export function moveUnit(key: string, dir: number): EditResult {
  const cfg = loadModulesCfg();
  const { m, mi, si } = find(cfg, key);
  if (!m || si === -1) return { ok: false, error: 'Không có module/submodule này' };
  const list: { name: string }[] = si >= 0 ? m.submodules! : cfg.modules;
  const i = si >= 0 ? si : mi;
  const j = i + (dir < 0 ? -1 : 1);
  if (j < 0 || j >= list.length) return { ok: false, error: dir < 0 ? 'Đã ở trên cùng' : 'Đã ở dưới cùng' };
  [list[i], list[j]] = [list[j], list[i]];
  const r = write(cfg);
  return r.ok ? { ok: true, message: `Đã chuyển "${list[j].name}" ${dir < 0 ? 'lên' : 'xuống'} một bậc` } : r;
}

/**
 * Xóa module/submodule còn trống: không có màn, không có màn dự kiến, chưa có file testcase.
 * Đơn vị đã có testcase hay màn thì không xóa ở đây (tránh mất dữ liệu), báo người dùng dọn trước.
 */
export function removeUnit(key: string): EditResult {
  const cfg = loadModulesCfg();
  const { m, mi, si } = find(cfg, key);
  if (!m || si === -1) return { ok: false, error: 'Không có module/submodule này' };
  if (si < 0 && m.submodules?.length) return { ok: false, error: `Module ${m.name} còn ${m.submodules.length} submodule, xóa từng submodule trước` };
  const u = si >= 0 ? m.submodules![si] : m;
  if ((u.screens?.length ?? 0) + (u.planned?.length ?? 0) > 0) return { ok: false, error: `"${u.name}" còn màn ở trang Màn & nhãn, xóa màn trước` };
  if (u.file && fs.existsSync(path.join(projectRoot(), u.file))) return { ok: false, error: `"${u.name}" đã có file testcase, không xóa được ở đây để tránh mất testcase` };
  if (si >= 0) {
    if (m.submodules!.length === 1) return { ok: false, error: `Module ${m.name} cần ít nhất một submodule; muốn bỏ hẳn thì xóa cả module sau khi hết submodule khác` };
    m.submodules!.splice(si, 1);
  } else cfg.modules.splice(mi, 1);
  const r = write(cfg);
  return r.ok ? { ok: true, message: `Đã xóa "${u.name}"` } : r;
}
