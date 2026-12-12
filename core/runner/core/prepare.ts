import { loadCatalog } from './catalog';
import { expandAndValidate, loadFlows, Step } from './steps';
import type { Registry } from './registry';
import type { TestCaseRaw } from './types';

export interface Prepared {
  tc: TestCaseRaw;
  steps: Step[];
  errors: string[];
  pending: boolean;
  unsupported: string[];
}

/** Mở rộng luồng, kiểm tra bước và xem có chạy được không. Không cần trình duyệt. */
export function prepare(tc: TestCaseRaw, registry: Registry): Prepared {
  const catalog = loadCatalog();
  const flows = loadFlows();
  const { steps, issues } = expandAndValidate(tc.lines, catalog, flows);
  const errors = issues.filter((i) => i.level === 'error').map((i) => `dòng ${i.line}: ${i.message}`);
  const pending = issues.some((i) => i.level === 'pending');
  const unsupported = [
    ...new Set(steps.filter((s) => !registry.canRun(s)).map((s) => `${s.action} | ${s.component ?? '?'}${s.action === 'Kiểm tra' ? ' | ' + s.data : ''}`)),
  ];
  return { tc, steps, errors, pending, unsupported };
}
