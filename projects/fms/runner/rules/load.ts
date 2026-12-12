import readXlsxFile from 'read-excel-file/node';

export type RuleType = 'valid' | 'forbidden' | 'cascade';

export interface StatusTransitionRuleRow {
  id: string;
  entity: string;
  from: string;
  action: string;
  expected: string;
  outcome0412: string;
  bugId: string;
  ruleType: RuleType;
  auto: boolean;
}

export interface OrderBcCascadeRuleRow {
  id: string;
  object: string;
  from: string;
  action: string;
  expectedTo: string;
  cascadeExpected: string;
  source: string;
  ruleRef: string;
  bugId: string;
  auto: boolean;
}

export interface InquiryQuotationRuleRow {
  id: string;
  seq: number;
  event: string;
  quotationStageStatus: string;
  expectedInquiry: string;
  appTodayInquiry: string;
  settled: boolean;
  bugId: string;
  baId: string;
  auto: boolean;
}

export interface RulesBundle {
  file: string;
  statusTransitions: StatusTransitionRuleRow[];
  orderBcCascade: OrderBcCascadeRuleRow[];
  inquiryQuotation: InquiryQuotationRuleRow[];
}

const txt = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : 0;
};
const isYes = (v: unknown) => {
  const s = txt(v).toLowerCase();
  return s === 'yes' || s === 'y' || s === 'true';
};

function indexMap(headers: unknown[]) {
  const m = new Map<string, number>();
  headers.forEach((h, i) => {
    const key = txt(h).toLowerCase();
    if (key) m.set(key, i);
  });
  return (name: string) => m.get(name.toLowerCase()) ?? -1;
}

/** Đọc rules/state-machine.xlsx gồm 3 sheet: StatusTransitions, OrderBCCascade, InquiryQuotation */
export async function loadRules(file = 'rules/state-machine.xlsx'): Promise<RulesBundle> {
  const sheets = (await readXlsxFile(file)) as { sheet: string; data: unknown[][] }[];
  const byName = new Map(sheets.map((s) => [s.sheet.trim().toLowerCase(), s.data]));

  const stData = byName.get('statustransitions') ?? [];
  const cscData = byName.get('orderbccascade') ?? [];
  const iqData = byName.get('inquiryquotation') ?? [];

  const statusTransitions: StatusTransitionRuleRow[] = [];
  if (stData.length > 1) {
    const col = indexMap(stData[0]);
    for (let r = 1; r < stData.length; r++) {
      const row = stData[r];
      const id = txt(row[col('ID')]);
      if (!id) continue;
      statusTransitions.push({
        id,
        entity: txt(row[col('Entity')]),
        from: txt(row[col('From')]),
        action: txt(row[col('Action')]),
        expected: txt(row[col('Expected')]),
        outcome0412: txt(row[col('Outcome0412')]),
        bugId: txt(row[col('BugID')]),
        ruleType: (txt(row[col('RuleType')]).toLowerCase() || 'valid') as RuleType,
        auto: isYes(row[col('Auto')]),
      });
    }
  }

  const orderBcCascade: OrderBcCascadeRuleRow[] = [];
  if (cscData.length > 1) {
    const col = indexMap(cscData[0]);
    for (let r = 1; r < cscData.length; r++) {
      const row = cscData[r];
      const id = txt(row[col('ID')]);
      if (!id) continue;
      orderBcCascade.push({
        id,
        object: txt(row[col('Object')]),
        from: txt(row[col('From')]),
        action: txt(row[col('Action')]),
        expectedTo: txt(row[col('ExpectedTo')]),
        cascadeExpected: txt(row[col('CascadeExpected')]),
        source: txt(row[col('Source')]),
        ruleRef: txt(row[col('RuleRef')]),
        bugId: txt(row[col('BugID')]),
        auto: isYes(row[col('Auto')]),
      });
    }
  }

  const inquiryQuotation: InquiryQuotationRuleRow[] = [];
  if (iqData.length > 1) {
    const col = indexMap(iqData[0]);
    for (let r = 1; r < iqData.length; r++) {
      const row = iqData[r];
      const id = txt(row[col('ID')]);
      if (!id) continue;
      inquiryQuotation.push({
        id,
        seq: num(row[col('Seq')]),
        event: txt(row[col('Event')]),
        quotationStageStatus: txt(row[col('QuotationStageStatus')]),
        expectedInquiry: txt(row[col('ExpectedInquiry')]),
        appTodayInquiry: txt(row[col('AppTodayInquiry')]),
        settled: isYes(row[col('Settled')]),
        bugId: txt(row[col('BugID')]),
        baId: txt(row[col('BaID')]),
        auto: isYes(row[col('Auto')]),
      });
    }
  }

  return { file, statusTransitions, orderBcCascade, inquiryQuotation };
}
