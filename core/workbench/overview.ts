/**
 * U.15.1: trang Tổng quan. Chip trạng thái thống nhất (N6), "việc còn thiếu" cho từng Module › Submodule
 * và tối đa 3 "việc nên làm tiếp" cho cả máy. Hàm thuần, nhận số liệu đã có (unitsOverview, lượt thu nhãn, máy) để test được.
 */
import * as fs from 'node:fs';

export type Chip = 'san-sang' | 'can-xem' | 'phai-sua' | 'chua-lam';
export const CHIP_LABEL: Record<Chip, string> = { 'san-sang': '🟢 Sẵn sàng', 'can-xem': '🟡 Cần xem', 'phai-sua': '🔴 Phải sửa', 'chua-lam': '⚪ Chưa làm' };

export interface OverviewUnitIn {
  key: string; label: string; cases: number; auto: number;
  readiness: { status: string; screens: { name: string; elements: number; inCatalog: boolean; canHarvest: boolean }[] };
  lastRun: { runId: string; at: string; total: number; passed: number; failed: number; skipped: number } | null;
}
export interface HarvestIn { unitKey?: string; status: string; screens?: { name: string; status: string }[] }
export interface UnitRow { key: string; label: string; screens: number; screensReady: number; cases: number; auto: number; lastRun: OverviewUnitIn['lastRun']; chip: Chip; chipLabel: string; gaps: string[] }

/** Việc còn thiếu của một đơn vị, câu ngắn; rỗng là đã đủ */
export function unitGaps(u: OverviewUnitIn, harvest?: HarvestIn | null): string[] {
  const g: string[] = [];
  const sc = u.readiness.screens;
  const noLabel = sc.filter((s) => !s.inCatalog || s.elements === 0);
  // G-38: đếm mọi màn thiếu đường dẫn, kể cả màn đã có nhãn (thiếu đường dẫn thì không thu lại nhãn được)
  const noUrl = sc.filter((s) => !s.canHarvest);
  const noLabelWithUrl = noLabel.filter((s) => s.canHarvest);
  const failedHarvest = harvest && harvest.unitKey === u.key ? (harvest.screens ?? []).filter((s) => s.status === 'loi').length : 0;
  if (!sc.length) g.push('Chưa khai màn nào');
  if (failedHarvest) g.push(`${failedHarvest} màn thu nhãn lỗi`);
  if (noLabelWithUrl.length) g.push(`${noLabelWithUrl.length} màn chưa thu nhãn`);
  if (noUrl.length) g.push(`${noUrl.length} màn chưa có đường dẫn`);
  if (!u.cases) g.push('Chưa có testcase');
  else if (!u.auto) g.push('Chưa có testcase tự động');
  if (u.lastRun && u.lastRun.failed > 0) g.push(`Lần chạy gần nhất có ${u.lastRun.failed} testcase lỗi`);
  else if (u.auto && !u.lastRun) g.push('Chưa chạy lần nào');
  return g;
}

/** Chip của đơn vị: Phải sửa (chạy lỗi, thu nhãn lỗi) › Chưa làm (chưa có nhãn lẫn testcase) › Cần xem (còn thiếu) › Sẵn sàng */
export function unitChip(u: OverviewUnitIn, harvest?: HarvestIn | null): Chip {
  const failedHarvest = harvest && harvest.unitKey === u.key && (harvest.screens ?? []).some((s) => s.status === 'loi');
  if ((u.lastRun && u.lastRun.failed > 0) || failedHarvest) return 'phai-sua';
  const anyLabel = u.readiness.screens.some((s) => s.inCatalog && s.elements > 0);
  if (!anyLabel && !u.cases) return 'chua-lam';
  return unitGaps(u, harvest).length ? 'can-xem' : 'san-sang';
}

export function unitRows(units: OverviewUnitIn[], harvest?: HarvestIn | null): UnitRow[] {
  return units.map((u) => {
    const chip = unitChip(u, harvest);
    return {
      key: u.key, label: u.label, screens: u.readiness.screens.length, screensReady: u.readiness.screens.filter((s) => s.inCatalog && s.elements > 0).length,
      cases: u.cases, auto: u.auto, lastRun: u.lastRun, chip, chipLabel: CHIP_LABEL[chip], gaps: unitGaps(u, harvest),
    };
  });
}

export interface MachineIn { browserOk: boolean; envOk: boolean; sessionOk?: boolean }
export interface NextAction { text: string; page: 'kiem-tra-may' | 'moi-truong' | 'man-nhan' | 'test-case' | 'chay'; unit?: string }

/** Tối đa 3 việc nên làm tiếp: máy trước (không chạy được gì nếu máy thiếu), rồi đơn vị phải sửa, rồi đơn vị thiếu nhãn/testcase */
export function nextActions(rows: UnitRow[], m: MachineIn, max = 3): NextAction[] {
  const out: NextAction[] = [];
  if (!m.browserOk) out.push({ text: 'Máy chưa có trình duyệt cho bộ chạy: chạy cài đặt lại', page: 'kiem-tra-may' });
  if (!m.envOk) out.push({ text: 'Chưa điền địa chỉ web hoặc tài khoản test', page: 'moi-truong' });
  else if (m.sessionOk === false) out.push({ text: 'Phiên đăng nhập đã hết hạn: đăng nhập lại', page: 'moi-truong' });
  for (const r of rows.filter((x) => x.chip === 'phai-sua')) {
    const g = r.gaps.find((x) => /lỗi/.test(x)) ?? r.gaps[0];
    out.push({ text: `${r.label}: ${g?.toLowerCase() ?? 'cần sửa'}`, page: /thu nhãn/.test(g ?? '') ? 'man-nhan' : 'chay', unit: r.key });
  }
  // Đơn vị đã có testcase nhưng thiếu nhãn được ưu tiên hơn đơn vị chưa làm gì
  const half = rows.filter((x) => x.chip === 'can-xem').sort((a, b) => b.cases - a.cases);
  for (const r of half) {
    const g = r.gaps[0];
    out.push({ text: `${r.label}: ${g.charAt(0).toLowerCase() + g.slice(1)}`, page: /màn|nhãn|đường dẫn/.test(g) ? 'man-nhan' : /chạy/.test(g) ? 'chay' : 'test-case', unit: r.key });
  }
  return out.slice(0, max);
}

/** Máy có Chromium cho Playwright chưa (kiểm nhẹ, không mở trình duyệt) */
export function browserInstalled(): boolean {
  try {
    if (process.env.WB_TEST_CHROMIUM && fs.existsSync(process.env.WB_TEST_CHROMIUM)) return true;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return fs.existsSync(require('playwright').chromium.executablePath());
  } catch { return false; }
}
