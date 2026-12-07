/**
 * Kiểm tra cấu trúc và tính hợp lệ của scenarios/e2e.xlsx (GĐ1.2).
 * Chạy: npm run lint-scenarios
 */
import * as fs from 'node:fs';
import { loadScenarios } from '../runner/scenario/load';

async function main() {
  const file = process.argv[2] ?? 'scenarios/e2e.xlsx';
  if (!fs.existsSync(file)) {
    console.error(`Không tìm thấy file kịch bản: ${file}`);
    process.exit(1);
  }

  const bundle = await loadScenarios(file);
  const errors: string[] = [];
  const seen = new Set<string>();

  if (bundle.scenarios.length === 0) errors.push('Sheet Scenarios không có dòng dữ liệu nào.');

  for (const s of bundle.scenarios) {
    if (seen.has(s.id)) errors.push(`Trùng ID kịch bản: ${s.id}`);
    seen.add(s.id);
    if (!['FCL', 'LCL', 'AIR'].includes(s.flow)) errors.push(`${s.id}: Luồng "${s.flow}" không hợp lệ (FCL/LCL/AIR)`);
    if (!['Sea', 'Air'].includes(s.mode)) errors.push(`${s.id}: Mode "${s.mode}" không hợp lệ (Sea/Air)`);
    if (!/^[A-Z0-9]{5}$/.test(s.pol)) errors.push(`${s.id}: POL "${s.pol}" phải là mã cảng/sân bay 5 ký tự`);
    if (!/^[A-Z0-9]{5}$/.test(s.pod)) errors.push(`${s.id}: POD "${s.pod}" phải là mã cảng/sân bay 5 ký tự`);
    if (s.grossWeightKg < 0 || s.volumeCbm < 0) errors.push(`${s.id}: KG/CBM không được âm`);
    if (s.flow === 'FCL' && !s.container) errors.push(`${s.id}: Luồng FCL bắt buộc có Container`);
    const scCharges = bundle.charges.filter((c) => c.scenario === s.id);
    if (s.auto && scCharges.length === 0) errors.push(`${s.id}: Kịch bản Auto = Yes nhưng thiếu dòng phí ở sheet Charges`);
  }

  for (const c of bundle.charges) {
    if (!seen.has(c.scenario)) errors.push(`Sheet Charges tham chiếu Scenario không tồn tại: ${c.scenario}`);
    if (!c.chargeCode && !c.search) errors.push(`Charge của ${c.scenario} thiếu cả Charge code và Search`);
    if (!['Per Unit', 'Flat rate'].includes(c.calcMethod)) errors.push(`${c.scenario} (${c.chargeCode || c.search}): Cách tính "${c.calcMethod}" phải là Per Unit hoặc Flat rate`);
    if (!['VND', 'USD'].includes(c.currency)) errors.push(`${c.scenario}: Tiền tệ "${c.currency}" phải là VND hoặc USD`);
    if (!['AR', 'AP'].includes(c.side)) errors.push(`${c.scenario}: AR/AP "${c.side}" không hợp lệ`);
  }

  for (const p of bundle.parties) {
    if (!seen.has(p.scenario)) errors.push(`Sheet Parties tham chiếu Scenario không tồn tại: ${p.scenario}`);
    if (!p.role) errors.push(`Sheet Parties dòng ${p.scenario} thiếu Vai`);
  }

  const seenRcp = new Set<string>();
  for (const r of bundle.receipts) {
    if (seenRcp.has(r.id)) errors.push(`Trùng ID phiếu thu ở sheet Receipts: ${r.id}`);
    seenRcp.add(r.id);
    if (!seen.has(r.scenario)) errors.push(`Sheet Receipts (${r.id}) tham chiếu Scenario không tồn tại: ${r.scenario}`);
    if (!r.sourceInvoice) errors.push(`Sheet Receipts (${r.id}) thiếu SourceInvoice`);
    if (!['VND', 'USD'].includes(r.sourceCurrency)) errors.push(`${r.id}: SourceCurrency "${r.sourceCurrency}" phải là VND hoặc USD`);
    if (!['VND', 'USD'].includes(r.receiptCurrency)) errors.push(`${r.id}: ReceiptCurrency "${r.receiptCurrency}" phải là VND hoặc USD`);
    if (r.amount <= 0) errors.push(`${r.id}: Amount phải > 0`);
    if (!['Unlinked', 'Partial', 'Matched', 'Over'].includes(r.expectedStatus)) {
      errors.push(`${r.id}: ExpectedStatus "${r.expectedStatus}" phải là Unlinked/Partial/Matched/Over`);
    }
  }

  if (errors.length > 0) {
    console.error('Lint kịch bản thất bại:\n' + errors.map((e) => `  - ${e}`).join('\n'));
    process.exit(1);
  }

  const autoCount = bundle.scenarios.filter((s) => s.auto).length;
  console.log(
    `Lint kịch bản OK (${file}): ${bundle.scenarios.length} kịch bản (${autoCount} Auto = Yes), ${bundle.charges.length} dòng phí, ${bundle.parties.length} bên, ${bundle.receipts.length} phiếu thu.`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
