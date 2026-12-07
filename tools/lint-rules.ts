/**
 * Kiểm tra hợp lệ file rules/state-machine.xlsx.
 * Chạy: npm run lint-rules
 */
import * as fs from 'node:fs';
import { loadRules } from '../runner/rules/load';

const BUG_RE = /^BUG-[A-Z0-9-]+$/;

async function main() {
  const file = process.argv[2] ?? 'rules/state-machine.xlsx';
  if (!fs.existsSync(file)) {
    console.error(`Không thấy file rules: ${file}`);
    process.exit(1);
  }

  const bundle = await loadRules(file);
  const errors: string[] = [];
  const seenIds = new Set<string>();

  const trackId = (sheet: string, id: string) => {
    if (!id) errors.push(`[${sheet}] Thiếu ID`);
    else if (seenIds.has(id)) errors.push(`[${sheet}] Trùng ID "${id}"`);
    else seenIds.add(id);
  };

  for (const r of bundle.statusTransitions) {
    trackId('StatusTransitions', r.id);
    if (!r.entity) errors.push(`[StatusTransitions:${r.id}] Thiếu Entity`);
    if (!r.action) errors.push(`[StatusTransitions:${r.id}] Thiếu Action`);
    if (!r.expected) errors.push(`[StatusTransitions:${r.id}] Thiếu Expected`);
    if (!['valid', 'forbidden', 'cascade'].includes(r.ruleType)) {
      errors.push(`[StatusTransitions:${r.id}] RuleType không hợp lệ: "${r.ruleType}"`);
    }
    for (const b of r.bugId.split(',').map((x) => x.trim()).filter(Boolean)) {
      if (!BUG_RE.test(b)) errors.push(`[StatusTransitions:${r.id}] BugID sai định dạng "${b}"`);
    }
  }

  for (const r of bundle.orderBcCascade) {
    trackId('OrderBCCascade', r.id);
    if (!r.object || !r.action || !r.expectedTo || !r.cascadeExpected) {
      errors.push(`[OrderBCCascade:${r.id}] Thiếu Object/Action/ExpectedTo/CascadeExpected`);
    }
    if (!r.ruleRef) errors.push(`[OrderBCCascade:${r.id}] Thiếu RuleRef`);
  }

  for (const r of bundle.inquiryQuotation) {
    trackId('InquiryQuotation', r.id);
    if (!r.event || !r.quotationStageStatus || !r.expectedInquiry) {
      errors.push(`[InquiryQuotation:${r.id}] Thiếu Event/QuotationStageStatus/ExpectedInquiry`);
    }
    if (!r.settled && r.auto) {
      errors.push(`[InquiryQuotation:${r.id}] Dòng chưa chốt (Settled=No, BA=${r.baId}) không được để Auto=Yes`);
    }
    for (const b of r.bugId.split(',').map((x) => x.trim()).filter(Boolean)) {
      if (!BUG_RE.test(b)) errors.push(`[InquiryQuotation:${r.id}] BugID sai định dạng "${b}"`);
    }
  }

  if (errors.length > 0) {
    console.error(`Lint rules thất bại (${errors.length} lỗi):`);
    for (const e of errors) console.error('  ✗ ' + e);
    process.exit(1);
  }

  const stAuto = bundle.statusTransitions.filter((x) => x.auto).length;
  const cscAuto = bundle.orderBcCascade.filter((x) => x.auto).length;
  const iqAuto = bundle.inquiryQuotation.filter((x) => x.auto).length;
  console.log(
    `Lint rules OK (${file}): StatusTransitions ${bundle.statusTransitions.length} (${stAuto} Auto), OrderBCCascade ${bundle.orderBcCascade.length} (${cscAuto} Auto), InquiryQuotation ${bundle.inquiryQuotation.length} (${iqAuto} Auto).`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
