/**
 * Sinh scenarios/e2e.xlsx từ dữ liệu chuẩn trong test-data/smoke-e2e.ts (FCL, LCL, Air).
 * Chạy: npx tsx tools/export-scenarios.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import writeXlsxFile, { type Row } from 'write-excel-file/node';
import { AIR_C00001240, AIR_C00001266, FCL_C00001193, LCL_C00001224, PARTIES } from '../test-data/smoke-e2e';

const head = (cols: string[]): Row =>
  cols.map((value) => ({ value, fontWeight: 'bold' as const, backgroundColor: '#1F4E78', textColor: '#FFFFFF' }));

async function main() {
  const out = path.resolve('scenarios/e2e.xlsx');
  fs.mkdirSync(path.dirname(out), { recursive: true });

  const lclTotalPkg = LCL_C00001224.orders.reduce((s, o) => s + o.packages, 0);
  const lclTotalKg = LCL_C00001224.orders.reduce((s, o) => s + o.grossWeightKg, 0);
  const lclTotalCbm = Math.round(LCL_C00001224.orders.reduce((s, o) => s + o.volumeCbm, 0) * 100) / 100;

  const scenariosData: Row[] = [
    head(['ID', 'Luồng', 'Sample', 'Mode', 'POL', 'POD', 'Container', 'Số lượng', 'KG', 'CBM', 'Khách', 'Carrier', 'Agent', 'Tag', 'Auto', 'Số kiện', 'Loại hàng', 'Hàng hóa', 'Shipping Type', 'Ghi chú']),
    [
      { value: 'SCN-FCL-001' }, { value: 'FCL' }, { value: FCL_C00001193.sample }, { value: 'Sea' },
      { value: FCL_C00001193.origin }, { value: FCL_C00001193.destination }, { value: FCL_C00001193.container }, { value: FCL_C00001193.containerQty },
      { value: FCL_C00001193.grossWeightKg }, { value: FCL_C00001193.volumeCbm }, { value: FCL_C00001193.customerCode }, { value: 'ONE' },
      { value: 'EDGWORMNC' }, { value: '@smoke,@e2e,@fcl' }, { value: 'Yes' }, { value: FCL_C00001193.packages },
      { value: FCL_C00001193.commodityType }, { value: FCL_C00001193.commodity }, { value: FCL_C00001193.shippingType },
      { value: 'DN S00001197 Danavi' },
    ],
    [
      { value: 'SCN-LCL-001' }, { value: 'LCL' }, { value: LCL_C00001224.sample }, { value: 'Sea' },
      { value: LCL_C00001224.origin }, { value: LCL_C00001224.destination }, { value: '40GP' }, { value: 1 },
      { value: lclTotalKg }, { value: lclTotalCbm }, { value: 'FASGARBHA;DANASGN' }, { value: 'ONE' },
      { value: 'EDGWORMNC' }, { value: '@smoke,@e2e,@lcl' }, { value: 'Yes' }, { value: lclTotalPkg },
      { value: 'Hàng thường (General)' }, { value: 'GARMENTS' }, { value: LCL_C00001224.shippingType },
      { value: '2 HBL gom 1 Consol 40GP; allocation AP By CBM' },
    ],
    [
      { value: 'SCN-AIR-001' }, { value: 'AIR' }, { value: AIR_C00001266.sample }, { value: 'Air' },
      { value: AIR_C00001266.origin }, { value: AIR_C00001266.destination }, { value: '' }, { value: 0 },
      { value: AIR_C00001266.grossWeightKg }, { value: AIR_C00001266.volumeCbm }, { value: AIR_C00001266.parties.customer.testCode },
      { value: AIR_C00001266.parties.airline.search }, { value: AIR_C00001266.parties.agent.testCode }, { value: '@smoke,@e2e,@air' }, { value: 'Yes' },
      { value: AIR_C00001266.packages }, { value: AIR_C00001266.commodityType }, { value: AIR_C00001266.commodity }, { value: '' },
      { value: 'Air export HAN -> USIND (thay USCMH); DN S00001271/A' },
    ],
    [
      { value: 'SCN-AIR-002' }, { value: 'AIR' }, { value: AIR_C00001240.sample }, { value: 'Air' },
      { value: AIR_C00001240.origin }, { value: AIR_C00001240.destination }, { value: '' }, { value: 0 },
      { value: AIR_C00001240.grossWeightKg }, { value: 0 }, { value: AIR_C00001240.parties.customer.testCode },
      { value: '' }, { value: AIR_C00001240.parties.agent.testCode }, { value: '@smoke,@e2e,@air' }, { value: 'No' },
      { value: AIR_C00001240.packages }, { value: AIR_C00001240.commodityType }, { value: 'GARMENTS' }, { value: '' },
      { value: 'Cho bo sung airline carrier va tach AR khach VND / dai ly USD' },
    ],
  ];

  const chargesData: Row[] = [
    head(['Scenario', 'Charge code', 'Search', 'Cách tính', 'Unit', 'Qty', 'Tiền tệ', 'Cost', 'Selling', 'VAT', 'AR/AP', 'Nhóm bên']),
    ...[FCL_C00001193.freight, ...FCL_C00001193.charges].map((l) => [
      { value: 'SCN-FCL-001' }, { value: l.code }, { value: l.sampleName }, { value: l.calcMethod }, { value: l.unit },
      { value: l.qty }, { value: l.currency }, { value: l.cost }, { value: l.selling }, { value: l.tax }, { value: 'AR' }, { value: 'CUSTOMER' },
    ]),
    ...LCL_C00001224.orders.flatMap((o) =>
      o.charges.map((l) => [
        { value: 'SCN-LCL-001' }, { value: l.code }, { value: l.sampleName }, { value: l.calcMethod }, { value: l.unit },
        { value: l.qty }, { value: l.currency }, { value: l.cost }, { value: l.selling }, { value: l.tax }, { value: 'AR' }, { value: o.customerCode },
      ]),
    ),
    ...LCL_C00001224.consolCostUsd.map((l) => [
      { value: 'SCN-LCL-001' }, { value: l.code }, { value: l.name }, { value: 'Flat rate' }, { value: '' },
      { value: 1 }, { value: 'USD' }, { value: l.amount }, { value: 0 }, { value: 0 }, { value: 'AP' }, { value: 'CONSOL' },
    ]),
    ...AIR_C00001266.ar.map((l) => [
      { value: 'SCN-AIR-001' }, { value: l.code }, { value: l.search }, { value: l.calcMethod }, { value: l.unit },
      { value: l.qty }, { value: l.currency },
      { value: l.code === 'AIR_FREIGHT' ? 6.5 : Math.round(l.price * 0.8 * 100) / 100 },
      { value: l.price }, { value: l.tax }, { value: 'AR' }, { value: 'CUSTOMER' },
    ]),
    ...AIR_C00001266.ap.map((l) => [
      { value: 'SCN-AIR-001' }, { value: l.code }, { value: l.search }, { value: l.calcMethod }, { value: l.unit },
      { value: l.qty }, { value: l.currency }, { value: l.price }, { value: 0 }, { value: l.tax }, { value: 'AP' }, { value: 'COLOADER' },
    ]),
    ...AIR_C00001240.arCustomer.map((l) => [
      { value: 'SCN-AIR-002' }, { value: l.code }, { value: l.search }, { value: l.calcMethod }, { value: l.unit },
      { value: l.qty }, { value: l.currency }, { value: Math.round(l.price * 0.8) }, { value: l.price }, { value: l.tax }, { value: 'AR' }, { value: 'CUSTOMER' },
    ]),
    ...AIR_C00001240.arAgent.map((l) => [
      { value: 'SCN-AIR-002' }, { value: l.code }, { value: l.search }, { value: l.calcMethod }, { value: l.unit },
      { value: l.qty }, { value: l.currency }, { value: Math.round(l.price * 0.8 * 100) / 100 }, { value: l.price }, { value: l.tax }, { value: 'AR' }, { value: 'AGENT' },
    ]),
  ];

  const partiesData: Row[] = [
    head(['Scenario', 'Vai', 'Partner code', 'Search', 'Match', 'Proxy']),
    [
      { value: 'SCN-FCL-001' }, { value: 'SHIPPER' }, { value: 'SANVNSGN' }, { value: PARTIES.sanme.search }, { value: PARTIES.sanme.match.source }, { value: 'No' },
    ],
    [
      { value: 'SCN-FCL-001' }, { value: 'CONSIGNEE' }, { value: 'SANMNC' }, { value: PARTIES.sanaTrading.search }, { value: PARTIES.sanaTrading.match.source }, { value: 'No' },
    ],
    [
      { value: 'SCN-FCL-001' }, { value: 'AGENT' }, { value: 'EDGWORMNC' }, { value: PARTIES.ewl.search }, { value: PARTIES.ewl.match.source }, { value: 'No' },
    ],
    [
      { value: 'SCN-FCL-001' }, { value: 'CARRIER' }, { value: 'ONE' }, { value: PARTIES.oneCarrier.search }, { value: PARTIES.oneCarrier.match.source }, { value: 'No' },
    ],
    [
      { value: 'SCN-LCL-001' }, { value: 'AGENT' }, { value: 'EDGWORMNC' }, { value: PARTIES.ewl.search }, { value: PARTIES.ewl.match.source }, { value: 'No' },
    ],
    [
      { value: 'SCN-LCL-001' }, { value: 'CARRIER' }, { value: 'ONE' }, { value: PARTIES.oneCarrier.search }, { value: PARTIES.oneCarrier.match.source }, { value: 'No' },
    ],
    [
      { value: 'SCN-AIR-001' }, { value: 'CUSTOMER' }, { value: AIR_C00001266.parties.customer.testCode }, { value: AIR_C00001266.parties.customer.search }, { value: AIR_C00001266.parties.customer.testCode }, { value: 'Yes' },
    ],
    [
      { value: 'SCN-AIR-001' }, { value: 'CARRIER' }, { value: '' }, { value: AIR_C00001266.parties.airline.search }, { value: AIR_C00001266.parties.airline.search }, { value: 'Yes' },
    ],
    [
      { value: 'SCN-AIR-001' }, { value: 'AGENT' }, { value: AIR_C00001266.parties.agent.testCode }, { value: AIR_C00001266.parties.agent.search }, { value: AIR_C00001266.parties.agent.search }, { value: 'Yes' },
    ],
    [
      { value: 'SCN-AIR-002' }, { value: 'CUSTOMER' }, { value: AIR_C00001240.parties.customer.testCode }, { value: AIR_C00001240.parties.customer.search }, { value: AIR_C00001240.parties.customer.search }, { value: 'No' },
    ],
    [
      { value: 'SCN-AIR-002' }, { value: 'AGENT' }, { value: AIR_C00001240.parties.agent.testCode }, { value: AIR_C00001240.parties.agent.search }, { value: AIR_C00001240.parties.agent.search }, { value: 'Yes' },
    ],
  ];

  const receiptsData: Row[] = [
    head(['ID', 'Scenario', 'SourceInvoice', 'SourceCurrency', 'ReceiptCurrency', 'Amount', 'SellingRate', 'OverrideRate', 'ExpectedStatus', 'KnownBug', 'Auto']),
    [
      { value: 'SCN-RCP-001' }, { value: 'SCN-FCL-001' }, { value: 'AR_VND_FCL' }, { value: 'VND' },
      { value: 'VND' }, { value: FCL_C00001193.expected.total }, { value: 26_180 }, { value: '' },
      { value: 'Matched' }, { value: '' }, { value: 'Yes' },
    ],
    [
      { value: 'SCN-RCP-002' }, { value: 'SCN-FCL-001' }, { value: 'AR_VND_FCL' }, { value: 'VND' },
      { value: 'VND' }, { value: 2_000_000 }, { value: 26_180 }, { value: '' },
      { value: 'Partial' }, { value: '' }, { value: 'Yes' },
    ],
    [
      { value: 'SCN-RCP-003' }, { value: 'SCN-FCL-001' }, { value: 'UNLINKED_ADVANCE' }, { value: 'VND' },
      { value: 'VND' }, { value: 1_500_000 }, { value: 26_180 }, { value: '' },
      { value: 'Unlinked' }, { value: '' }, { value: 'Yes' },
    ],
    [
      { value: 'SCN-RCP-004' }, { value: 'SCN-FCL-001' }, { value: 'AR_VND_FCL' }, { value: 'VND' },
      { value: 'VND' }, { value: 5_000_000 }, { value: 26_180 }, { value: '' },
      { value: 'Over' }, { value: '' }, { value: 'Yes' },
    ],
    [
      { value: 'SCN-RCP-005' }, { value: 'SCN-AIR-001' }, { value: 'INV-2611-0007' }, { value: 'USD' },
      { value: 'VND' }, { value: 59_538_556 }, { value: 26_180 }, { value: '' },
      { value: 'Matched' }, { value: 'BUG-RCV-01' }, { value: 'Yes' },
    ],
    [
      { value: 'SCN-RCP-006' }, { value: 'SCN-LCL-001' }, { value: 'INV-2612-0002' }, { value: 'VND' },
      { value: 'USD' }, { value: 100 }, { value: 26_180 }, { value: '' },
      { value: 'Matched' }, { value: 'BUG-RCV-USD-CORS' }, { value: 'No' },
    ],
  ];

  await writeXlsxFile([
    { sheet: 'Scenarios', data: scenariosData, columns: Array(20).fill({ width: 18 }) },
    { sheet: 'Charges', data: chargesData, columns: Array(12).fill({ width: 18 }) },
    { sheet: 'Parties', data: partiesData, columns: Array(6).fill({ width: 22 }) },
    { sheet: 'Receipts', data: receiptsData, columns: Array(11).fill({ width: 18 }) },
  ]).toFile(out);

  console.log(
    `Đã xuất ${scenariosData.length - 1} kịch bản, ${chargesData.length - 1} dòng phí, ${partiesData.length - 1} bên, ${receiptsData.length - 1} phiếu thu → ${path.relative(process.cwd(), out)}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
