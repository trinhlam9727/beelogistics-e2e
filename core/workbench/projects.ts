import * as fs from 'node:fs';
import * as path from 'node:path';
import { projectRoot } from '../paths';
import { loadProject } from '../project';

/**
 * U.15.4 – trang 1.1 Project: project đang mở và các project khác cùng thư mục projects/.
 * Đổi project không cần cài lại làm ở S.5; trang này chỉ liệt kê.
 */
export interface ProjectInfo { name: string; title: string; current: boolean; envs: number; roles: number; modules: number }

export function listProjects(): { current: string; projects: ProjectInfo[] } {
  const cur = projectRoot();
  const parent = path.dirname(cur);
  const dirs = path.basename(parent) === 'projects'
    ? fs.readdirSync(parent, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(parent, d.name, 'project.json'))).map((d) => path.join(parent, d.name))
    : [cur];
  if (!dirs.includes(cur)) dirs.unshift(cur);
  const projects = dirs.map((dir) => {
    let p: { name?: string; title?: string; environments?: object; roles?: unknown[] } = {};
    try { p = dir === cur ? loadProject() : JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')); } catch { /* project.json hỏng: vẫn liệt kê theo tên thư mục */ }
    let modules = 0;
    try { modules = JSON.parse(fs.readFileSync(path.join(dir, 'config', 'modules.json'), 'utf8')).modules?.length ?? 0; } catch { /* chưa có modules.json */ }
    return { name: p.name ?? path.basename(dir), title: p.title ?? path.basename(dir), current: dir === cur, envs: Object.keys(p.environments ?? {}).length, roles: (p.roles ?? []).length, modules };
  });
  return { current: projects.find((x) => x.current)?.name ?? '', projects };
}
