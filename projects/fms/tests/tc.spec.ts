import { test } from '@fixtures';
import * as path from 'node:path';
import { loadTestCases, TC_FILE } from '@qa/core/runner/excel/load';
import { moduleUnits } from '@qa/core/workbench/modules';
import { buildRegistry } from '@qa/core/runner/keywords';
import { prepare } from '@qa/core/runner/core/prepare';
import { runSteps } from '@qa/core/runner/core/runner';
import { writeReasons } from '@qa/core/runner/core/impact';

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
// G-08: module/submodule lấy từ config/modules.json theo file Excel đang chạy; file ngoài specs/modules dùng bảng cũ
const unit = moduleUnits().find((u) => path.resolve(u.file) === path.resolve(TC_FILE));

for (const tc of loadTestCases()) {
  if (tc.auto !== 'Yes') continue;
  const p = prepare(tc, registry);
  const mod = unit ? `@${unit.moduleId.toLowerCase()}` : MODULE_TAG[tc.id.split('-')[1]] ?? '@other';
  // @ghi-du-lieu: có bước lưu/đổi dữ liệu (runner/core/impact.ts); chế độ người mới loại các test này
  const writes = writeReasons(p.steps).length > 0;
  const tags = ['@auto', mod, ...(/-CS-\d+$/.test(tc.id) ? ['@state-change'] : []), ...(writes ? ['@ghi-du-lieu'] : []), tc.priority === 'P1' ? '@smoke' : '@regression', ...(tc.priority ? [`@${tc.priority}`] : [])];

  const annotation = [{ type: 'module', description: unit?.label ?? 'Khác' }, { type: 'tcFile', description: TC_FILE.replace(/\\/g, '/') }];
  test(`${tc.id} ${tc.summary}`, { tag: tags, annotation }, async ({ page }) => {
    test.skip(p.pending, 'Còn chỗ [?: …] chưa trả lời');
    test.skip(p.errors.length === 0 && p.unsupported.length > 0, `Chưa hỗ trợ keyword: ${p.unsupported.join('; ')}`);
    // Lỗi đã biết: test viết với kết quả đúng và dự kiến fail; nếu bỗng pass thì báo để gỡ nhãn Bug-known
    test.fail(tc.bugKnown, 'Bug-known: xem cột Note và BugID của TC');
    await runSteps(page, p, registry);
  });
}
