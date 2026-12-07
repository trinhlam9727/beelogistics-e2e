import * as fs from 'node:fs';
import * as path from 'node:path';

export interface Element {
  name: string;
  component: string;
  scope?: string;
  note?: string;
  screen: string;
}

export interface Catalog {
  elements: Element[];
  byName: Map<string, Element[]>;
  options: Record<string, string[]>;
  screens: Record<string, { url?: string; menu?: string; ready?: { component: string; name: string } }>;
}

interface RawCatalog {
  screens: Record<
    string,
    {
      url?: string;
      menu?: string;
      ready?: { component: string; name: string };
      elements?: Omit<Element, 'screen'>[];
      options?: Record<string, string[]>;
      patterns?: { template: string; component: string; for: string; note?: string }[];
    }
  >;
}

export function loadCatalog(file?: string): Catalog {
  const p = file ?? process.env.TC_CATALOG ?? path.resolve(process.cwd(), 'config/labels.json');
  const raw = JSON.parse(fs.readFileSync(p, 'utf8')) as RawCatalog;
  const elements: Element[] = [];
  const options: Record<string, string[]> = {};
  const screens: Catalog['screens'] = {};
  for (const [screen, def] of Object.entries(raw.screens)) {
    screens[screen] = { url: def.url, menu: def.menu, ready: def.ready };
    const own = (def.elements ?? []).map((e) => ({ ...e, screen }));
    elements.push(...own);
    for (const pat of def.patterns ?? []) {
      for (const e of own.filter((x) => x.component === pat.for)) {
        elements.push({
          name: pat.template.replace('{' + pat.for + '}', e.name),
          component: pat.component,
          scope: e.scope,
          note: pat.note,
          screen,
        });
      }
    }
    for (const [k, v] of Object.entries(def.options ?? {})) {
      options[k] = [...new Set([...(options[k] ?? []), ...v])];
    }
  }
  const byName = new Map<string, Element[]>();
  for (const e of elements) {
    const list = byName.get(e.name) ?? [];
    list.push(e);
    byName.set(e.name, list);
  }
  return { elements, byName, options, screens };
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[m][n];
}

/** Gợi ý tối đa 3 nhãn gần đúng nhất (không phân biệt hoa thường). */
export function suggest(name: string, pool: string[]): string[] {
  const lower = name.toLowerCase();
  const limit = Math.max(2, Math.floor(name.length * 0.3));
  return [...new Set(pool)]
    .map((p) => ({ p, d: levenshtein(lower, p.toLowerCase()) }))
    .filter((x) => x.d <= limit)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .map((x) => x.p);
}

export function find(cat: Catalog, name: string, components: string[]): Element[] {
  return (cat.byName.get(name) ?? []).filter((e) => components.includes(e.component));
}

/** Tên là một tab hoặc tab con: `Kiểm tra | trường | <tab con> | Trường 1; Trường 2` kiểm tra danh sách nhãn trường trong tab đó. */
export function isFieldScope(cat: Catalog, name: string): boolean {
  return find(cat, name, ['tab', 'tab con']).length > 0;
}

export function namesOf(cat: Catalog, components: string[]): string[] {
  return cat.elements.filter((e) => components.includes(e.component)).map((e) => e.name);
}
