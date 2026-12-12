import * as fs from 'node:fs';
import * as path from 'node:path';
import { readTestCases } from '../runner/excel/reader';
import { prepare } from '../runner/core/prepare';
import { buildRegistry } from '../runner/keywords';
import { writeReasons } from '../runner/core/impact';
import type { Suite } from './store';
import { suiteImpact, tcOnlySuite } from './mode';
import { locateTcIds } from './tc-store';
import { projectRoot } from '../paths';
import { tcFile } from '../runner/excel/load';

/**
 * G-01: suite chạy testcase Excel thì "chỉ đọc" phải tính theo đúng các testcase được chọn và nội dung bước của chúng,
 * không chỉ theo tên file spec. Kết quả theo từng file được nhớ theo thời điểm sửa file.
 */

const cache = new Map<string, { mtime: number; writes: Map<string, string[]>; auto: string[] }>();
let registry: ReturnType<typeof buildRegistry> | null = null;

/** Mã TC tự động trong file → lý do ghi dữ liệu (mảng rỗng là chỉ đọc) */
export async function fileWriteMap(rel: string): Promise<{ writes: Map<string, string[]>; auto: string[] }> {
  const abs = path.resolve(projectRoot(), rel);
  const mtime = fs.statSync(abs).mtimeMs;
  const hit = cache.get(abs);
  if (hit && hit.mtime === mtime) return hit;
  registry ??= buildRegistry();
  const writes = new Map<string, string[]>();
  const auto: string[] = [];
  for (const tc of await readTestCases(abs)) {
    if (tc.auto !== 'Yes') continue;
    auto.push(tc.id);
    const r = writeReasons(prepare(tc, registry).steps);
    // TC đổi trạng thái theo quy ước cũ (-CS-) cũng là có ghi
    if (/-CS-\d+$/.test(tc.id) && !r.length) r.push('testcase đổi trạng thái (mã -CS-)');
    writes.set(tc.id, r);
  }
  const v = { mtime, writes, auto };
  cache.set(abs, v);
  return v;
}

export interface DeepImpact { readOnly: boolean; reason: string; writing: { id: string; file: string; reasons: string[] }[] }

/** Chỉ đọc theo testcase thực chọn. Suite không chạy testcase Excel thì dùng suiteImpact theo file spec. */
export async function suiteImpactDeep(s: Suite): Promise<DeepImpact> {
  // U.9: suite theo module tính theo đúng testcase được chọn (nạp lúc gọi để tránh vòng import)
  if (s.scope) return (await import('./suite-module')).scopeImpact(s);
  const base = suiteImpact(s);
  const files = s.filter.files ?? [];
  const usesTc = tcOnlySuite(s) || (files.length === 1 && files[0] === 'tests/tc.spec.ts');
  if (!base.readOnly || !usesTc) return { ...base, writing: [] };

  const plan = new Map<string, string[] | null>(); // file → mã chọn (null = mọi TC tự động trong file)
  if (s.filter.tcFile) plan.set(s.filter.tcFile, s.filter.tcIds?.length ? s.filter.tcIds : null);
  else if (s.filter.tcIds?.length) for (const [f, ids] of (await locateTcIds(s.filter.tcIds)).byFile) plan.set(f, ids);
  else plan.set(tcFile(), null);

  const writing: DeepImpact['writing'] = [];
  for (const [file, ids] of plan) {
    if (!fs.existsSync(path.resolve(projectRoot(), file))) continue;
    const m = await fileWriteMap(file);
    for (const id of ids ?? m.auto) {
      const r = m.writes.get(id);
      if (r?.length) writing.push({ id, file, reasons: r });
    }
  }
  if (!writing.length) return { readOnly: true, reason: 'mọi testcase được chọn chỉ mở màn, tìm, xem, kiểm tra', writing };
  const list = writing.slice(0, 5).map((w) => `${w.id} (${w.reasons[0]})`).join('; ');
  return { readOnly: false, reason: `${writing.length} testcase có bước lưu/đổi dữ liệu: ${list}${writing.length > 5 ? '; …' : ''}`, writing };
}

/** Mã TC đang cách ly (config/quarantine.json): project chromium bỏ qua, giống playwright.config.ts */
export function quarantinedIds(): Set<string> {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(projectRoot(), 'config', 'quarantine.json'), 'utf8'));
    return new Set((raw.quarantined ?? []).map((q: { id?: string }) => String(q.id ?? '').trim()).filter(Boolean));
  } catch { return new Set(); }
}

export interface TcSelection { run: string[]; excluded: { id: string; reason: string }[] }

/**
 * G-07: mã TC nào của một file sẽ thật sự chạy với suite này, mã nào bị loại và vì sao (câu thường).
 * novice = true thì loại thêm testcase có bước lưu/đổi dữ liệu (đúng như lượt chạy dùng --grep-invert @ghi-du-lieu).
 */
export async function selectTcIds(file: string, ids: string[] | null, s: Suite, novice: boolean): Promise<TcSelection> {
  const m = await fileWriteMap(file);
  const chromium = !s.filter.project || s.filter.project === 'chromium';
  const run: string[] = [];
  const excluded: TcSelection['excluded'] = [];
  const quarantined = chromium ? quarantinedIds() : new Set<string>();
  for (const id of ids ?? m.auto) {
    if (!m.auto.includes(id)) excluded.push({ id, reason: 'chưa bật Chạy tự động (cột Note chưa có [Auto: Yes]) hoặc còn lỗi cú pháp' });
    else if (/-CS-\d+$/.test(id) && chromium) excluded.push({ id, reason: 'testcase đổi trạng thái, chỉ chạy ở project state-change (chế độ nâng cao)' });
    else if (quarantined.has(id)) excluded.push({ id, reason: 'đang cách ly vì chạy chập chờn (config/quarantine.json), chạy riêng ở project quarantine' })
    else if (novice && m.writes.get(id)?.length) excluded.push({ id, reason: `có bước lưu/đổi dữ liệu (${m.writes.get(id)![0]}), chế độ người mới không chạy` });
    else run.push(id);
  }
  return { run, excluded };
}
