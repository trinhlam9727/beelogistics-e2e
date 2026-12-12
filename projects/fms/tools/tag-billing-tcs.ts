/**
 * GĐ3.3: Rà soát bộ TC Receipt (62 TC trong TC_RECEIPT-cap-nhat-0712.xlsx)
 * và bộ VAT (16 TC trong TC-Receipt-VAT-PaymentProposal-Voucher-0712.xlsx),
 * gắn thẻ [Auto: Yes] / [Auto: No] và xuất báo cáo + Excel đánh giá.
 *
 * Chạy: npm run billing:audit
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import readXlsxFile from 'read-excel-file/node';
import writeXlsxFile, { type Row } from 'write-excel-file/node';

interface TaggedRow {
  source: 'TC_RECEIPT' | 'VAT Invoice';
  id: string;
  group: string;
  title: string;
  priority: string;
  status0712: string;
  bugOrQ: string;
  auto: 'Yes' | 'No';
  reason: string;
}

const txt = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());

function classifyTc(row: {
  source: 'TC_RECEIPT' | 'VAT Invoice';
  id: string;
  title: string;
  status0712: string;
  bugOrQ: string;
  mixCurrency?: string;
}): { auto: 'Yes' | 'No'; reason: string } {
  const combined = `${row.title} ${row.status0712} ${row.bugOrQ}`.toLowerCase();

  if (/ngoài phạm vi|coming soon|payment proposal|payment voucher/.test(combined)) {
    return { auto: 'No', reason: 'Ngoài phạm vi release / chưa xây dựng trên app' };
  }
  if (/e-invoice|sync e-invoice|hóa đơn điện tử|xml|pdf|ký số/.test(combined)) {
    return { auto: 'No', reason: 'Liên quan hệ thống hóa đơn điện tử ngoài / bản in PDF' };
  }
  if (/chênh lệch tỷ giá|fx diff|lãi\/lỗ tỷ giá|bị coi là tiền thừa/.test(combined) && /070|071|072|bug-rcv-01/.test(combined)) {
    return { auto: 'No', reason: 'Chờ chốt xử lý chênh lệch tỷ giá (GĐ3)' };
  }
  if (/q-rcv-|q-vat-|chờ ba|chưa chốt|chờ xác nhận/.test(combined) && !/đã chốt|đã trả lời/.test(combined)) {
    return { auto: 'No', reason: 'Đang chờ BA xác nhận quy tắc' };
  }
  if (/usd.*cors|401|blocked/.test(combined) && /not run|blocked/.test(row.status0712.toLowerCase())) {
    return { auto: 'No', reason: 'Đang Blocked trên TEST (chưa chạy tay xác nhận)' };
  }
  if (/bug-vat-01|bug-vat-02|bug-vat-03/.test(combined)) {
    return { auto: 'Yes', reason: 'Tự động hóa được bằng test.fail gắn BugID đã chốt' };
  }
  if (/bug-rcv-/.test(combined)) {
    return { auto: 'Yes', reason: 'Chạy tự động qua sheets Receipts / Oracle kèm BugID' };
  }
  return { auto: 'Yes', reason: 'Có thể kiểm tự động qua Oracle + Billing POM' };
}

async function main() {
  const rcpPath = 'docs/qa-release-0812/billing-0712/TC_RECEIPT-cap-nhat-0712.xlsx';
  const vatPath = 'docs/qa-release-0812/billing-0712/TC-Receipt-VAT-PaymentProposal-Voucher-0712.xlsx';

  const rcpSheets = (await readXlsxFile(rcpPath)) as { sheet: string; data: unknown[][] }[];
  const vatSheets = (await readXlsxFile(vatPath)) as { sheet: string; data: unknown[][] }[];

  const rcpSheet = rcpSheets.find((s) => s.sheet === 'TC_RECEIPT');
  const vatSheet = vatSheets.find((s) => s.sheet === 'VAT Invoice');

  const tagged: TaggedRow[] = [];

  if (rcpSheet && rcpSheet.data.length > 1) {
    const h = rcpSheet.data[0].map(txt);
    const cId = h.indexOf('ID');
    const cGrp = h.indexOf('Nhóm');
    const cTitle = h.indexOf('Tiêu đề');
    const cPri = h.indexOf('Ưu tiên');
    const cRes = h.indexOf('Kết quả 07/12');
    const cBug = h.indexOf('Bug / câu hỏi');

    for (let r = 1; r < rcpSheet.data.length; r++) {
      const row = rcpSheet.data[r];
      const id = txt(row[cId]);
      if (!id) continue;
      const title = txt(row[cTitle]);
      const status0712 = txt(row[cRes]);
      const bugOrQ = txt(row[cBug]);
      const cls = classifyTc({ source: 'TC_RECEIPT', id, title, status0712, bugOrQ });
      tagged.push({
        source: 'TC_RECEIPT',
        id,
        group: txt(row[cGrp]),
        title,
        priority: txt(row[cPri]),
        status0712,
        bugOrQ,
        auto: cls.auto,
        reason: cls.reason,
      });
    }
  }

  if (vatSheet && vatSheet.data.length > 1) {
    const h = vatSheet.data[0].map(txt);
    const cId = h.indexOf('ID');
    const cGrp = h.indexOf('Nhóm');
    const cTitle = h.indexOf('Tiêu đề');
    const cPri = h.indexOf('Ưu tiên');
    const cRes = h.indexOf('Kết quả');
    const cBug = h.indexOf('Bug / câu hỏi');

    for (let r = 1; r < vatSheet.data.length; r++) {
      const row = vatSheet.data[r];
      const id = txt(row[cId]);
      if (!id) continue;
      const title = txt(row[cTitle]);
      const status0712 = txt(row[cRes]);
      const bugOrQ = txt(row[cBug]);
      const cls = classifyTc({ source: 'VAT Invoice', id, title, status0712, bugOrQ });
      tagged.push({
        source: 'VAT Invoice',
        id,
        group: txt(row[cGrp]),
        title,
        priority: txt(row[cPri]),
        status0712,
        bugOrQ,
        auto: cls.auto,
        reason: cls.reason,
      });
    }
  }

  const rcpRows = tagged.filter((x) => x.source === 'TC_RECEIPT');
  const vatRows = tagged.filter((x) => x.source === 'VAT Invoice');
  const rcpAuto = rcpRows.filter((x) => x.auto === 'Yes').length;
  const vatAuto = vatRows.filter((x) => x.auto === 'Yes').length;

  const head = (cols: string[]): Row =>
    cols.map((value) => ({ value, fontWeight: 'bold' as const, backgroundColor: '#1F4E78', textColor: '#FFFFFF' }));

  const toSheetRows = (rows: TaggedRow[]): Row[] => [
    head(['ID', 'Nhóm', 'Tiêu đề', 'Ưu tiên', 'Kết quả 07/12', 'Bug / câu hỏi', 'AutoTag', 'Lý do phân loại']),
    ...rows.map((r) => [
      { value: r.id },
      { value: r.group },
      { value: r.title },
      { value: r.priority },
      { value: r.status0712 },
      { value: r.bugOrQ },
      { value: `[Auto: ${r.auto}]`, backgroundColor: r.auto === 'Yes' ? '#E2EFDA' : '#FFF2CC' },
      { value: r.reason },
    ]),
  ];

  const summaryRows: Row[] = [
    head(['Bộ TC', 'Tổng TC', '[Auto: Yes]', '[Auto: No]', 'Tỷ lệ Auto']),
    [
      { value: 'TC_RECEIPT (cap-nhat-0712)' },
      { value: rcpRows.length },
      { value: rcpAuto },
      { value: rcpRows.length - rcpAuto },
      { value: `${rcpRows.length ? Math.round((rcpAuto / rcpRows.length) * 100) : 0}%` },
    ],
    [
      { value: 'VAT Invoice (0712)' },
      { value: vatRows.length },
      { value: vatAuto },
      { value: vatRows.length - vatAuto },
      { value: `${vatRows.length ? Math.round((vatAuto / vatRows.length) * 100) : 0}%` },
    ],
  ];

  const xlsxOut = path.resolve('specs/Billing-Receipt-VAT-Assessment.xlsx');
  fs.mkdirSync(path.dirname(xlsxOut), { recursive: true });
  await writeXlsxFile([
    { sheet: 'Summary', data: summaryRows, columns: [28, 12, 14, 14, 14].map((width) => ({ width })) },
    { sheet: 'TC_RECEIPT_Tagged', data: toSheetRows(rcpRows), columns: [18, 18, 42, 10, 16, 36, 14, 42].map((width) => ({ width })) },
    { sheet: 'TC_VAT_Tagged', data: toSheetRows(vatRows), columns: [18, 18, 42, 10, 16, 36, 14, 42].map((width) => ({ width })) },
  ]).toFile(xlsxOut);

  const mdOut = path.resolve('docs/reports/billing-tc-assessment.md');
  fs.mkdirSync(path.dirname(mdOut), { recursive: true });
  const md = [
    '# Đánh giá & gắn thẻ Automation bộ Receipt + VAT (GĐ3.3)',
    '',
    `- **TC_RECEIPT**: ${rcpAuto}/${rcpRows.length} \`[Auto: Yes]\` (${rcpRows.length - rcpAuto} giữ \`[Auto: No]\`)`,
    `- **VAT Invoice**: ${vatAuto}/${vatRows.length} \`[Auto: Yes]\` (${vatRows.length - vatAuto} giữ \`[Auto: No]\`)`,
    '',
    '## Các ca giữ [Auto: No]',
    '',
    '| Bộ | ID | Tiêu đề | Lý do |',
    '| --- | --- | --- | --- |',
    ...tagged.filter((x) => x.auto === 'No').map((x) => `| ${x.source} | ${x.id} | ${x.title} | ${x.reason} |`),
  ].join('\n');
  fs.writeFileSync(mdOut, md + '\n', 'utf8');

  console.log(
    `Đã gắn thẻ Billing TC → ${path.relative(process.cwd(), xlsxOut)}: TC_RECEIPT ${rcpAuto}/${rcpRows.length} Auto, VAT ${vatAuto}/${vatRows.length} Auto.`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
