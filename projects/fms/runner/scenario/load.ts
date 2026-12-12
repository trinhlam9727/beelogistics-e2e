import readXlsxFile from 'read-excel-file/node';

export type FlowType = 'FCL' | 'LCL' | 'AIR';
export type TransportMode = 'Sea' | 'Air';

export interface ScenarioRow {
  id: string;
  flow: FlowType;
  sample: string;
  mode: TransportMode;
  pol: string;
  pod: string;
  container: string;
  containerQty: number;
  grossWeightKg: number;
  volumeCbm: number;
  customer: string;
  carrier: string;
  agent: string;
  tags: string[];
  auto: boolean;
  /** Cột mở rộng tùy chọn: số kiện, loại hàng, ghi chú */
  packages: number;
  commodityType: string;
  commodity: string;
  shippingType: string;
  note: string;
}

export interface ScenarioChargeRow {
  scenario: string;
  chargeCode: string;
  search: string;
  calcMethod: 'Per Unit' | 'Flat rate';
  unit: string;
  qty: number;
  currency: 'VND' | 'USD';
  cost: number;
  selling: number;
  vat: number;
  side: 'AR' | 'AP';
  partyGroup: string;
}

export interface ScenarioPartyRow {
  scenario: string;
  role: string;
  partnerCode: string;
  search: string;
  match: string;
  proxy: boolean;
}

export interface ScenarioReceiptRow {
  id: string;
  scenario: string;
  sourceInvoice: string;
  sourceCurrency: 'VND' | 'USD';
  receiptCurrency: 'VND' | 'USD';
  amount: number;
  sellingRate: number;
  overrideRate?: number;
  expectedStatus: 'Unlinked' | 'Partial' | 'Matched' | 'Over';
  knownBug: string;
  auto: boolean;
}

export interface ScenarioBundle {
  file: string;
  scenarios: ScenarioRow[];
  charges: ScenarioChargeRow[];
  parties: ScenarioPartyRow[];
  receipts: ScenarioReceiptRow[];
}

const txt = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : 0;
};

function indexMap(headers: unknown[]) {
  const m = new Map<string, number>();
  headers.forEach((h, i) => {
    const key = txt(h).toLowerCase();
    if (key) m.set(key, i);
  });
  return (name: string) => m.get(name.toLowerCase()) ?? -1;
}

/** Đọc scenarios/e2e.xlsx theo tên cột ở các sheet: Scenarios, Charges, Parties và Receipts (tùy chọn) */
export async function loadScenarios(file = 'scenarios/e2e.xlsx'): Promise<ScenarioBundle> {
  const sheets = (await readXlsxFile(file)) as { sheet: string; data: unknown[][] }[];
  const byName = new Map(sheets.map((s) => [s.sheet.trim().toLowerCase(), s.data]));

  const scData = byName.get('scenarios') ?? [];
  const chData = byName.get('charges') ?? [];
  const ptData = byName.get('parties') ?? [];
  const rcData = byName.get('receipts') ?? [];

  const scenarios: ScenarioRow[] = [];
  if (scData.length > 1) {
    const col = indexMap(scData[0]);
    for (let r = 1; r < scData.length; r++) {
      const row = scData[r];
      const id = txt(row[col('ID')]);
      if (!id) continue;
      const autoRaw = txt(row[col('Auto')]).toLowerCase();
      scenarios.push({
        id,
        flow: txt(row[col('Luồng')]).toUpperCase() as FlowType,
        sample: txt(row[col('Sample')]),
        mode: (txt(row[col('Mode')]) || 'Sea') as TransportMode,
        pol: txt(row[col('POL')]).toUpperCase(),
        pod: txt(row[col('POD')]).toUpperCase(),
        container: txt(row[col('Container')]),
        containerQty: num(row[col('Số lượng')]),
        grossWeightKg: num(row[col('KG')]),
        volumeCbm: num(row[col('CBM')]),
        customer: txt(row[col('Khách')]),
        carrier: txt(row[col('Carrier')]),
        agent: txt(row[col('Agent')]),
        tags: txt(row[col('Tag')])
          .split(/[,\s]+/)
          .map((t) => t.trim())
          .filter(Boolean),
        auto: autoRaw === 'yes' || autoRaw === 'y' || autoRaw === 'true',
        packages: col('Số kiện') >= 0 ? num(row[col('Số kiện')]) : 0,
        commodityType: col('Loại hàng') >= 0 ? txt(row[col('Loại hàng')]) : 'Hàng thường (General)',
        commodity: col('Hàng hóa') >= 0 ? txt(row[col('Hàng hóa')]) : 'GARMENTS',
        shippingType: col('Shipping Type') >= 0 ? txt(row[col('Shipping Type')]) : '',
        note: col('Ghi chú') >= 0 ? txt(row[col('Ghi chú')]) : '',
      });
    }
  }

  const charges: ScenarioChargeRow[] = [];
  if (chData.length > 1) {
    const col = indexMap(chData[0]);
    for (let r = 1; r < chData.length; r++) {
      const row = chData[r];
      const scenario = txt(row[col('Scenario')]);
      if (!scenario) continue;
      charges.push({
        scenario,
        chargeCode: txt(row[col('Charge code')]),
        search: col('Search') >= 0 ? txt(row[col('Search')]) : '',
        calcMethod: (txt(row[col('Cách tính')]) || 'Flat rate') as 'Per Unit' | 'Flat rate',
        unit: txt(row[col('Unit')]),
        qty: num(row[col('Qty')]) || 1,
        currency: (txt(row[col('Tiền tệ')]).toUpperCase() || 'VND') as 'VND' | 'USD',
        cost: num(row[col('Cost')]),
        selling: num(row[col('Selling')]),
        vat: num(row[col('VAT')]),
        side: (txt(row[col('AR/AP')]).toUpperCase() || 'AR') as 'AR' | 'AP',
        partyGroup: col('Nhóm bên') >= 0 ? txt(row[col('Nhóm bên')]) : '',
      });
    }
  }

  const parties: ScenarioPartyRow[] = [];
  if (ptData.length > 1) {
    const col = indexMap(ptData[0]);
    for (let r = 1; r < ptData.length; r++) {
      const row = ptData[r];
      const scenario = txt(row[col('Scenario')]);
      if (!scenario) continue;
      const proxyRaw = col('Proxy') >= 0 ? txt(row[col('Proxy')]).toLowerCase() : '';
      parties.push({
        scenario,
        role: txt(row[col('Vai')]),
        partnerCode: txt(row[col('Partner code')]),
        search: col('Search') >= 0 ? txt(row[col('Search')]) : '',
        match: col('Match') >= 0 ? txt(row[col('Match')]) : '',
        proxy: proxyRaw === 'yes' || proxyRaw === 'y' || proxyRaw === 'true',
      });
    }
  }

  const receipts: ScenarioReceiptRow[] = [];
  if (rcData.length > 1) {
    const col = indexMap(rcData[0]);
    for (let r = 1; r < rcData.length; r++) {
      const row = rcData[r];
      const id = txt(row[col('ID')]);
      if (!id) continue;
      const autoRaw = col('Auto') >= 0 ? txt(row[col('Auto')]).toLowerCase() : '';
      const ovrRaw = col('OverrideRate') >= 0 ? txt(row[col('OverrideRate')]) : '';
      receipts.push({
        id,
        scenario: txt(row[col('Scenario')]),
        sourceInvoice: txt(row[col('SourceInvoice')]),
        sourceCurrency: (txt(row[col('SourceCurrency')]).toUpperCase() || 'VND') as 'VND' | 'USD',
        receiptCurrency: (txt(row[col('ReceiptCurrency')]).toUpperCase() || 'VND') as 'VND' | 'USD',
        amount: num(row[col('Amount')]),
        sellingRate: num(row[col('SellingRate')]),
        overrideRate: ovrRaw ? num(ovrRaw) : undefined,
        expectedStatus: (txt(row[col('ExpectedStatus')]) || 'Matched') as ScenarioReceiptRow['expectedStatus'],
        knownBug: col('KnownBug') >= 0 ? txt(row[col('KnownBug')]) : '',
        auto: autoRaw === 'yes' || autoRaw === 'y' || autoRaw === 'true',
      });
    }
  }

  return { file, scenarios, charges, parties, receipts };
}
