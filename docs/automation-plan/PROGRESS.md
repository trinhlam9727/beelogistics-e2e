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
| **GĐ3 (3.1–3.6)** | Billing & Tariff (AR/AP Invoice, SOA, Receipt, VAT, Tariff keyword, Data ledger) | **Chưa bắt đầu** | Dự kiến triển khai sau khi nghiệm thu GĐ2 trên TEST |

---

## Chi tiết từng đầu việc

### GĐ0 – Giữ cổng release
- [x] Khôi phục guard `if (!process.env.SKIP_BILLABLE)` trong `tests/smoke/e2e-fcl.spec.ts` và `tests/smoke/e2e-lcl.spec.ts` vẫn giữ cấu trúc bảng `FCL_SAMPLES` / `LCL_SAMPLES`.
- [x] Chuẩn hóa `config/.env.example` đồng bộ với `utils/env.ts`.
- [ ] *(Thực thi trên máy kết nối TEST)* Chạy `0.1` (`E2E-FCL-01`), `0.2` (`E2E-LCL-01`), đối chiếu log bug release `0.3`.

### GĐ1 – Nền động
- [x] **1.1** Cấu hình đa vai trò (`ops`, `sales`, `pricing`, `test1`, `manager`) trong `fixtures/index.ts`, ép giao diện English.
- [x] **1.2** Thiết kế 3 sheet trong `scenarios/e2e.xlsx` (`Scenarios`, `Charges`, `Parties`), viết `runner/scenario/load.ts`, `runner/scenario/sync.ts`, `tools/export-scenarios.ts`, `tools/lint-scenarios.ts` (4 kịch bản, 33 dòng phí, 11 bên).
- [x] **1.3** Tách 11 bước FCL thành Action Handlers độc lập trong `actions/fcl.ts` + `actions/registry.ts`.
- [x] **1.4** Cấu hình `flows/e2e.json` và spec động `tests/e2e.spec.ts` đọc trực tiếp từ `scenarios/e2e.xlsx`.
- [x] **1.5** Xây dựng `oracle/calc.ts` (W/M, Air CW 1:6000, By CBM `1.198,30 / 2.056,70`, tổng AR/AP, Billing đa tiền tệ & rule Override tỷ giá ±2%) + `oracle/calc.test.ts` (`TC-ORC-001..007`, pass 7/7) + tích hợp CI `.github/workflows/playwright.yml`.
- [x] **1.6** Bộ ghi `runner/report/json-reporter.ts` xuất `results/<runId>/results.json` và `results/latest-results.json`, gắn vào `playwright.config.ts`.
- [x] **1.7** Smoke tự dò menu `tests/smoke/menu-all.spec.ts` kết hợp `config/menu-known-issues.json` và chế độ `MENU_BASELINE=1`.
- [x] **1.8** Cập nhật tài liệu vận hành (`README.md`, `docs/HDSD.md`, `docs/automation-handoff.md`, `PROGRESS.md`).

### GĐ2 – Luồng P1 & Ma trận trạng thái
- [x] **2.1** Tách luồng LCL thành 8 action modular trong `actions/lcl.ts` (`prepareOrders`, `createSchedule`, `createBatch`, `convertBatch`, `bindConsolAndJobs`, `addConsolCharges`, `allocateApByCbm`, `markBillable`), đối chiếu Oracle `allocateByCbm` (ghi nhận `BUG-SMOKE-15` / `BUG-SMOKE-09`), đăng ký `"LCL"` vào `flows/e2e.json`.
- [x] **2.2** Tách luồng Air thành 11 action modular trong `actions/air.ts` (gồm `air.checkPreconditions` kiểm Cargo Acceptance + tiền điều kiện `POL`/`POD`/`Customer`/`Carrier` và skip sạch nếu thiếu dữ liệu thay vì fail giả; tự quy đổi `USCMH → USIND` hoặc `AIR_DEST`), đăng ký `"AIR"` vào `flows/e2e.json`.
- [x] **2.3 – 2.5** Tạo hệ sinh thái rules Excel `rules/state-machine.xlsx` (`StatusTransitions`: 28 dòng, `OrderBCCascade`: 6 dòng `TC-CSC-*`, `InquiryQuotation`: 16 dòng `TC-IQ-*` với các dòng chờ BA-xx đặt `Auto = No`), viết `runner/rules/load.ts`, `runner/rules/sync.ts`, `tools/dump-rules.ts`, `tools/export-rules.ts`, `tools/lint-rules.ts`, `actions/booking/split-merge.ts`, và spec động `tests/rules/state.spec.ts` (bọc `test.fail` cho mọi BugID).
- [x] **2.6** Kiểm tra kỹ thuật GĐ2 offline + cập nhật CI `.github/workflows/playwright.yml`, `package.json`, `README.md`, `docs/HDSD.md`, `docs/automation-handoff.md`.

---

## Nhật ký kiểm soát của Agent Manager

| Thời điểm | Sự kiện / Kiểm tra | Kết quả | Ghi chú |
|---|---|---|---|
| 2026-12-07 | Đồng bộ upstream PR #15 + audit bảo mật | Đạt | Không lộ secret trong repo; tách Air `C00001266` / `C00001240` |
| 2026-12-07 | Nghiệm thu GĐ1 (`typecheck`, `test:unit`, `lint-scenarios`, `README`, `HDSD`) | Đạt | `typecheck` sạch, `test:unit` 7/7 pass, `lint-scenarios` 0 lỗi |
| 2026-12-07 | Nghiệm thu GĐ2 (`actions/lcl.ts`, `actions/air.ts`, `rules/state-machine.xlsx`, `state.spec.ts`) | Đạt | Manager QC phát hiện & sửa lỗi đặt `test.fail` trước `test.skip` ở `state.spec.ts`; `lint-rules` 0 lỗi, `typecheck` sạch, `playwright test --list` liệt kê 75 tests |
