/**
 * Xem trước một testcase: các bước đã mở rộng luồng, câu hướng dẫn tiếng Việt, và bước nào chạy tự động được.
 *   npx tsx tools/preview-tc.ts "<file.xlsx>" TC-PRS-BV-013 [TC-PRS-FV-001 ...]
 *   npx tsx tools/preview-tc.ts "<file.xlsx>" --auto        (mọi TC [Auto: Yes])
 * Không mở trình duyệt, không đụng vào hệ thống.
 */
import { readTestCases } from '../runner/excel/reader';
import { buildRegistry } from '../runner/keywords';
import { describeStep } from '../runner/core/describe';
import { prepare } from '../runner/core/prepare';

async function main() {
  const a = process.argv.slice(2);
  const file = a.find((x) => /\.xlsx$/i.test(x));
  if (!file) {
    console.error('Cách dùng: npx tsx tools/preview-tc.ts "<file.xlsx>" <TC-ID ...> | --auto');
    process.exit(2);
  }
  const ids = a.filter((x) => /^TC-/.test(x));
  const all = await readTestCases(file);
  const chosen = a.includes('--auto') ? all.filter((t) => t.auto === 'Yes') : all.filter((t) => ids.includes(t.id));
  if (!chosen.length) {
    console.error('Không có TC nào được chọn (kiểm tra mã TC hoặc dùng --auto).');
    process.exit(1);
  }
  const reg = buildRegistry();
  for (const tc of chosen) {
    const p = prepare(tc, reg);
    console.log(`\n=== ${tc.id}  ${tc.summary}`);
    console.log(`Ưu tiên: ${tc.priority || '-'}   [Auto: ${tc.auto || '?'}]${tc.bugKnown ? '   Bug-known' : ''}`);
    if (tc.precondition) console.log(`Tiền điều kiện: ${tc.precondition.replace(/\s*\n\s*/g, ' / ')}`);
    if (tc.inputData) console.log(`Dữ liệu: ${tc.inputData.replace(/\s*\n\s*/g, ' / ')}`);
    p.steps.forEach((s, i) => {
      const ok = reg.canRun(s);
      console.log(`${String(i + 1).padStart(2)}. ${describeStep(s)}${ok ? '' : '    (chưa chạy tự động được)'}${s.viaFlow ? `   [luồng ${s.viaFlow}]` : ''}`);
    });
    if (tc.expected) console.log(`Kết quả mong đợi: ${tc.expected.replace(/\s*\n\s*/g, ' / ')}`);
    for (const e of p.errors) console.log(`LỖI ${e}`);
    if (p.pending) console.log('Còn chỗ [?: …] chưa trả lời.');
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
