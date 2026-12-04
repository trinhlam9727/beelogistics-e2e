import { test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { loadCatalog } from './catalog';
import type { Prepared } from './prepare';
import { NetTracker } from './settle';
import { PendingError, UserError } from './errors';
import type { Registry } from './registry';
import type { RunContext } from './types';

const catalog = loadCatalog();

/** Chạy lần lượt các bước của một TC; mỗi bước là một test.step có tên là dòng gốc trong Excel. */
export async function runSteps(page: Page, p: Prepared, registry: Registry): Promise<void> {
  if (p.errors.length) throw new UserError(`TC có lỗi cú pháp, chạy \`npm run lint-tc\` để xem:\n${p.errors.join('\n')}`);
  if (p.pending) throw new PendingError('TC còn chỗ [?: …] chưa trả lời, chưa chạy được');
  const net = new NetTracker(page);
  const ctx: RunContext = { page, tc: p.tc, vars: new Map(), catalog, net, log: (m) => console.log(`[${p.tc.id}] ${m}`) };
  for (const step of p.steps) {
    const title = step.viaFlow ? `${step.raw}   (luồng ${step.viaFlow})` : step.raw;
    await test.step(title, async () => {
      const h = registry.find(step.action, step.component);
      if (!h) throw new UserError(`chưa có keyword cho ${step.action} | ${step.component ?? '?'}`);
      await h.run(ctx, step);
    });
  }
}
