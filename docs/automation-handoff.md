# Handoff – Playwright automation (cập nhật 2026-11-04)

Tài liệu bàn giao để tiếp tục ở session khác. Đọc file này trước.

## 1. Tài liệu nguồn
- **Handbook (bản mới nhất, nguồn chính):** https://claude.ai/artifact/KPmWdq6LP2hKHLPg3BUTdd
  - Có thêm so với các file `automation-handbook-1..5.md` trong project: Bài 6b (chờ & tái sử dụng biến), Bài 7 (codegen chi tiết), Bài 7b (UI Mode), Bài 5 (chọn locator theo tình huống), Bài 13 (đọc report, chỉ chạy Chromium), C0e (chờ & timeout), C4 (tổng hợp lỗi), Phần D dùng fixture + locator thật.
  - Các file `automation-handbook-1..5.md` trong project là bản cũ (chưa đồng bộ).
- Quy ước: mỗi lỗi user gặp → thêm vào bảng **C4 – Tổng hợp lỗi** của handbook. Không đưa mật khẩu thật vào handbook.

## 2. Môi trường của user
- Windows, PowerShell, VS Code. Project: `D:\Core Logistics\Test\beelogistics-e2e`
- Playwright + TypeScript, **chỉ Chromium**. TypeScript 6+ (không dùng `baseUrl`, `moduleResolution: node`).
- Gói: `@playwright/test typescript @types/node dotenv cross-env tsx` (+ `exceljs` cho gen-specs)
- Hệ thống test: SLooP admin – `https://sloopadmin.alfinac.com` (TEST). User: `sale01` (Sales Executive), tên hiển thị "Chuyên viên bán hàng 01". Mật khẩu chỉ nằm trong `config/.env.test` của user.

## 3. Trạng thái code (bản đúng mới nhất)

### playwright.config.ts
```ts
import { defineConfig, devices } from '@playwright/test';
import { env } from './utils/env';
console.log(`▶ Chạy trên môi trường: ${env.name.toUpperCase()} (${env.baseUrl})`);
export default defineConfig({
  testDir: './tests', fullyParallel: true, forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0, workers: process.env.CI ? 1 : undefined,
  reporter: [['html', { outputFolder: `playwright-report/${env.name}`, open: 'never' }], ['list']],
  timeout: 120_000, expect: { timeout: env.timeout.short },
  use: { baseURL: env.baseUrl, testIdAttribute: 'data-testid', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
```
Chỉ **một** `export default`. Chưa bật setup/storageState (Bài 11) – chưa có `auth.setup.ts`.

### utils/env.ts
Đọc `config/.env.<TEST_ENV>` (dotenv, `quiet: true`), `required/optional/num`, xuất `env = { name, baseUrl, apiUrl, users: { sales, pricing, inactive }, timeout: { short 5000, medium 15000, long 60000 } }`. Cần thêm user `finance`, `operations` khi làm Consol.

### pages/auth/LoginPage.ts – locator thật
- `getByRole('textbox', { name: /Tên đăng nhập/ })`, `getByRole('textbox', { name: /Mật khẩu/ })`, `getByRole('button', { name: 'Đăng nhập' })`
- Hàm: `goto()` (`/login`), `login(u, p)`, `loginAs(role)`, `expectError(msg)`, `expectOnLoginPage()`

### pages/components/HeaderBar.ts – bản cuối đã gửi user
```ts
readonly userMenu: Locator; readonly myAccount: Locator; readonly dashboardTitle: Locator;
constructor(private page: Page) {
  this.userMenu = page.locator('[data-slot="dropdown-menu-trigger"]')
                      .filter({ has: page.locator('[data-slot="avatar-fallback"]') }); // avatar, không phải nút chuông
  this.myAccount = page.getByRole('link', { name: 'My Account' });
  this.dashboardTitle = page.getByRole('heading', { name: 'Dashboard', level: 1 });
}
async expectLoggedIn() {
  await this.page.waitForURL(/\/dashboard/, { timeout: 0 });
  await expect(this.dashboardTitle).toBeVisible({ timeout: env.timeout.medium });
  await expect(this.userMenu).toBeVisible();
}
async expectLoggedInAs(name?: string) {
  await this.expectLoggedIn(); if (!name) return;
  await this.userMenu.click(); await this.myAccount.click();
  await expect(this.page).toHaveURL(/\/personal-profile/);
  await expect(this.page.getByRole('heading', { name: 'Personal profile' })).toBeVisible();
  await expect(this.page.getByText('Full name', { exact: true }).locator('..')).toContainText(name);
}
async logout() { /* TẠM – chưa có locator thật */ }
```

### fixtures/index.ts
`test = base.extend<{ loginPage; headerBar }>` – test import `{ test } from '@fixtures'`, dùng `async ({ loginPage, headerBar }) => …`.

### Trạng thái test
- **TC-LOGIN-001:** đang chạy lại với HeaderBar bản cuối; lần trước đã qua đăng nhập, avatar, My Account, chỉ fail ở kiểm tra tên (strict mode – tên xuất hiện 2 lần) → đã sửa bằng ô "Full name". **Chưa xác nhận pass.**
- Còn chờ user: thao tác **Đăng xuất** (codegen) cho TC-LOGIN-008; **câu thông báo lỗi thật** khi sai mật khẩu → cập nhật `test-data/auth/login.json` (TC-LOGIN-002..007).

## 4. Facts về UI SLooP (từ HTML thật)
- Header: avatar là `<span data-slot="dropdown-menu-trigger" aria-haspopup="menu">` chứa `[data-slot="avatar-fallback"]` (chữ viết tắt, vd "CH"); nút chuông cũng là `dropdown-menu-trigger` → phải filter. Không có role `menu` trước khi bấm.
- Dashboard: `<h1>Dashboard</h1>`; menu trái có link "Dashboard", "Task Management"…; filter Branch/Service là `combobox`.
- Personal Profile (`/personal-profile`): heading "Personal profile"; tên hiện 2 lần (thẻ tóm tắt + ô "Full name").
- UI dùng shadcn/Radix (`data-slot=...`). Chưa có `data-testid` – đã đề xuất dev thêm (vd `header-avatar`).

## 5. Lỗi đã gặp (đã đưa vào handbook C4)
tsc not recognized · TS5108/TS5102/TS5090 (TS6 tsconfig) · regex tô đỏ (không phải lỗi) · Missing script · EJSONPARSE (dấu phẩy cuối) · Cannot find module 'dotenv' · log dotenv lẫn JSON (quiet) · Cannot find module '@pages/LoginPage' (sai path) · not a constructor · 2 constructor · getByTestId not found · 3 trình duyệt · getByText tên not found · getByRole('menu') not found / Timeout 5000 · Cannot navigate to invalid URL (2 export default) · ENOENT .auth/*.json · env.timeout undefined · click trong constructor · strict mode (avatar+chuông; tên 2 lần).

## 6. Sinh spec từ Excel (đang làm)
- Định dạng test case của user: STT, TestcaseID (`TC_XXX_NNN`), Function, Coverage Category, Case, Summary, Role, Severity, Priority, Requirement Ref, Precondition, Test Steps (`1. …`), Input Data (`k = v; …`), Expected Results (`- …`), Status, Note, BugID.
- Đã viết `scripts/gen-specs.ts` (exceljs): sinh `tests/<module>/<module>.generated.spec.ts` với `test.fixme`, tag (`@<function>`, P1→`@smoke` khác→`@regression`, `@positive/@negative`), annotation requirement/severity, `loginAs(role)`, mỗi bước/expected là `test.step` + `// TODO`. Đã chạy thử OK với sample (5/5).
- `suite-matrix.ts` cần đổi regex mã TC thành `/^(TC[-_][A-Z0-9]+[-_]\d+)/`.
- **Phân tích TestCase_Consol_Charge_v4.xlsx:** 134 TC (Charge 35, Allocation 50, Booking & Constraints 23, API 26), 353 câu Steps, 241 câu Expected.
  - ~25 bước mẫu khớp 84% Steps (top: Nhấn/Click nút 49, Tick phí 45, Mở tab … của Consol 36, Quan sát 31, Gửi API 20, Chọn phương thức phân bổ 20, Kiểm tra bảng/Audit Log 14, Gắn/Gỡ Booking 12).
  - Expected khớp mẫu chỉ 55% (Trạng thái = X, Field = số, HTTP code, nút ẩn/vô hiệu, thông báo).
  - Ước lượng: 20 TC sinh trọn vẹn, 99 một phần, 15 cần DB/chuẩn bị thủ công. Chuẩn hoá ~57 câu chung chung + Expected → có thể ~50–60% trọn vẹn.
- **Đề xuất đang chờ user quyết định:** thí điểm sheet Consol Charge (35 TC):
  1. User chuẩn hoá câu + thêm sheet "Bước mẫu" (Claude đề nghị tạo file Excel bước mẫu + danh sách 57 câu cần viết lại).
  2. Page Object: ConsolChargePage, ChargeGrid, ChargeForm (fill theo Input Data bằng nhãn; textbox/combobox), ConfirmModal.
  3. Nâng cấp gen-specs: bảng ánh xạ bước mẫu → code thật; không khớp → TODO.
  4. Đo lại tỷ lệ chạy được.

## 7. Việc tiếp theo (gợi ý cho session sau)
1. Xác nhận TC-LOGIN-001 pass; lấy locator Đăng xuất + thông báo lỗi sai mật khẩu; hoàn thiện TC-LOGIN-002..009; cập nhật Phần D handbook.
2. Bật đăng nhập 1 lần (auth.setup.ts + storageState theo `env.name`).
3. Thí điểm sinh spec cho Consol Charge (mục 6).
4. Đồng bộ các file `automation-handbook-*.md` trong project với handbook HTML nếu cần.

---

## 8. Cập nhật GĐ0 & GĐ1 (2026-12-07)

### Kiến trúc động mới đã hoàn thành
1. **Kịch bản E2E dạng Excel (`scenarios/e2e.xlsx`)**:
   - Đọc/đồng bộ qua `runner/scenario/load.ts` và `runner/scenario/sync.ts`.
   - Kiểm tra lỗi dữ liệu bằng `npm run lint-scenarios`.
   - Cách thêm sample mới: mở `scenarios/e2e.xlsx`, thêm 1 dòng vào sheet `Scenarios` (`Auto = Yes`), thêm các dòng phí tương ứng vào `Charges` và đối tác vào `Parties`, chạy `npm run lint-scenarios` rồi chạy `npx playwright test tests/e2e.spec.ts --project=chromium --no-deps`.
2. **Thư viện Action & Flow (`actions/`, `flows/e2e.json`)**:
   - FCL 11 bước tách thành handler `(page, ctx) => Promise<void>` trong `actions/fcl.ts`, đăng ký qua `actions/registry.ts`.
3. **Bộ tính kỳ vọng (`oracle/calc.ts`, `oracle/calc.test.ts`)**:
   - Đã kiểm thử đơn vị bằng `npm run test:unit` (7/7 PASS): W/M, Air Chargeable Weight 1:6000, phân bổ By CBM `1.198,30 / 2.056,70 USD`, tổng AR/AP sample FCL/Air và quy tắc Override tỷ giá ±2%.
4. **JSON Reporter (`runner/report/json-reporter.ts`) & Menu Smoke (`tests/smoke/menu-all.spec.ts`)**:
   - Tự động xuất `results/<runId>/results.json` và `results/latest-results.json`.
   - Hướng dẫn vận hành đầy đủ nằm trong `README.md` và `docs/HDSD.md`.

---

## 9. Cập nhật GĐ2 (2026-12-07)

1. **Dynamic LCL & Air (`actions/lcl.ts`, `actions/air.ts`, `flows/e2e.json`)**:
   - Đã hoàn thiện luồng `"LCL"` (8 bước) và `"AIR"` (11 bước) trong `flows/e2e.json`, đăng ký qua `actions/registry.ts`.
   - LCL `allocateApByCbm` đối chiếu trực tiếp với `allocateByCbm()` từ `oracle/calc.ts` (đánh dấu mềm cho `BUG-SMOKE-15` / `BUG-SMOKE-09`).
   - Air `checkPreconditions` tự động kiểm tra Cargo Acceptance rule + tiền điều kiện `POL`, `POD`, `Customer`, `Carrier` (tự `test.skip` rõ lý do nếu thiếu dữ liệu như `SCN-AIR-002`).
2. **Ma trận Trạng thái & Cascade (`rules/state-machine.xlsx`, `tests/rules/state.spec.ts`)**:
   - Sinh từ `npm run rules:export`, kiểm tra hợp lệ bằng `npm run lint-rules`.
   - Gồm 3 sheet: `StatusTransitions` (28 dòng `ST-*`), `OrderBCCascade` (6 dòng `TC-CSC-*` cho Order/BC/Split/Merge/Batch) và `InquiryQuotation` (16 sự kiện `TC-IQ-*`, giữ `Auto = No` cho các dòng chờ `BA-xx`).
   - Các dòng có `BugID` tự động bọc `test.fail` khi chạy thực thi, tránh false-fail trên các ca bị `test.skip`.

---

## 10. Cập nhật GĐ3 (2026-12-07)

1. **Page Objects & Actions Billing (`pages/fms/BillingPages.ts`, `actions/billing/*.ts`, `flows/e2e.json`)**:
   - Thêm luồng `"FCL_BILLING"` và các hành động `billing.createArInvoice`, `billing.issueArInvoice`, `billing.createApInvoice`, `billing.createAndConfirmSoa`, `billing.createReceipt`, `billing.checkVatRules`.
   - Toàn bộ không dùng `waitForTimeout`; bọc `test.fail` cho `BUG-VAT-01` (tỷ giá USD), `BUG-VAT-03` (ngày VAT trước ngày Invoice) và `BUG-RCV-USD-CORS`.
2. **Sheet `Receipts` & Oracle (`scenarios/e2e.xlsx`, `oracle/calc.ts`, `tests/billing/billing-e2e.spec.ts`)**:
   - Mở rộng `oracle/calc.ts` với `calcReceiptAllocation()` cho trạng thái `Unlinked`/`Partial`/`Matched`/`Over` và chéo tiền tệ VND ↔ USD theo Selling rate (`TC-ORC-008..010`, tổng 10/10 unit tests PASS).
3. **Đánh giá bộ Receipt/VAT (`tools/tag-billing-tcs.ts`) & Tariff Keyword (`specs/Tariff-P2-Keyword.xlsx`)**:
   - Xuất `specs/Billing-Receipt-VAT-Assessment.xlsx` (`TC_RECEIPT`: 54/62 Auto, `VAT`: 13/16 Auto) và `specs/Tariff-P2-Keyword.xlsx` (8/8 TC sạch `lint-tc`, 0 lỗi).
4. **Sổ dữ liệu (`tools/data-ledger.ts`) & Ghi nhận mã charge Air (`pages/fms/QuotationPage.ts`)**:
   - `npm run ledger:scan` quét `results/` tạo `results/data-ledger.json` & `.md` liệt kê chứng từ `AUTO_*` cần Deactivate/Reverse/Cancel.
   - `QuotationPage.fillCosting` tự ghi mã `charge_code` thật (Trucking, Pallet, Import Service) vào annotation và `results/resolved-charge-codes.json`.

### Việc còn thiếu trên máy chạy TEST để đánh dấu "Live-verified Xong"
- **GĐ0 (0.1–0.3):** Chạy `E2E-FCL-01` & `E2E-LCL-01` trên build release, đối chiếu `log-bug-FMS-release-0812.xlsx`.
- **1.8 & 2.6:** Chạy `tests/e2e.spec.ts` (FCL, LCL, AIR-01) và `tests/rules/state.spec.ts` mỗi bộ **3 lần** trên TEST, mọi fail gắn BugID.
- **Menu Baseline:** Chạy `MENU_BASELINE=1 npx playwright test tests/smoke/menu-all.spec.ts --project=chromium --no-deps` và commit `results/menu-baseline-test1.json` (`.gitignore` đã mở ngoại lệ).
- **Air Charge Codes:** Kiểm tra log/annotation từ lần chạy Air đầu tiên để cập nhật mã thật cho `Trucking`, `Pallet`, `Import Service` nếu không khớp theo tên.

