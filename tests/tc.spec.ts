import { test } from '@fixtures';
import { loadTestCases } from '../runner/excel/load';
import { buildRegistry } from '../runner/keywords';
import { prepare } from '../runner/core/prepare';
import { runSteps } from '../runner/core/runner';

/**
 * Spec động: mỗi testcase `[Auto: Yes]` trong file Excel (biến TC_FILE) thành một test.
 * Tên test = mã TC + Summary; tên từng bước = dòng gốc trong Excel.
 * TC có keyword chưa hỗ trợ hoặc còn [?: …] được bỏ qua (skip) kèm lý do, không tính là fail.
 *
 * Ví dụ:
 *   npx playwright test tests/tc.spec.ts --project=chromium --no-deps --grep "TC-PRS-BV-00[345]" --repeat-each=5
 */
const MODULE_TAG: Record<string, string> = { PRS: '@partner', CS: '@partner', CU: '@partner' };

const registry = buildRegistry();

for (const tc of loadTestCases()) {
  if (tc.auto !== 'Yes') continue;
  const p = prepare(tc, registry);
  const mod = MODULE_TAG[tc.id.split('-')[1]] ?? '@other';
  const tags = ['@auto', mod, ...(/-CS-\d+$/.test(tc.id) ? ['@state-change'] : []), tc.priority === 'P1' ? '@smoke' : '@regression', ...(tc.priority ? [`@${tc.priority}`] : [])];

  test(`${tc.id} ${tc.summary}`, { tag: tags }, async ({ page }) => {
    test.skip(p.pending, 'Còn chỗ [?: …] chưa trả lời');
    test.skip(p.errors.length === 0 && p.unsupported.length > 0, `Chưa hỗ trợ keyword: ${p.unsupported.join('; ')}`);
    // Lỗi đã biết: test viết với kết quả đúng và dự kiến fail; nếu bỗng pass thì báo để gỡ nhãn Bug-known
    test.fail(tc.bugKnown, 'Bug-known: xem cột Note và BugID của TC');
    await runSteps(page, p, registry);
  });
}
