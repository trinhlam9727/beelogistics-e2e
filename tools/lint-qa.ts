import { lintAll, loadPlans, loadSuites } from '../workbench/store';
import { lintModules, moduleUnits } from '../workbench/modules';

const findings = lintAll();
for (const f of findings) console.log(`${f.level === 'error' ? '✗' : '!'} ${f.kind} ${f.id}: ${f.message}`);
const mod = lintModules();
for (const f of mod) console.log(`${f.level === 'error' ? '✗' : '!'} module ${f.where}: ${f.message}`);
const errors = findings.filter((f) => f.level === 'error').length + mod.filter((f) => f.level === 'error').length;
if (errors) {
  console.error(`Lint QA lỗi: ${errors} lỗi (qa/suites.json, qa/plans.json, config/modules.json)`);
  process.exit(1);
}
const warns = findings.length + mod.length;
console.log(`Lint QA OK: ${loadSuites().length} suite, ${loadPlans().length} plan, ${moduleUnits().length} file module, ${warns} cảnh báo.`);
