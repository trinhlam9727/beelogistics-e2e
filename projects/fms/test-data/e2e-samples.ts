import {
  AIR_C00001240,
  AIR_C00001266,
  FCL_C00001193,
  LCL_C00001224,
  type AirChargeLine,
  type ChargeLine,
} from './smoke-e2e';

/**
 * Kịch bản bảng cho E2E FCL, LCL và Air: mỗi phần tử là một dòng sample độc lập.
 * Nguồn dữ liệu nền: test-data/smoke-e2e.ts (đồng bộ upstream 07/12).
 */
export type FclSample = typeof FCL_C00001193 & { id: string };
export type LclSample = typeof LCL_C00001224 & { id: string };

export interface AirSample {
  id: string;
  sample: string;
  direction: 'Export' | 'Import';
  customerCode: string;
  customerName: string;
  origin: string;
  destination: string;
  shippingType?: string;
  carrierSearch: string;
  carrierName: RegExp;
  mawb?: string;
  commodityType: string;
  commodity: string;
  packages: number;
  grossWeightKg: number;
  volumeCbm: number;
  chargeableWeightKg: number;
  apFreight?: { code: string; qty: number; unitPrice: number; currency: 'VND' | 'USD'; expectedTotal: number };
  expectedArTotal?: { subtotal: number; vat: number; total: number; currency: string };
  charges: ChargeLine[];
  readyToRun: boolean;
  pendingNote?: string;
}

const airToChargeLines = (lines: AirChargeLine[]): ChargeLine[] =>
  lines.map((l) => ({
    code: l.code,
    sampleName: l.search || l.sampleName,
    calcMethod: l.calcMethod,
    unit: l.unit,
    qty: l.qty,
    currency: l.currency,
    // Giữ margin dương khi Costing nếu sample chỉ có giá bán AR
    cost: l.code === 'AIR_FREIGHT' && l.currency === 'USD' ? 6.5 : Math.round(l.price * 0.8 * 100) / 100,
    selling: l.price,
    tax: l.tax,
  }));

export const FCL_SAMPLES: FclSample[] = [
  {
    id: 'E2E-FCL-01',
    ...FCL_C00001193,
  },
];

export const LCL_SAMPLES: LclSample[] = [
  {
    id: 'E2E-LCL-01',
    ...LCL_C00001224,
  },
];

export const AIR_SAMPLES: AirSample[] = [
  {
    id: 'E2E-AIR-01',
    sample: AIR_C00001266.sample,
    direction: 'Export',
    customerCode: AIR_C00001266.parties.customer.testCode,
    customerName: AIR_C00001266.parties.customer.sampleName,
    origin: AIR_C00001266.origin,
    destination: AIR_C00001266.destination,
    carrierSearch: AIR_C00001266.parties.airline.search,
    carrierName: new RegExp(AIR_C00001266.parties.airline.search, 'i'),
    mawb: AIR_C00001266.mawb,
    commodityType: AIR_C00001266.commodityType,
    commodity: AIR_C00001266.commodity,
    packages: AIR_C00001266.packages,
    grossWeightKg: AIR_C00001266.grossWeightKg,
    volumeCbm: AIR_C00001266.volumeCbm,
    chargeableWeightKg: AIR_C00001266.chargeableWeightKg,
    apFreight: { code: 'AIR_FREIGHT', qty: 1_576.5, unitPrice: 165_750, currency: 'VND', expectedTotal: 261_304_875 },
    expectedArTotal: AIR_C00001266.arExpected,
    charges: airToChargeLines(AIR_C00001266.ar),
    readyToRun: true,
  },
  {
    id: 'E2E-AIR-02',
    sample: AIR_C00001240.sample,
    direction: 'Import',
    customerCode: AIR_C00001240.parties.customer.testCode,
    customerName: AIR_C00001240.parties.customer.sampleName,
    origin: AIR_C00001240.origin,
    destination: AIR_C00001240.destination,
    carrierSearch: '',
    carrierName: /.*/,
    mawb: AIR_C00001240.mawb,
    commodityType: AIR_C00001240.commodityType,
    commodity: 'GARMENTS',
    packages: AIR_C00001240.packages,
    grossWeightKg: AIR_C00001240.grossWeightKg,
    volumeCbm: 0,
    chargeableWeightKg: AIR_C00001240.chargeableWeightKg,
    expectedArTotal: AIR_C00001240.arCustomerExpected,
    charges: airToChargeLines([...AIR_C00001240.arCustomer, ...AIR_C00001240.arAgent]),
    readyToRun: false,
    pendingNote: 'Chờ bổ sung airline carrier trên TEST và tách luồng AR 2 debtor (khách VND + đại lý proxy USD)',
  },
];
