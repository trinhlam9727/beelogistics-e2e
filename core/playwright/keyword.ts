import { test as baseTest } from '@playwright/test';
import * as path from 'node:path';
import { loadTestCases, tcFile } from '../runner/excel/load';
import { moduleUnits } from '../workbench/modules';
import { buildRegistry } from '../runner/keywords';
import { prepare } from '../runner/core/prepare';
import { runSteps } from '../runner/core/runner';
import { writeReasons } from '../runner/core/impact';
import { loadProject } from '../project';
import { inProject } from '../paths';
import { irreversibleAllowed, irreversibleSteps } from '../guard';

/**
 * Spec động: mỗi testcase `[Auto: Yes]` trong file Excel (biến TC_FILE) thành một test.
 * Tên test = mã TC + Summary; tên từng bước = dòng gốc trong Excel.
 * TC có keyword chưa hỗ trợ hoặc còn [?: …] được bỏ qua (skip) kèm lý do, không tính là fail.
 * Testcase keyword chỉ cần catalog nhãn của project, không cần page object (S.3.3).
 *
 * Project có fixture riêng thì truyền `test` của mình vào; không có thì dùng test của Playwright.
 */
export function defineKeywordTests(test: typeof baseTest = baseTest) {
  const project = loadProject();
  const registry = buildRegistry();
  const file = tcFile();
  // Module/submodule lấy từ config/modules.json theo file Excel đang chạy; file ngoài module dùng bảng cũ của project
  const unit = moduleUnits().find((u) => path.resolve(inProject(u.file)) === path.resolve(inProject(file)));
  const stateChange = project.stateChangeIdPattern ? new RegExp(project.stateChangeIdPattern) : null;

  for (const tc of loadTestCases()) {
    if (tc.auto !== 'Yes') continue;
    const p = prepare(tc, registry);
    const mod = unit ? `@${unit.moduleId.toLowerCase()}` : project.legacyModuleTags?.[tc.id.split('-')[1]] ?? '@other';
    // @ghi-du-lieu: có bước lưu/đổi dữ liệu (runner/core/impact.ts); chế độ người mới loại các test này
    const writes = writeReasons(p.steps).length > 0;
    // S.2.6: bước không đảo ngược theo danh sách của project; chỉ chạy khi máy tự đặt ALLOW_IRREVERSIBLE=1
    const irreversible = irreversibleSteps(p.steps, project);
    const tags = ['@auto', mod, ...(stateChange?.test(tc.id) ? ['@state-change'] : []), ...(writes ? ['@ghi-du-lieu'] : []), ...(irreversible.length ? ['@khong-dao-nguoc'] : []), tc.priority === 'P1' ? '@smoke' : '@regression', ...(tc.priority ? [`@${tc.priority}`] : [])];
    const annotation = [{ type: 'module', description: unit?.label ?? 'Khác' }, { type: 'tcFile', description: file.replace(/\\/g, '/') }];
    test(`${tc.id} ${tc.summary}`, { tag: tags, annotation }, async ({ page }) => {
      test.skip(p.pending, 'Còn chỗ [?: …] chưa trả lời');
      test.skip(p.errors.length === 0 && p.unsupported.length > 0, `Chưa hỗ trợ keyword: ${p.unsupported.join('; ')}`);
      test.skip(irreversible.length > 0 && !irreversibleAllowed(), `Có bước không đảo ngược (${irreversible.join('; ')}): cần Lead duyệt và đặt ALLOW_IRREVERSIBLE=1 trên máy`);
      // Lỗi đã biết: test viết với kết quả đúng và dự kiến fail; nếu bỗng pass thì báo để gỡ nhãn Bug-known
      test.fail(tc.bugKnown, 'Bug-known: xem cột Note và BugID của TC');
      await runSteps(page, p, registry);
    });
  }
}
