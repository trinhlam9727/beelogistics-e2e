# Tiến Độ Thực Hiện Automation Test (`beelogistics-e2e`)

> Tài liệu điều phối & kiểm soát chất lượng (Agent Manager) — cập nhật tự động sau mỗi giai đoạn hoàn thành.
> Nguồn kế hoạch chuẩn: `docs/automation-plan/02-chi-tiet-giai-doan.md`.

---

## Tổng quan trạng thái các giai đoạn

| Giai đoạn | Hạng mục | Tiến độ | Cổng kiểm soát (Manager QC) |
|---|---|---|---|
| **Sync & Chuẩn bị** | Đồng bộ upstream `trinhlam9727/beelogistics-e2e`, audit bảo mật, wiring Air `C00001266`/`C00001240`, mapping Inquiry↔Quotation | **100% Hoàn thành** | Đã xóa `bun.lock`, đồng bộ docs/page/tests, `typecheck` xanh |
| **GĐ0 (0.1–0.3)** | Khôi phục guard `SKIP_BILLABLE`, chuẩn hóa `config/.env.example`, sẵn sàng chạy `E2E-FCL-01` & `E2E-LCL-01` giữ cổng release | **100% Code sẵn sàng** | Cần chạy thực tế trên máy kết nối TEST (`oxenone-admin.alfinac.com`) |
| **GĐ1 (1.1–1.8)** | Nền động: Auth đa vai trò, `scenarios/e2e.xlsx` + linter, `actions/fcl.ts`, `flows/e2e.json` + `tests/e2e.spec.ts`, Oracle `calc.ts` (7 unit tests), `json-reporter.ts`, `menu-all.spec.ts`, `README.md`, `HDSD.md` | **100% Hoàn thành** | `typecheck` xanh · `test:unit` 7/7 pass · `lint-scenarios` 0 lỗi |
| **GĐ2 (2.1–2.6)** | Luồng P1 & Ma trận quy tắc: `actions/lcl.ts`, `actions/air.ts`, `actions/booking/split-merge.ts`, `rules/state-machine.xlsx` (3 sheet) + `tools/lint-rules.ts`, `tests/rules/state.spec.ts` | **100% Hoàn thành (offline QC)** | `lint-rules` 0 lỗi · Playwright liệt kê 75 test trong 10 spec file |
| **GĐ3 (3.1–3.6)** | Billing & Tariff: `BillingPages.ts`, `actions/billing/*`, sheet `Receipts` + Oracle (`10/10` unit tests), `Billing-Receipt-VAT-Assessment.xlsx`, `Tariff-P2-Keyword.xlsx` (`0 lỗi` lint-tc), `tools/data-ledger.ts` | **100% Hoàn thành (offline QC)** | `typecheck` xanh · `test:unit` 10/10 pass · `lint-scenarios` 0 lỗi · `lint-tc Tariff` 0 lỗi |
| **GĐ4 (4.1–4.6)** | Vận hành: Nightly PowerShell, Dashboard HTML, Quarantine flaky, Ma trận quyền Excel, P2 Keyword & Handoff | **100% Hoàn thành (offline QC)** | Đã kiểm tra typecheck, lint-permissions, lint-tc P2 & Tariff, dashboard build, 170 tests trong 32 file |

---

## Chi tiết từng đầu việc

### GĐ0 – Giữ cổng release
- [x] Khôi phục guard `if (!process.env.SKIP_BILLABLE)` trong `tests/smoke/e2e-fcl.spec.ts` và `tests/smoke/e2e-lcl.spec.ts` vẫn giữ cấu trúc bảng `FCL_SAMPLES` / `LCL_SAMPLES`.
- [x] Chuẩn hóa `config/.env.example` đồng bộ với `utils/env.ts`.
- [x] *(Live TEST, 08/12 11:16, lượt `wb-plan-gd0-rel-0812-20261208-101646`, build release-0812)* Chạy `0.1` (`E2E-FCL-01`), `0.2` (`E2E-LCL-01`), đối chiếu `log-bug-FMS-release-0812.xlsx`. Kết quả: setup Pass, FCL Fail, LCL Fail.
  - Bước 4 Costing của cả FCL và LCL: lưới Buying Rate tự vẽ lại và xóa giá trị vừa nhập (Destination, Calc Method dòng phí thứ 3) → **BUG-QUO-05** (Cao, lỗi app, chặn luồng E2E từ bước 4). Bằng chứng Q-2612-0079.
  - Bước 3 FCL "Cargo Quantity 368": **lỗi script**. Quotation có đủ Quantity 368, Gross Weight 4500 (Trinh kiểm 11:43); test chỉ đọc ô role textbox nên không thấy ô số. Đã sửa đọc mọi ô input.
  - Lượt 10:06 trước đó chết ở `waitForLoadState('networkidle')` bước Costing: lỗi script, sửa ở PR 23.
  - Dữ liệu AUTO_SMOKE để lại: INQ-2612-0053/0054/0058, Q-2612-0074/0075/0079 (nháp).

### GĐ1 – Nền động
- [x] **1.1** Cấu hình đa vai trò (`ops`, `sales`, `pricing`, `test1`, `manager`) trong `fixtures/index.ts`, ép giao diện English.
- [x] **1.2** Thiết kế sheet trong `scenarios/e2e.xlsx` (`Scenarios`, `Charges`, `Parties`, và mở rộng `Receipts` ở GĐ3), viết `runner/scenario/load.ts`, `runner/scenario/sync.ts`, `tools/export-scenarios.ts`, `tools/lint-scenarios.ts`.
- [x] **1.3** Tách 11 bước FCL thành Action Handlers độc lập trong `actions/fcl.ts` + `actions/registry.ts`.
- [x] **1.4** Cấu hình `flows/e2e.json` và spec động `tests/e2e.spec.ts` đọc trực tiếp từ `scenarios/e2e.xlsx`.
- [x] **1.5** Xây dựng `oracle/calc.ts` + `oracle/calc.test.ts` (đạt 10/10 unit tests) + tích hợp CI `.github/workflows/playwright.yml`.
- [x] **1.6** Bộ ghi `runner/report/json-reporter.ts` xuất `results/<runId>/results.json` và `results/latest-results.json`, gắn vào `playwright.config.ts`.
- [x] **1.7** Smoke tự dò menu `tests/smoke/menu-all.spec.ts` kết hợp `config/menu-known-issues.json` và chế độ `MENU_BASELINE=1` (`.gitignore` đã mở ngoại lệ commit `results/menu-baseline-*.json`).
- [x] **1.8** Cập nhật tài liệu vận hành (`README.md`, `docs/HDSD.md`, `docs/automation-handoff.md`, `PROGRESS.md`).
- [ ] *(Live TEST)* Chạy `MENU_BASELINE=1` + commit `results/menu-baseline-test1.json` & chạy `tests/e2e.spec.ts` (FCL, LCL, AIR-01) 3 lần gắn BugID.

### GĐ2 – Luồng P1 & Ma trận trạng thái
- [x] **2.1** Tách luồng LCL thành 8 action modular trong `actions/lcl.ts`, đối chiếu Oracle `allocateByCbm` (`BUG-SMOKE-15` / `BUG-SMOKE-09`).
- [x] **2.2** Tách luồng Air thành 11 action modular trong `actions/air.ts` + tự ghi mã `charge_code` thật (Trucking, Pallet, Import Service) ở `QuotationPage.fillCosting` vào `results/resolved-charge-codes.json`.
- [x] **2.3 – 2.5** Hệ sinh thái rules Excel `rules/state-machine.xlsx` (`StatusTransitions`, `OrderBCCascade`, `InquiryQuotation`), `tools/lint-rules.ts` và spec động `tests/rules/state.spec.ts`.
- [x] **2.6** Kiểm tra kỹ thuật GĐ2 offline + cập nhật CI `.github/workflows/playwright.yml`, `package.json`, tài liệu.
- [ ] *(Live TEST)* Chạy `tests/e2e.spec.ts` (AIR-01) để chốt mã thật `Trucking`/`Pallet`/`Import Service` & chạy `tests/rules/state.spec.ts` 3 lần gắn BugID.

### GĐ4 – Vận hành & Bàn giao
- [x] **4.1** Script Nightly PowerShell `scripts/run-nightly.ps1` kiểm tra sức khỏe môi trường và chạy regression.
- [x] **4.2** Trình sinh Dashboard đơn trang `tools/build-dashboard.ts` (`results/dashboard.html` + `/dashboard` endpoint).
- [x] **4.3** Cơ chế cách ly flaky `config/quarantine.json` + `json-reporter.ts` + cấu hình Playwright.
- [x] **4.4** Ma trận quyền `rules/permissions.xlsx` + `runner/rules/permissions.ts` + `tools/lint-permissions.ts` + `tests/rules/permissions.spec.ts`.
- [x] **4.5** Bộ từ khóa P2 `specs/P2-Doc-Rate-Admin-Keyword.xlsx` (`tools/export-p2-tc.ts`).
- [x] **4.6** Cập nhật toàn bộ tài liệu (`README.md`, `docs/HDSD.md`, `docs/automation-handoff.md`, `PROGRESS.md`) và CI `.github/workflows/playwright.yml`.

---

## Nhật ký kiểm soát của Agent Manager

| Thời điểm | Sự kiện / Kiểm tra | Kết quả | Ghi chú |
|---|---|---|---|
| 2026-12-07 | Đồng bộ upstream PR #15 + audit bảo mật | Đạt | Không lộ secret trong repo; tách Air `C00001266` / `C00001240` |
| 2026-12-07 | Nghiệm thu GĐ1 (`typecheck`, `test:unit`, `lint-scenarios`, `README`, `HDSD`) | Đạt | `typecheck` sạch, `test:unit` 7/7 pass, `lint-scenarios` 0 lỗi |
| 2026-12-07 | Nghiệm thu GĐ2 (`actions/lcl.ts`, `actions/air.ts`, `rules/state-machine.xlsx`, `state.spec.ts`) | Đạt | `lint-rules` 0 lỗi, `typecheck` sạch, `playwright test --list` liệt kê 75 tests |
| 2026-12-07 | Nghiệm thu GĐ3 (`BillingPages`, `billing-e2e.spec.ts`, `Receipts` sheet, `Tariff-P2-Keyword.xlsx`, `data-ledger.ts`) | Đạt | `lint-tc Tariff` 8/8 sạch lỗi, `test:unit` 10/10 pass, `lint-scenarios` 0 lỗi, `billing:audit` 54/62 Receipt + 13/16 VAT Auto |
| 2026-12-07 | Nghiệm thu GĐ4 (`Nightly`, `Dashboard`, `Quarantine`, `Permissions`, `P2 TC`, `server.ts`) | Đạt | `lint-permissions` 0 lỗi, `lint-tc P2` 4/4 sạch lỗi, `dashboard:build` thành công, `typecheck` xanh, 170 tests trong 32 file |
