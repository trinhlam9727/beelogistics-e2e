import { lintAll, loadPlans, loadSuites } from '../workbench/store';

const findings = lintAll();
for (const f of findings) console.log(`${f.level === 'error' ? '✗' : '!'} ${f.kind} ${f.id}: ${f.message}`);
const errors = findings.filter((f) => f.level === 'error').length;
if (errors) {
  console.error(`Lint QA lỗi: ${errors} lỗi (qa/suites.json, qa/plans.json)`);
  process.exit(1);
}
console.log(`Lint QA OK: ${loadSuites().length} suite, ${loadPlans().length} plan, ${findings.length} cảnh báo.`);
