/**
 * U.15.2: trang Màn & nhãn. Xem lại, sửa, xoá màn của từng Module › Submodule; xem nhãn của một màn;
 * biết testcase nào dùng màn/nhãn trước khi sửa hay xoá; so sánh nhãn sau lần thu lại.
 * Lõi không biết tên màn nào: mọi thứ đọc từ projects/<p>/config (modules.json, harvest.json, labels.json).
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { loadCatalog } from '../runner/core/catalog';
import { expandAndValidate, loadFlows, type Step } from '../runner/core/steps';
import { loadModulesCfg, moduleUnits, modulesFile, type ModuleUnit } from './modules';
import { listCases } from './tc-store';
import { projectRoot } from '../paths';
import { harvestStatus, getUnit, SCREEN_KINDS } from './tc-module';
import { verifyLeadPin } from './mode';
import { explainHarvestError } from './harvest-explain';
export { explainHarvestError };

const root = () => projectRoot();
const harvestFile = () => path.join(root(), 'config', 'harvest.json');
const labelsFile = () => path.join(root(), 'config', 'labels.json');
const diffFile = () => path.join(root(), 'results', 'labels-diff.json');

type HarvestCfg = { screens: { name: string; url: string; kind: string }[] };
const readHarvest = (): HarvestCfg => { try { return JSON.parse(fs.readFileSync(harvestFile(), 'utf8')); } catch { return { screens: [] }; } };
const writeJson = (f: string, v: unknown) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n', 'utf8'); };

interface LabelsDiff { at: string; screens: Record<string, { fresh: { name: string; component: string }[]; missing: { name: string; component: string }[]; matched: number }> }
function readDiff(): LabelsDiff | null { try { return JSON.parse(fs.readFileSync(diffFile(), 'utf8')); } catch { return null; } }

/** Các bước đã mở rộng luồng của một testcase, mỗi bước kèm màn đang đứng (theo bước "Mở | màn hình | X" gần nhất) */
function stepsWithScreen(lines: string[]): { step: Step; screen: string | null }[] {
  const cat = loadCatalog();
  const { steps } = expandAndValidate(lines, cat, loadFlows());
  let cur: string | null = null;
  return steps.map((step) => {
    if (step.action === 'Mở' && step.component === 'màn hình') cur = step.name;
    else if (step.action === 'Mở' && step.component === 'url') cur = null;
    return { step, screen: cur };
  });
}

export interface ScreenUsage { tcs: Set<string>; labels: Map<string, Set<string>> }
/** Testcase của các đơn vị dùng màn nào, nhãn nào (khoá nhãn: "component|name") */
export async function usageByScreen(units: ModuleUnit[] = moduleUnits()): Promise<Map<string, ScreenUsage>> {
  const out = new Map<string, ScreenUsage>();
  for (const u of units) {
    if (!fs.existsSync(path.join(root(), u.file))) continue;
    let cases: Awaited<ReturnType<typeof listCases>> = [];
    try { cases = await listCases(u.file); } catch { continue; }
    for (const c of cases) {
      const lines = (c.fields['Test Steps'] ?? '').split('\n').filter((x) => x.trim());
      let rows: ReturnType<typeof stepsWithScreen> = [];
      try { rows = stepsWithScreen(lines); } catch { continue; }
      for (const { step, screen } of rows) {
        if (!screen) continue;
        const us = out.get(screen) ?? { tcs: new Set<string>(), labels: new Map() };
        out.set(screen, us);
        us.tcs.add(c.id);
        if (step.action === 'Mở' && step.component === 'màn hình') continue;
        const k = `${step.component ?? ''}|${step.name}`;
        (us.labels.get(k) ?? us.labels.set(k, new Set()).get(k)!).add(c.id);
      }
    }
  }
  return out;
}

export type ScreenStatus = 'da-thu' | 'co-nhan-thieu-duong-dan' | 'du-kien' | 'thieu-duong-dan' | 'dang-thu' | 'loi';
export const SCREEN_STATUS_LABEL: Record<ScreenStatus, string> = {
  'da-thu': 'Đã thu', 'co-nhan-thieu-duong-dan': 'Thiếu đường dẫn – bấm Sửa để nhập', 'du-kien': 'Dự kiến – chưa thu', 'thieu-duong-dan': 'Dự kiến – chưa có đường dẫn', 'dang-thu': 'Đang thu', loi: 'Lỗi',
};

/** Danh sách màn của một đơn vị: đường dẫn, loại, số nhãn, trạng thái, lần thu gần nhất, số testcase dùng */
export async function unitScreens(unitKey: string) {
  const u = getUnit(unitKey);
  const cat = loadCatalog();
  const hv = readHarvest().screens;
  const job = harvestStatus();
  const diff = readDiff();
  const usage = await usageByScreen([u]);
  const row = (name: string, planned: boolean) => {
    const h = hv.find((x) => x.name === name);
    const elements = cat.elements.filter((e) => e.screen === name).length;
    const inJob = job?.screens?.find((x) => x.name === name);
    // G-38: màn có nhãn nhưng mất đường dẫn (ví dụ harvest.json mất khi đổi nhánh) không được báo "Đã thu" xanh: thiếu đường dẫn thì không thu lại được
    const hasUrl = Boolean(h?.url?.trim());
    let status: ScreenStatus = elements > 0 ? (hasUrl ? 'da-thu' : 'co-nhan-thieu-duong-dan') : hasUrl ? 'du-kien' : 'thieu-duong-dan';
    if (inJob && job?.status === 'running' && (inJob.status === 'cho' || inJob.status === 'dang')) status = 'dang-thu';
    else if (inJob?.status === 'loi') status = 'loi';
    const tcs = [...(usage.get(name)?.tcs ?? [])].sort();
    return {
      name, url: h?.url ?? '', kind: h?.kind ?? '', kindLabel: h ? SCREEN_KINDS[h.kind] ?? h.kind : '', elements, status, statusLabel: SCREEN_STATUS_LABEL[status],
      error: inJob?.status === 'loi' ? explainHarvestError(inJob.error ?? '') : null,
      lastHarvest: inJob && job ? (job.endedAt ?? job.startedAt) : diff?.screens?.[name] ? diff.at : null,
      planned, tcs, tcCount: tcs.length,
    };
  };
  return { unit: u.key, label: u.label, screens: [...u.screens.map((n) => row(n, false)), ...u.planned.map((n) => row(n, true))], kinds: SCREEN_KINDS };
}

/** Nhãn của một màn: tên, loại, số testcase dùng; kèm phần khác so với lần thu trước (nếu có) */
export async function screenLabels(name: string) {
  const cat = loadCatalog();
  if (!cat.screens[name]) return { ok: false as const, error: `Màn ${name} chưa có nhãn (chưa thu thập)` };
  const usage = (await usageByScreen()).get(name);
  const labels = cat.elements.filter((e) => e.screen === name).map((e) => {
    const tcs = [...(usage?.labels.get(`${e.component}|${e.name}`) ?? [])].sort();
    return { name: e.name, component: e.component, scope: e.scope ?? '', tcCount: tcs.length, tcs };
  });
  const d = readDiff()?.screens?.[name];
  const lostUsed = (d?.missing ?? []).map((m) => ({ ...m, tcs: [...(usage?.labels.get(`${m.component}|${m.name}`) ?? [])].sort() }));
  return { ok: true as const, name, url: cat.screens[name].url ?? '', labels, diff: d ? { at: readDiff()!.at, fresh: d.fresh, missing: lostUsed } : null };
}

/** Testcase bị ảnh hưởng nếu sửa đường dẫn hoặc xoá màn */
export async function screenImpact(name: string) {
  const tcs = [...((await usageByScreen()).get(name)?.tcs ?? [])].sort();
  return { name, tcs, needPin: tcs.length > 0 };
}

function unitTargets(cfg: ReturnType<typeof loadModulesCfg>) {
  const out: { key: string; t: { screens?: string[]; planned?: string[] } }[] = [];
  for (const m of cfg.modules) for (const t of m.submodules?.length ? m.submodules : [m]) out.push({ key: m.submodules?.length ? `${m.id}.${(t as { id: string }).id}` : m.id, t });
  return out;
}

export interface ScreenEdit { name: string; url: string; kind: string; originalName?: string; pin?: string }
/**
 * Thêm hoặc sửa màn. Đổi tên chỉ cho màn chưa có nhãn (đổi tên màn đã thu sẽ làm hỏng testcase).
 * Sửa đường dẫn của màn đang có testcase dùng thì cần PIN Lead.
 */
export async function saveScreen(unitKey: string, e: ScreenEdit) {
  const u = getUnit(unitKey);
  const name = String(e.name ?? '').trim();
  const url = String(e.url ?? '').trim();
  const orig = String(e.originalName ?? '').trim() || name;
  if (!name || /[|;]/.test(name)) return { ok: false, error: 'Tên màn không được trống và không có ký tự | ;' };
  if (!/^\/[\w\-./%<>]*$/.test(url)) return { ok: false, error: 'Đường dẫn phải bắt đầu bằng / (phần sau tên miền, ví dụ /sales/orders)' };
  if (!SCREEN_KINDS[e.kind]) return { ok: false, error: 'Loại màn không hợp lệ' };
  const cat = loadCatalog();
  const harvested = Boolean(cat.screens[orig]);
  if (orig !== name && harvested) return { ok: false, error: `Màn ${orig} đã có nhãn: không đổi tên được (testcase đang gọi tên này). Thêm màn mới nếu cần.` };
  const hv = readHarvest();
  const old = hv.screens.find((x) => x.name === orig);
  if (old && old.url !== url) {
    const imp = await screenImpact(orig);
    if (imp.needPin && !verifyLeadPin(e.pin)) return { ok: false, needPin: true, tcs: imp.tcs, error: `Đổi đường dẫn màn ${orig} ảnh hưởng ${imp.tcs.length} testcase: cần mã PIN Lead QA` };
  }
  if (orig !== name && hv.screens.some((x) => x.name === name)) return { ok: false, error: `Đã có màn tên ${name}` };
  if (old) { old.name = name; old.url = url; old.kind = e.kind; } else hv.screens.push({ name, url, kind: e.kind });
  writeJson(harvestFile(), hv);
  const cfg = loadModulesCfg();
  for (const { key, t } of unitTargets(cfg)) {
    if (orig !== name) { t.planned = (t.planned ?? []).map((x) => (x === orig ? name : x)); }
    if (key === u.key && !(t.screens ?? []).includes(name) && !(t.planned ?? []).includes(name)) (t.planned ??= []).push(name);
  }
  writeJson(modulesFile(), cfg);
  return { ok: true, created: !old };
}

/**
 * Xoá màn khỏi đơn vị. Màn có testcase dùng: cần PIN Lead. Màn không đơn vị nào khác dùng thì xoá luôn đường dẫn và nhãn
 * (labels.json có bản sao lưu ở .runner/labels.json.bak).
 */
export async function deleteScreen(unitKey: string, name: string, pin?: string) {
  const u = getUnit(unitKey);
  const n = String(name ?? '').trim();
  if (!u.screens.includes(n) && !u.planned.includes(n)) return { ok: false, error: `${u.label} không có màn ${n}` };
  const imp = await screenImpact(n);
  if (imp.needPin && !verifyLeadPin(pin)) return { ok: false, needPin: true, tcs: imp.tcs, error: `Màn ${n} đang được ${imp.tcs.length} testcase dùng: cần mã PIN Lead QA để xoá` };
  const cfg = loadModulesCfg();
  let usedElsewhere = false;
  for (const { key, t } of unitTargets(cfg)) {
    if (key === u.key) { t.screens = (t.screens ?? []).filter((x) => x !== n); t.planned = (t.planned ?? []).filter((x) => x !== n); }
    else if ((t.screens ?? []).includes(n) || (t.planned ?? []).includes(n) || (cfg.shared?.screens ?? []).includes(n)) usedElsewhere = true;
  }
  writeJson(modulesFile(), cfg);
  let removedLabels = 0;
  if (!usedElsewhere) {
    const hv = readHarvest(); hv.screens = hv.screens.filter((x) => x.name !== n); writeJson(harvestFile(), hv);
    const raw = JSON.parse(fs.readFileSync(labelsFile(), 'utf8')) as { screens: Record<string, { elements?: unknown[] }> };
    if (raw.screens[n]) {
      fs.mkdirSync(path.join(root(), '.runner'), { recursive: true });
      fs.copyFileSync(labelsFile(), path.join(root(), '.runner', 'labels.json.bak'));
      removedLabels = raw.screens[n].elements?.length ?? 0;
      delete raw.screens[n];
      writeJson(labelsFile(), raw);
    }
  }
  return { ok: true, keptElsewhere: usedElsewhere, removedLabels, tcs: imp.tcs };
}

