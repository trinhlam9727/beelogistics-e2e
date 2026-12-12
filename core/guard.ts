import { loadProject, ProjectConfig } from './project';
import type { Step } from './runner/core/steps';

/**
 * Chặn bước không đảo ngược (S.2.6).
 * Danh sách nút do từng project khai ở project.json → irreversibleButtons; lõi không biết tên nút nghiệp vụ nào.
 * Chỉ chạy thật khi người chạy tự đặt ALLOW_IRREVERSIBLE=1 trên máy (Workbench không bao giờ tự bật).
 */
export function irreversibleAllowed(): boolean { return process.env.ALLOW_IRREVERSIBLE === '1'; }

export function isIrreversibleName(name: string, p: ProjectConfig = loadProject()): boolean {
  const n = (name ?? '').trim();
  return !!n && (p.irreversibleButtons ?? []).some((x) => new RegExp(x, 'i').test(n));
}

/** Các bước Bấm trong testcase trúng danh sách không đảo ngược, dạng câu để hiện lý do bỏ qua */
export function irreversibleSteps(steps: Step[], p: ProjectConfig = loadProject()): string[] {
  const out = steps.filter((s) => s.action === 'Bấm' && isIrreversibleName(s.name ?? '', p)).map((s) => `Bấm ${s.component} "${s.name}"`);
  return [...new Set(out)];
}
