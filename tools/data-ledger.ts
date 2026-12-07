/**
 * GĐ3.6: Sổ dữ liệu & kế hoạch dọn chứng từ AUTO_* đã tạo qua các lần chạy test.
 * Quét:
 * - `results/latest-results.json`
 * - `results/<runId>/results.json`
 * - `results/fin-audit-*` & `results/resolved-charge-codes.json`
 *
 * Xuất:
 * - `results/data-ledger.json`
 * - `results/data-ledger.md`
 *
 * Chạy: npm run ledger:scan
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface LedgerEntry {
  code: string;
  category: 'Inquiry' | 'Quotation' | 'Order' | 'BC' | 'Shipment' | 'Consol' | 'Job' | 'Billing' | 'Tariff' | 'Other';
  sourceFile: string;
  testId?: string;
  cleanupAction: 'Deactivate (Suggest Rate safe)' | 'Reverse / Cancel Draft' | 'Keep Evidence (Do not touch)' | 'Cancel / Void';
  evidenceOnly: boolean;
}

const CODE_PATTERNS: { re: RegExp; category: LedgerEntry['category']; cleanupAction: LedgerEntry['cleanupAction'] }[] = [
  { re: /\bAUTO_TRF_[A-Z0-9_-]+\b/g, category: 'Tariff', cleanupAction: 'Deactivate (Suggest Rate safe)' },
  { re: /\b(AUTO_FIN_[A-Z0-9_-]+|INV-\d{4}-\d{4}|SOA-\d{4}-\d{4}|RCP-\d{4}-\d{4}|VAT-[A-Z]+-\d{4}-\d{4})\b/g, category: 'Billing', cleanupAction: 'Reverse / Cancel Draft' },
  { re: /\bAUTO_(?:SMOKE|IQ|STS|CSC|AIR|FCL|LCL)_[A-Z0-9_-]+\b/g, category: 'Other', cleanupAction: 'Cancel / Void' },
  { re: /\bINQ-\d{4}-\d{4}\b/g, category: 'Inquiry', cleanupAction: 'Cancel / Void' },
  { re: /\bQ-\d{4}-\d{4}\b/g, category: 'Quotation', cleanupAction: 'Cancel / Void' },
  { re: /\bORD-\d{4}-\d{4}\b/g, category: 'Order', cleanupAction: 'Cancel / Void' },
  { re: /\b(?:BC|BKG)-\d{4}-\d{4}\b/g, category: 'BC', cleanupAction: 'Cancel / Void' },
  { re: /\bSHP_\d{4}_\d{4}\b/g, category: 'Shipment', cleanupAction: 'Cancel / Void' },
  { re: /\bCSL_\d{4}_\d{4}\b/g, category: 'Consol', cleanupAction: 'Cancel / Void' },
  { re: /\b(?:SEA|AIR)-\d{4}-\d{4}\b/g, category: 'Job', cleanupAction: 'Cancel / Void' },
  { re: /\bTF_\d{4}_\d{4}\b/g, category: 'Tariff', cleanupAction: 'Deactivate (Suggest Rate safe)' },
];

const EVIDENCE_PROTECTED = new Set(['AUTO_TRF_ACT01', 'TF_2612_0006', 'VAT-DRAFT-2612-0002', 'INV-2611-0007', 'INV-2612-0002']);

function walkJsonFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkJsonFiles(p, out);
    else if (ent.isFile() && ent.name.endsWith('.json') && ent.name !== 'data-ledger.json') out.push(p);
  }
  return out;
}

export function buildDataLedger(resultsDir = path.resolve('results')) {
  const files = walkJsonFiles(resultsDir);
  const byCode = new Map<string, LedgerEntry>();

  for (const file of files) {
    let raw = '';
    try {
      raw = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const rel = path.relative(process.cwd(), file).replace(/\\/g, '/');
    for (const pat of CODE_PATTERNS) {
      for (const m of raw.matchAll(pat.re)) {
        const code = m[0];
        if (!byCode.has(code)) {
          const isProtected = EVIDENCE_PROTECTED.has(code);
          byCode.set(code, {
            code,
            category: pat.category,
            sourceFile: rel,
            cleanupAction: isProtected ? 'Keep Evidence (Do not touch)' : pat.cleanupAction,
            evidenceOnly: isProtected,
          });
        }
      }
    }
  }

  const entries = [...byCode.values()].sort((a, b) => a.category.localeCompare(b.category) || a.code.localeCompare(b.code));
  const summary = {
    generatedAt: new Date().toISOString(),
    scannedFiles: files.length,
    totalEntities: entries.length,
    cleanableCount: entries.filter((e) => !e.evidenceOnly).length,
    protectedEvidenceCount: entries.filter((e) => e.evidenceOnly).length,
    entries,
  };

  fs.mkdirSync(resultsDir, { recursive: true });
  fs.writeFileSync(path.join(resultsDir, 'data-ledger.json'), JSON.stringify(summary, null, 2), 'utf8');

  const md = [
    '# Sổ Dữ Liệu Automation (`results/data-ledger.json`)',
    '',
    `- Quét: ${summary.scannedFiles} file JSON trong \`results/\``,
    `- Tổng chứng từ tìm thấy: **${summary.totalEntities}** (${summary.cleanableCount} có thể dọn, ${summary.protectedEvidenceCount} giữ làm bằng chứng bug)`,
    '',
    '| Mã chứng từ | Phân loại | Hành động dọn theo lô | Nguồn phát hiện |',
    '| --- | --- | --- | --- |',
    ...(entries.length
      ? entries.map((e) => `| \`${e.code}\` | ${e.category} | ${e.cleanupAction} | \`${e.sourceFile}\` |`)
      : ['| *(chưa có dữ liệu chạy TEST trong results/)* | – | Chạy `npm run test:smoke` / `tests/e2e.spec.ts` trên TEST rồi chạy lại `npm run ledger:scan` | – |']),
  ].join('\n');
  fs.writeFileSync(path.join(resultsDir, 'data-ledger.md'), md + '\n', 'utf8');

  return summary;
}

if (require.main === module) {
  const dryRun = process.argv.includes('--clean-dry-run');
  const res = buildDataLedger();
  console.log(
    `Data Ledger OK: quét ${res.scannedFiles} file JSON, ghi ${res.totalEntities} chứng từ (${res.cleanableCount} cần dọn, ${res.protectedEvidenceCount} giữ bằng chứng) → results/data-ledger.json`,
  );
  if (dryRun) {
    console.log('Dry-run plan:', res.entries.filter((e) => !e.evidenceOnly).map((e) => `${e.code} -> ${e.cleanupAction}`));
  }
}
