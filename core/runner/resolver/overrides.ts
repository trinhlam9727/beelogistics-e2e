import * as fs from 'node:fs';
import * as path from 'node:path';
import { projectRoot } from '../../paths';

export interface Override {
  component: string;
  name: string;
  selector: string;
  /** Chỉ lấy phần tử có văn bản khớp biểu thức chính quy này */
  hasText?: string;
  first?: boolean;
  note?: string;
}

let cache: Map<string, Override> | undefined;

/** Ngoại lệ tìm phần tử, đọc từ config/overrides.json. Khóa: "<component>|<name>". */
export function overrideFor(component: string, name: string): Override | undefined {
  if (!cache) {
    const p = process.env.TC_OVERRIDES ?? path.resolve(projectRoot(), 'config/overrides.json');
    // Project chỉ có cấu hình có thể chưa có file ghi đè nào
    const raw = (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : { overrides: [] }) as { overrides: Override[] };
    cache = new Map(raw.overrides.map((o) => [`${o.component}|${o.name}`, o]));
  }
  return cache.get(`${component}|${name}`);
}
