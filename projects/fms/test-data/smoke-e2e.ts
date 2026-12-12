/**
 * Dữ liệu cho smoke E2E (tests/smoke/e2e-*.spec.ts).
 *
 * Nguồn: thư mục "sample Demo" Trinh gửi 04/12/2026.
 * - FCL: C00001193 (Sanme - SOU, sample từ Quotation - booking): Debit note S00001197 gửi DA NA VI,
 *   tuyến VNSGN → GBSOU, 1 x 20GP, 368 CTN, 4.500 KG, 20 CBM, phí VND có VAT 8%.
 * - LCL: C00001224 (Sanme - SOU), xem Bang-nhap-lieu-theo-luong-C00001224.md.
 *
 * Ngày trong sample (2023, 2024) được dời về hiện tại bằng `dates()` bên dưới.
 * Mọi bản ghi tạo ra gắn tiền tố AUTO_SMOKE để lọc và dọn.
 */

/**
 * Các bên theo HBL/MBL của sample, map sang partner có sẵn trên TEST (không tạo master data mới).
 * Đã đối chiếu 04/12: đủ cả 6 bên trên TEST (POWER FREIGHT VIETNAM = POWVIESGN, shipper trên MBL ONEYSGNE66931900).
 */
export const PARTIES = {
  powerFreight: { search: 'POWER FREIGHT', match: /POWER FREIGHT VIETNAM/ },
  sanme: { search: 'Sanme', match: /SANVNSGN|Sanme Co/i },
  sanaTrading: { search: 'SANA TRADING', match: /SANA TRADING/ },
  ewl: { search: 'EDGE WORLDWIDE', match: /EDGE WORLDWIDE/ },
  oneVendor: { search: 'OCEAN NETWORK', match: /OCEAN NETWORK EXPRESS \(VIETNAM\)/ },
  oneCarrier: { search: 'Ocean Network', match: /OCEAN NETWORK EXPRESS PTE/ },
};

/** Tiền tố đánh dấu dữ liệu smoke. Ghi vào Remark/Special requirement/Process note */
export const SMOKE_PREFIX = process.env.SMOKE_PREFIX || 'AUTO_SMOKE';

/** Nhãn duy nhất cho một lần chạy, ví dụ AUTO_SMOKE_FCL_20261204_121530 */
export function smokeTag(flow: 'FCL' | 'LCL'): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${SMOKE_PREFIX}_${flow}_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/** Dòng phí bán (AR) lấy từ debit note của sample */
export interface ChargeLine {
  /** Mã charge trên TEST (đã đối chiếu master) */
  code: string;
  /** Tên trên sample */
  sampleName: string;
  calcMethod: 'Per Unit' | 'Flat rate';
  /** Nhãn Unit trong danh sách chọn của Costing */
  unit: string;
  qty: number;
  currency: 'VND' | 'USD';
  /** Đơn giá mua (Costing) */
  cost: number;
  /** Đơn giá bán theo sample (chưa VAT); Per Unit thì là giá một đơn vị */
  selling: number;
  /** VAT % */
  tax: number;
}

export const FCL_C00001193 = {
  sample: 'C00001193 Sanme - SOU (DN S00001197 Danavi)',
  /** Khách trên sample là DANAVISGN; trên TEST là DANASGN - DA NA VI SERVICE AND TRADING COMPANY LIMITED */
  customerCode: 'DANASGN',
  customerName: 'DA NA VI SERVICE AND TRADING COMPANY LIMITED',
  /** HBL S00001197: Consignor SANME CO., LTD; Consignee SANA TRADING (Notify same); Delivery agent EWL; carrier ONE */
  parties: { shipper: 'sanme', consignee: 'sanaTrading', agent: 'ewl' } as const,
  origin: 'VNSGN',
  destination: 'GBSOU',
  shippingType: '(FCL) Full Container Load',
  container: '20GP',
  containerUnit: '20ft General Purpose',
  containerQty: 1,
  commodityType: 'Hàng thường (General)',
  commodity: 'GARMENTS',
  packages: 368,
  grossWeightKg: 4500,
  volumeCbm: 20,
  /**
   * Phí bán cho DA NA VI (VND, VAT 8%) theo DN S00001197.
   * Giá mua (cost) sample không có cho phí local; smoke dùng cost = 80% giá bán để có margin dương.
   * Cost cước biển: 990 USD/20GP (file "Test luồng"), sample tính cước cho đại lý EWL nên không nằm trong AR khách.
   */
  /**
   * Validate Costing trên TEST bắt buộc tuyến có dòng cước chính SEA_FREIGHT. Sample tính cước cho đại lý EWL
   * (DN S00001197/A: 1.150 USD); smoke đặt cước vào báo giá khách: cost 990 USD/20GP, bán 1.150 USD, VAT 0.
   */
  freight: { code: 'SEA_FREIGHT', sampleName: 'International Freight', calcMethod: 'Per Unit', unit: '20ft General Purpose', qty: 1, currency: 'USD', cost: 990, selling: 1_150, tax: 0 } as ChargeLine,
  charges: [
    { code: 'ESD', sampleName: 'Entry Summary Declaration', calcMethod: 'Flat rate', unit: '(BL) Per Bill of Lading', qty: 1, currency: 'VND', cost: 678_440, selling: 848_050, tax: 8 },
    { code: 'OTHC', sampleName: 'Origin Terminal Handling', calcMethod: 'Per Unit', unit: '20ft General Purpose', qty: 1, currency: 'VND', cost: 2_000_000, selling: 2_500_000, tax: 8 },
    { code: 'DOC', sampleName: 'Origin Documentation Fee', calcMethod: 'Flat rate', unit: '(BL) Per Bill of Lading', qty: 1, currency: 'VND', cost: 775_360, selling: 969_200, tax: 8 },
    { code: 'SEAL', sampleName: 'Seal Fee', calcMethod: 'Per Unit', unit: '20ft General Purpose', qty: 1, currency: 'VND', cost: 193_840, selling: 242_300, tax: 8 },
  ] as ChargeLine[],
  /** Tổng theo sample (4 phí local, chưa gồm cước) */
  expected: { subtotal: 4_559_550, vat: 364_764, total: 4_924_314 },
};

/**
 * LCL theo sample C00001224 (Sanme - SOU, ONE ONEYSGNE66931900, 1 x 40GP gom 2 lô).
 * Phí bán (VND, VAT 8%) theo DN S00001228 (FGL) và DN S00001229 (Danavi); W/M = CBM.
 * Cost Consol 3.255 USD (ocean 3.000, THC 200, BL 45, seal 10) phân bổ theo CBM (20,8 / 35,7 trên 56,5):
 * FGL 3.255 × 20,8 / 56,5 = 1.198,30; Danavi 3.255 × 35,7 / 56,5 = 2.056,70 (fms-qa/chi-phi/chi-phi-ky-vong.md).
 */
const lclLines = (cfs: number, handling: number, othc: number, cbm: number, freight: { cost: number; selling: number }): ChargeLine[] => {
  // Sample không có giá mua phí local (cost nằm ở Consol); smoke dùng cost = 80% giá bán để Pricing có margin dương
  const c = (sell: number, qty: number) => Math.round((sell / qty) * 0.8);
  return [
    // Cước chính bắt buộc khi Validate Costing: cost = phần Consol phân bổ, bán = DN đại lý EWL (USD, Flat rate)
    { code: 'SEA_FREIGHT', sampleName: 'International Freight', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'USD', cost: freight.cost, selling: freight.selling, tax: 0 },
    { code: 'CFS', sampleName: 'CFS Charge', calcMethod: 'Per Unit', unit: '(W/M) Weight or measurement', qty: cbm, currency: 'VND', cost: c(cfs, cbm), selling: Math.round(cfs / cbm), tax: 8 },
    { code: 'HANDLING', sampleName: 'Port Handling', calcMethod: 'Per Unit', unit: '(W/M) Weight or measurement', qty: cbm, currency: 'VND', cost: c(handling, cbm), selling: Math.round(handling / cbm), tax: 8 },
    { code: 'DOC', sampleName: 'Origin Documentation Fee', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'VND', cost: c(1_005_320, 1), selling: 1_005_320, tax: 8 },
    { code: 'OTHC', sampleName: 'Origin Terminal Handling', calcMethod: 'Per Unit', unit: '(W/M) Weight or measurement', qty: cbm, currency: 'VND', cost: c(othc, cbm), selling: Math.round(othc / cbm), tax: 8 },
    { code: 'ESD', sampleName: 'Entry Summary Declaration', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'VND', cost: c(879_655, 1), selling: 879_655, tax: 8 },
  ];
};

export const LCL_C00001224 = {
  sample: 'C00001224 Sanme - SOU (DN S00001228 FGL, DN S00001229 Danavi)',
  origin: 'VNSGN',
  destination: 'GBSOU',
  shippingType: '(LCL) Less than Container Load',
  carrierSearch: 'Ocean Network',
  carrierName: /OCEAN NETWORK EXPRESS/,
  transitDays: 35,
  consolContainer: '40ft General Purpose',
  maxCbm: 67,
  maxKgs: 26_000,
  orders: [
    // HBL S00001228: Consignor FASHION GARMENTS 2 (= khách), Consignee SANA TRADING, agent EWL
    { key: 'FGL', customerCode: 'FASGARBHA', shipper: 'customer' as const, packages: 425, grossWeightKg: 5_482.5, volumeCbm: 20.8,
      charges: lclLines(4_704_898, 1_045_533, 3_659_365, 20.8, { cost: 1_198.30, selling: 1_329.33 }), expected: { subtotal: 11_294_771, vat: 903_582, total: 12_198_353 }, apAllocatedUsd: 1_198.30 },
    // HBL S00001229: Consignor SANME CO., LTD, Consignee SANA TRADING, agent EWL; khách trả tiền là Danavi
    { key: 'Danavi', customerCode: 'DANASGN', shipper: 'sanme' as const, packages: 424, grossWeightKg: 8_860.4, volumeCbm: 35.7,
      charges: lclLines(8_075_233, 1_794_496, 6_280_737, 35.7, { cost: 2_056.70, selling: 2_270.67 }), expected: { subtotal: 18_035_441, vat: 1_442_836, total: 19_478_277 }, apAllocatedUsd: 2_056.70 },
  ],
  /** Chi phí Consol trả hãng tàu ONE (ô Charge Code của Consol chọn theo TÊN phí) */
  consolVendor: { search: 'OCEAN NETWORK', name: /OCEAN NETWORK EXPRESS \(VIETNAM\)/ },
  consolCostUsd: [
    { code: 'SEA_FREIGHT', name: 'Seafreight', amount: 3_000 },
    { code: 'OTHC', name: 'Origin Terminal Handling Charge', amount: 200 },
    { code: 'BL', name: 'Bill of lading', amount: 45 },
    { code: 'SEAL', name: 'Seal fee', amount: 10 },
  ],
  consolCostTotalUsd: 3_255,
};

/** Ngày dời về hiện tại: CRD hôm nay, ETD +7 ngày, ETA +42 ngày (transit 35 ngày như sample 01/09 → 06/10) */
export function dates(base = new Date()) {
  const add = (n: number) => { const d = new Date(base); d.setDate(d.getDate() + n); return d; };
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { crd: iso(add(0)), etd: iso(add(7)), eta: iso(add(42)), transitDays: 35 };
}

/** Định dạng số kiểu Việt Nam như trên màn: 4924314 → "4.924.314" */
export const vnd = (n: number) => Math.round(n).toLocaleString('de-DE');

/**
 * Dòng phí Air. `code` chỉ điền khi mã đã thấy trên master TEST; còn lại để rỗng và spec tìm theo `search`
 * (tên phí gõ vào ô Charge), ghi lại mã thực tế vào results để chốt sau lần chạy đầu.
 */
export interface AirChargeLine {
  /** Mã charge đã đối chiếu trên TEST, '' nếu chưa đối chiếu */
  code: string;
  /** Chữ gõ vào ô Charge để tìm khi chưa có mã */
  search: string;
  sampleName: string;
  calcMethod: 'Per Unit' | 'Flat rate';
  /** 'KG' = Qty tự lấy theo chargeable weight */
  unit: 'KG' | '';
  qty: number;
  currency: 'VND' | 'USD';
  price: number;
  /** VAT %; 0 = Zero rated */
  tax: number;
  /** Thành tiền chưa VAT theo sample */
  amount: number;
}

/** Bên trên sample và partner dùng trên TEST (không tạo master mới). `proxy` = TEST chưa có bên đó, dùng partner thay thế */
export interface AirParty { sampleName: string; testCode: string; search: string; proxy: boolean }

/**
 * Air export C00001266 (VNHAN → USCMH, MAWB 006-25303773; DN S00001271/A).
 * Nguồn: docs/qa-release-0812/chi-phi-ky-vong.md mục 4; chạy tay A5 05/12 (INQ-2612-0048 → Q-2612-0058 → ORD_2612_0047 →
 * BC_2612_0050 → SHP_2612_0040 → AIR-2612-0008).
 */
export const AIR_C00001266 = {
  sample: 'C00001266 Air export HAN → CMH (DN S00001271/A Asmara Americas)',
  origin: 'VNHAN',
  /** USCMH trên TEST chỉ là SEA_PORT; A5 dùng USIND, tests/cost/air-export.spec.ts dùng USJFK */
  destination: process.env.AIR_DEST ?? 'USIND',
  sampleDestination: 'USCMH',
  mawb: '006-25303773',
  commodityType: 'Hàng thường (General)',
  commodity: 'GARMENTS',
  packages: 105,
  packageUnit: 'CTN',
  grossWeightKg: 1576.5,
  volumeCbm: 8.738,
  /** CW = max(GW; CBM × 1.000.000 / 6.000 = 1.456,33) */
  chargeableWeightKg: 1576.5,
  parties: {
    /** Khách trên sample là Asmara Americas (bên nhận DN); TEST chưa có, A5 dùng DANASGN làm customer của Inquiry */
    customer: { sampleName: 'Asmara Americas', testCode: 'DANASGN', search: 'DANASGN', proxy: true } as AirParty,
    airline: { sampleName: 'Airline MAWB 006', testCode: '', search: 'Vietnam Airlines', proxy: true } as AirParty,
    /** Co-loader nhận AP cước; sample là Bee HAN */
    coloader: { sampleName: 'Bee HAN', testCode: '', search: 'Bee', proxy: true } as AirParty,
    /** Đại lý đích (AP USD); sample là Connected */
    agent: { sampleName: 'Connected', testCode: 'EDGWORMNC', search: 'EDGE WORLDWIDE', proxy: true } as AirParty,
  },
  /** AR cho khách: 6 dòng, USD, Zero rated. Tổng 11.514,90 USD */
  ar: [
    { code: 'AIR_FREIGHT', search: 'AIR_FREIGHT', sampleName: 'International Freight', calcMethod: 'Per Unit', unit: 'KG', qty: 1576.5, currency: 'USD', price: 6.6, tax: 0, amount: 10_404.9 },
    { code: '', search: 'Trucking', sampleName: 'Trucking charge', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'USD', price: 475, tax: 0, amount: 475 },
    { code: '', search: 'Pallet', sampleName: 'Pallet Fee', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'USD', price: 245, tax: 0, amount: 245 },
    { code: 'CUSTOMS_CLEARANCE', search: 'CUSTOMS_CLEARANCE', sampleName: 'Customs Clearance', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'USD', price: 95, tax: 0, amount: 95 },
    { code: '', search: 'Import Service', sampleName: 'Import Service Charge', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'USD', price: 230, tax: 0, amount: 230 },
    { code: 'HANDLING', search: 'HANDLING', sampleName: 'Handling Fee', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'USD', price: 65, tax: 0, amount: 65 },
  ] as AirChargeLine[],
  arExpected: { subtotal: 11_514.9, vat: 0, total: 11_514.9, currency: 'USD' },
  /** AP co-loader (VND). Cước = 6,5 USD × 25.500 = 165.750 VND/KG */
  ap: [
    { code: 'AIR_FREIGHT', search: 'AIR_FREIGHT', sampleName: 'Airfreight', calcMethod: 'Per Unit', unit: 'KG', qty: 1576.5, currency: 'VND', price: 165_750, tax: 0, amount: 261_304_875 },
    { code: '', search: 'XRAY', sampleName: 'XRAY', calcMethod: 'Per Unit', unit: 'KG', qty: 1576.5, currency: 'VND', price: 433.5, tax: 8, amount: 683_413 },
    { code: '', search: 'AWB', sampleName: 'AWB fee', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'VND', price: 637_500, tax: 8, amount: 637_500 },
  ] as AirChargeLine[],
  /** 261.304.875 + 738.086 + 688.500 */
  apExpected: { total: 262_731_461, currency: 'VND' },
  /** AP đại lý Connected (USD): Trucking 450 + Handling 65 = 515; hóa đơn đại lý tổng 965,00 USD (gồm phí khác trên DN) */
  apAgentUsd: [
    { code: '', search: 'Trucking', sampleName: 'Trucking', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'USD', price: 450, tax: 0, amount: 450 },
    { code: 'HANDLING', search: 'HANDLING', sampleName: 'Handling', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'USD', price: 65, tax: 0, amount: 65 },
  ] as AirChargeLine[],
};

/**
 * Air import C00001240 (LKCMB → VNSGN, MAWB 738-59136383, HAWB OLEXP0004-24; DN S00001245, S00001245/A).
 * Nguồn: docs/qa-release-0812/chi-phi-ky-vong.md mục 3. Chưa chạy trên TEST.
 */
export const AIR_C00001240 = {
  sample: 'C00001240 Air import CMB → SGN (DN S00001245 FGL, S00001245/A Power Freight Lanka)',
  origin: 'LKCMB',
  destination: 'VNSGN',
  mawb: '738-59136383',
  hawb: 'OLEXP0004-24',
  commodityType: 'Hàng thường (General)',
  packages: 62,
  packageUnit: 'PKG',
  grossWeightKg: 181,
  chargeableWeightKg: 181,
  parties: {
    /** FGL = FASHION GARMENTS 2 trên TEST (FASGARBHA, đã dùng ở LCL) */
    customer: { sampleName: 'FGL (Fashion Garments)', testCode: 'FASGARBHA', search: 'FASGARBHA', proxy: false } as AirParty,
    /** Power Freight Lanka chưa có trên TEST; proxy EWL như tests/cost/ar-vat-rounding.spec.ts */
    agent: { sampleName: 'Power Freight Lanka', testCode: 'EDGWORMNC', search: 'EDGE WORLDWIDE', proxy: true } as AirParty,
    vendorHandling: { sampleName: 'Vạn Hải', testCode: '', search: 'VAN HAI', proxy: false } as AirParty,
    vendorTerminal: { sampleName: 'TCS', testCode: '', search: 'TCS', proxy: true } as AirParty,
  },
  /** AR khách FGL (VND, VAT 8%): 800.000 + 64.000 = 864.000 */
  arCustomer: [
    { code: '', search: 'Delivery Order', sampleName: 'Delivery Order Fee', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'VND', price: 800_000, tax: 8, amount: 800_000 },
  ] as AirChargeLine[],
  arCustomerExpected: { subtotal: 800_000, vat: 64_000, total: 864_000, currency: 'VND' },
  /** AR đại lý (USD, VAT 8%): subtotal 87,97, VAT 7,03 (3,33 + 3,70), tổng 95,00 */
  arAgent: [
    { code: '', search: 'Relabeling', sampleName: 'Relabeling', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'USD', price: 41.67, tax: 8, amount: 41.67 },
    { code: '', search: 'Profit Share', sampleName: 'Profit Share', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'USD', price: 46.3, tax: 8, amount: 46.3 },
  ] as AirChargeLine[],
  arAgentExpected: { subtotal: 87.97, vat: 7.03, total: 95, currency: 'USD' },
  ap: [
    { code: 'HANDLING', search: 'HANDLING', sampleName: 'Phí dịch vụ làm hàng (Vạn Hải)', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'VND', price: 800_000, tax: 8, amount: 800_000 },
    { code: '', search: 'HAWB', sampleName: 'Phí tách HAWB (TCS)', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'VND', price: 272_500, tax: 8, amount: 272_500 },
    { code: '', search: 'TCS', sampleName: 'Phí TCS', calcMethod: 'Flat rate', unit: '', qty: 1, currency: 'VND', price: 186_000, tax: 8, amount: 186_000 },
  ] as AirChargeLine[],
};
