import { test } from '@fixtures';
import { dates, SMOKE_PREFIX } from '@data/smoke-e2e';
import { loadScenariosSync } from '../runner/scenario/sync';
import { ACTION_REGISTRY } from '../actions/registry';
import type { ActionContext, FlowMap } from '../actions/types';
import flowsJson from '../flows/e2e.json';

/**
 * Spec động E2E (GĐ1.4): đọc các dòng Auto = Yes trong scenarios/e2e.xlsx và chạy theo luồng trong flows/e2e.json.
 */
const flows = flowsJson as FlowMap;
const bundle = loadScenariosSync();

for (const scenario of bundle.scenarios) {
  if (!scenario.auto) continue;
  const steps = flows[scenario.flow];
  const tags = scenario.tags.length > 0 ? scenario.tags : ['@e2e'];

  test(`${scenario.id} [Dynamic ${scenario.flow}] ${scenario.sample}`, { tag: [...tags, '@dynamic'] }, async ({ as }) => {
    test.skip(!steps || steps.length === 0, `Luồng ${scenario.flow} chưa được cấu hình trong flows/e2e.json`);
    test.setTimeout(scenario.flow === 'LCL' ? 30 * 60_000 : 20 * 60_000);

    const day = dates();
    const tag = `${SMOKE_PREFIX}_${scenario.flow}_${day.crd.replace(/-/g, '')}`;
    const docs: Record<string, string> = {};
    const ctx: ActionContext = {
      tag,
      dates: day,
      scenario,
      charges: bundle.charges.filter((c) => c.scenario === scenario.id),
      parties: bundle.parties.filter((p) => p.scenario === scenario.id),
      docs,
      as,
      note: (k, v) => {
        docs[k] = v;
        test.info().annotations.push({ type: k, description: v });
        console.log(`  · [${scenario.id}] ${k}: ${v}`);
      },
    };

    for (const step of steps) {
      const handler = ACTION_REGISTRY[step.action];
      if (!handler) throw new Error(`Không tìm thấy action "${step.action}" trong ACTION_REGISTRY`);
      await test.step(step.title, async () => {
        const page = await as(step.role);
        await handler(page, ctx);
      });
    }
  });
}
