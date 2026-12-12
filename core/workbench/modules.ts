import * as fs from 'node:fs';
import * as path from 'node:path';
import { projectRoot } from '../paths';
import { defaultRole, roleIds } from '../project';

/**
 * U.1 – Module › Submodule (config/modules.json). Mỗi "đơn vị" là một submodule, hoặc một module không có submodule;
 * mỗi đơn vị có đúng một file Excel trong specs/modules/ và danh sách màn trong catalog config/labels.json.
 */

export const modulesFile = () => path.join(projectRoot(), 'config', 'modules.json');
const labelsFile = () => path.join(projectRoot(), 'config', 'labels.json');
/** Vai hợp lệ: theo project.json (S.2.3) */
export const ROLES = () => roleIds();
const ID_RE = /^[A-Z][A-Z0-9]{1,11}$/;

export interface SubmoduleCfg { id: string; name: string; file: string; menu?: string[]; screens: string[]; planned?: string[] }
export interface ModuleCfg { id: string; name: string; role?: string; file?: string; menu?: string[]; screens?: string[]; planned?: string[]; submodules?: SubmoduleCfg[] }
export interface ModulesCfg { version: number; note?: string; shared?: { id: string; name: string; screens: string[] }; modules: ModuleCfg[] }

/** Một file Excel testcase: module không có submodule, hoặc một submodule */
export interface ModuleUnit {
  key: string;          // MOD hoặc MOD.SUB
  moduleId: string;
  moduleName: string;
  subId?: string;
  subName?: string;
  label: string;        // "Khách hàng" hoặc "Bán hàng › Báo giá"
  role: string;
  file: string;
  menu: string[];
  screens: string[];
  /** U.8: màn cần cho submodule nhưng catalog chưa có (chưa thu thập nhãn) */
  planned: string[];
  /** Tiền tố mã testcase tự sinh: TC-MOD hoặc TC-MOD-SUB */
  tcPrefix: string;
}

export interface ModuleFinding { level: 'error' | 'warn'; where: string; message: string }

export function loadModulesCfg(): ModulesCfg {
  if (!fs.existsSync(modulesFile())) return { version: 1, modules: [] };
  return JSON.parse(fs.readFileSync(modulesFile(), 'utf8')) as ModulesCfg;
}

export function catalogScreens(): Record<string, { menu?: string; url?: string; elements?: unknown[] }> {
  try { return JSON.parse(fs.readFileSync(labelsFile(), 'utf8')).screens ?? {}; } catch { return {}; }
}

export function moduleUnits(cfg = loadModulesCfg()): ModuleUnit[] {
  const out: ModuleUnit[] = [];
  for (const m of cfg.modules ?? []) {
    const role = m.role ?? defaultRole();
    if (m.submodules?.length) {
      for (const s of m.submodules) {
        out.push({ key: `${m.id}.${s.id}`, moduleId: m.id, moduleName: m.name, subId: s.id, subName: s.name, label: `${m.name} › ${s.name}`, role, file: s.file, menu: s.menu ?? [], screens: s.screens ?? [], planned: s.planned ?? [], tcPrefix: `TC-${m.id}-${s.id}` });
      }
    } else {
      out.push({ key: m.id, moduleId: m.id, moduleName: m.name, label: m.name, role, file: m.file ?? '', menu: m.menu ?? [], screens: m.screens ?? [], planned: m.planned ?? [], tcPrefix: `TC-${m.id}` });
    }
  }
  return out;
}

/** Màn trong catalog có đường menu khớp tiền tố của đơn vị mà chưa được khai báo ở đâu cả */
export function suggestScreens(cfg = loadModulesCfg()): { unit: string; screen: string; menu: string }[] {
  const units = moduleUnits(cfg);
  const assigned = new Set(units.flatMap((u) => u.screens).concat(cfg.shared?.screens ?? []));
  const out: { unit: string; screen: string; menu: string }[] = [];
  for (const [name, sc] of Object.entries(catalogScreens())) {
    if (assigned.has(name) || !sc.menu) continue;
    const u = units.find((x) => x.menu.some((p) => sc.menu === p || sc.menu!.startsWith(p + ' ›') || sc.menu!.startsWith(p)));
    if (u) out.push({ unit: u.label, screen: name, menu: sc.menu });
  }
  return out;
}

/** Đơn vị chứa màn (để lọc nhãn theo module ở form testcase) */
export function unitOfScreen(screen: string, cfg = loadModulesCfg()): ModuleUnit | undefined {
  return moduleUnits(cfg).find((u) => u.screens.includes(screen));
}

export function lintModules(cfg?: ModulesCfg): ModuleFinding[] {
  const out: ModuleFinding[] = [];
  const add = (level: ModuleFinding['level'], where: string, message: string) => out.push({ level, where, message });
  let c: ModulesCfg;
  try { c = cfg ?? loadModulesCfg(); } catch (e) { return [{ level: 'error', where: 'config/modules.json', message: 'JSON lỗi: ' + (e as Error).message }]; }
  if (!Array.isArray(c.modules) || !c.modules.length) return [{ level: 'error', where: 'config/modules.json', message: 'Chưa khai báo module nào' }];

  const catalog = catalogScreens();
  const seenModule = new Set<string>();
  for (const m of c.modules) {
    const w = `module ${m.id || '(không mã)'}`;
    if (!ID_RE.test(m.id ?? '')) add('error', w, 'Mã module phải là CHỮ HOA/số, 2–12 ký tự, ví dụ SALES');
    if (seenModule.has(m.id)) add('error', w, 'Trùng mã module');
    seenModule.add(m.id);
    if (!m.name?.trim()) add('error', w, 'Thiếu tên module');
    if (m.role && !ROLES().includes(m.role)) add('error', w, `Vai "${m.role}" không có trong project.json; dùng một trong ${ROLES().join(', ')}`);
    if (m.submodules?.length) {
      if (m.file) add('error', w, 'Module có submodule thì file Excel khai ở từng submodule, không khai ở module');
      const seenSub = new Set<string>();
      for (const s of m.submodules) {
        const ws = `${m.id} › ${s.id || '(không mã)'}`;
        if (!ID_RE.test(s.id ?? '')) add('error', ws, 'Mã submodule phải là CHỮ HOA/số, 2–12 ký tự, ví dụ QUO');
        if (seenSub.has(s.id)) add('error', ws, 'Trùng mã submodule trong module');
        seenSub.add(s.id);
        if (!s.name?.trim()) add('error', ws, 'Thiếu tên submodule');
      }
    } else if (!m.file) add('error', w, 'Module không có submodule phải khai file Excel');
  }

  const units = moduleUnits(c);
  const seenFile = new Map<string, string>();
  const screenOwner = new Map<string, string>();
  for (const s of c.shared?.screens ?? []) screenOwner.set(s, 'Dùng chung');
  for (const u of units) {
    if (!/^specs\/modules\/.+\.xlsx$/.test(u.file)) add('error', u.label, `File "${u.file}" phải là .xlsx trong specs/modules/`);
    const other = seenFile.get(u.file.toLowerCase());
    if (other) add('error', u.label, `Dùng chung file ${u.file} với ${other}`);
    seenFile.set(u.file.toLowerCase(), u.label);
    for (const s of u.screens) {
      if (!catalog[s]) add('error', u.label, `Màn "${s}" không có trong catalog config/labels.json`);
      const owner = screenOwner.get(s);
      if (owner) add('error', u.label, `Màn "${s}" đã thuộc ${owner}; một màn chỉ thuộc một submodule`);
      else screenOwner.set(s, u.label);
    }
    for (const s of u.planned) {
      if (catalog[s]) add('warn', u.label, `Màn "${s}" đã có trong catalog: chuyển từ planned sang screens`);
      if (u.screens.includes(s)) add('error', u.label, `Màn "${s}" vừa ở screens vừa ở planned`);
      const owner = screenOwner.get('planned:' + s);
      if (owner) add('error', u.label, `Màn dự kiến "${s}" đã thuộc ${owner}`);
      else screenOwner.set('planned:' + s, u.label);
    }
  }
  for (const s of suggestScreens(c)) add('warn', s.unit, `Catalog có màn "${s.screen}" (${s.menu}) khớp menu nhưng chưa khai vào screens`);
  return out;
}
