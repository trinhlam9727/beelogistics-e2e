# Beelogistics E2E Automation Suite (`OXEN ONE / SLooP FMS`)

Bộ kiểm thử tự động End-to-End, Rule Matrix và Keyword-Driven cho hệ thống quản lý vận tải **OXEN ONE / SLooP FMS** (`https://oxenone-admin.alfinac.com/`), xây dựng trên **Playwright + TypeScript + Excel**.

---

## Mục tiêu & Lộ trình triển khai

Dự án tuân theo kế hoạch chuẩn tại `docs/automation-plan/01-ke-hoach-tong.md` và `docs/automation-plan/02-chi-tiet-giai-doan.md`:

| Giai đoạn | Tên | Phạm vi chính | Trạng thái |
|---|---|---|---|
| **GĐ0** | Giữ cổng release 08/12 | Chạy `E2E-FCL-01` & `E2E-LCL-01`, đối chiếu log bug release | Code sẵn sàng, chờ chạy trên TEST |
| **GĐ1** | Nền động (Dynamic Engine) | Auth đa vai trò, `scenarios/e2e.xlsx` + linter, Actions & `flows/e2e.json`, Oracle tính tiền/W-M/By CBM/tỷ giá, JSON reporter, Smoke toàn bộ menu | Hoàn thành code & kiểm tra offline |
| **GĐ2** | Luồng P1 & Ma trận trạng thái | Dynamic LCL (`C00001224`) & Air (`C00001266`, `C00001240`), `rules/state-machine.xlsx` (Status, Order/BC Cascade, Inquiry↔Quotation), `tests/rules/state.spec.ts` | Hoàn thành code & kiểm tra offline |
| **GĐ3** | Billing & Tariff | Nối dài AR/AP Invoice, SOA, Receipt (mix currency / Selling rate), VAT Invoice, Tariff keyword (`specs/modules/Rate-Cost/Tariff.xlsx`), Sổ dữ liệu `tools/data-ledger.ts` | Hoàn thành code & kiểm tra offline |
| **GĐ4** | Vận hành & Nightly CI | Nightly script, Dashboard tổng hợp, Quarantine flaky, Ma trận quyền | Đang triển khai |

Xem chi tiết tiến độ kiểm soát bởi Agent Manager tại **`docs/automation-plan/PROGRESS.md`** và hướng dẫn sử dụng chi tiết cho QA/Operator tại **`docs/HDSD.md`**.

---

## Kiến trúc thư mục

```text
beelogistics-e2e/
├── actions/                  # Thư viện hành động theo module (GĐ1.3, GĐ2.1, GĐ2.2, GĐ2.4, GĐ3)
│   ├── fcl.ts                # 11 bước E2E FCL (Inquiry → Mark Billable)
│   ├── lcl.ts                # Luồng LCL Consol Schedule → Batch → Convert → Allocation AP
│   ├── air.ts                # Luồng Air Export/Import + kiểm tra Cargo Acceptance & tiền điều kiện
│   ├── billing/              # invoice-soa.ts, receipt.ts, vat.ts (AR/AP Invoice, SOA, Receipt, VAT)
│   ├── booking/split-merge.ts# Trạng thái & cascade Order/BC/Batch
│   ├── registry.ts           # Bản đồ action name -> ActionHandler
│   └── types.ts              # Kiểu ActionContext, FlowStepDef, FlowMap
├── config/                   # Cấu hình môi trường, auth, nhãn UI, ngoại lệ menu
│   ├── .env.example          # Mẫu biến môi trường (không chứa mật khẩu)
│   ├── menu-known-issues.json# Danh sách màn hình Coming soon / known issues
│   └── labels.json           # Danh mục nhãn UI cho Keyword Runner
├── docs/
│   ├── HDSD.md               # Hướng dẫn sử dụng từ A-Z cho QA / Operator
│   ├── automation-handoff.md # Tài liệu bàn giao kỹ thuật
│   ├── automation-plan/      # Kế hoạch tổng, chi tiết giai đoạn, PROGRESS.md
│   └── qa-release-0812/      # Tài liệu nghiệp vụ QA & mapping Inquiry↔Quotation
├── fixtures/index.ts         # Fixture đa vai trò `as('sales' | 'ops' | 'pricing' | 'test1' | 'manager')`
├── flows/e2e.json            # Định nghĩa luồng động theo từng mode (`FCL`, `LCL`, `AIR`, `FCL_BILLING`)
├── oracle/                   # Bộ tính kỳ vọng (W/M, Air CW 1:6000, By CBM, Billing/VAT/Receipt Allocation, Override ±2%)
│   ├── calc.ts
│   └── calc.test.ts          # Unit test chạy bằng `npm run test:unit`
├── pages/fms/                # Page Object Model (UI helpers, Inquiry, Quotation, Booking, Consol, Job, Status, Billing)
├── rules/                    # Ma trận quy tắc trạng thái & cascade dạng Excel (GĐ2)
│   └── state-machine.xlsx
├── runner/                   # Động cơ đọc Excel (scenarios, rules, tc), đồng bộ JSON cache, reporters
│   ├── scenario/             # load.ts, sync.ts
│   ├── rules/                # load.ts, sync.ts
│   └── report/               # xlsx-reporter.ts, bug-draft-reporter.ts, json-reporter.ts
├── scenarios/                # Kịch bản E2E dạng Excel (Scenarios, Charges, Parties, Receipts)
│   └── e2e.xlsx
├── specs/                    # Bộ TC: specs/modules/ theo Module › Submodule (config/modules.json), Billing-Receipt-VAT-Assessment.xlsx, ...
├── test-data/                # Dữ liệu mẫu đồng bộ từ TEST (smoke-e2e, e2e-samples, status-matrix, billing)
├── tests/
│   ├── e2e.spec.ts           # Spec động đọc `scenarios/e2e.xlsx` + `flows/e2e.json`
│   ├── billing/              # `billing-e2e.spec.ts` (AR/AP/SOA/Receipt/VAT + BugID guards)
│   ├── smoke/                # `e2e-fcl.spec.ts`, `e2e-lcl.spec.ts`, `menu-all.spec.ts`
│   ├── status/               # `status-transitions.spec.ts`, `inquiry-quotation-mapping.spec.ts`
│   ├── rules/state.spec.ts   # Spec động sinh từ `rules/state-machine.xlsx`
│   ├── cost/ & fin/          # Bộ khảo sát Costing/Billing/Receipt/VAT/Tariff
│   └── setup/                # Sinh storageState cho từng vai trò
└── tools/                    # CLI sinh & kiểm tra Excel (`export-*`, `lint-*`, `billing:audit`, `ledger:scan`)
```

---

## Cài đặt nhanh

1. **Cài dependencies (Node.js LTS >= 20):**
   ```bash
   npm ci
   npx playwright install chromium
   ```
2. **Tạo cấu hình môi trường TEST:**
   - Sao chép `config/.env.example` thành `config/.env.test`.
   - Điền `BASE_URL`, `OPS_USER`/`OPS_PASS`, `SALES_USER`/`SALES_PASS`, `TEST1_USER`/`TEST1_PASS` (không commit file `.env.*` lên Git).
3. **Đăng nhập lưu phiên đa vai trò (một lần trước khi chạy suite):**
   ```bash
   npm run setup:auth
   npm run setup:auth:sales
   npm run setup:auth:test1
   ```

---

## Các lệnh thường dùng

| Lệnh | Mục đích |
|---|---|
| `npm run typecheck` | Kiểm tra toàn bộ lỗi TypeScript (`tsc --noEmit`) |
| `npm run test:unit` | Chạy unit test Oracle (W/M, By CBM, Air CW, Billing/VAT, Receipt Match, Override ±2%) |
| `npm run lint-scenarios` | Kiểm tra hợp lệ file `scenarios/e2e.xlsx` (gồm sheet `Receipts`) |
| `npm run lint-rules` | Kiểm tra hợp lệ file `rules/state-machine.xlsx` |
| `npm run lint-tc -- specs/modules/Rate-Cost/Tariff.xlsx` | Kiểm tra cú pháp keyword bộ TC Tariff (`specs/modules/Rate-Cost/Tariff.xlsx`) |
| `npm run lint-modules` | Kiểm tra `config/modules.json` và mọi file testcase trong `specs/modules/` (cột chuẩn, cú pháp keyword, mã TC trùng). CI chạy lệnh này |
| `npm run lint-qa` | Kiểm tra suite, plan và khai báo module |
| `npm run billing:audit` | Rà & gắn thẻ `[Auto: Yes/No]` cho bộ TC Receipt (62) & VAT (16) |
| `npm run ledger:scan` | Quét `results/` lập sổ dữ liệu `AUTO_*` và kế hoạch Reverse/Deactivate (`results/data-ledger.json`) |
| `npm run scenarios:export` | Sinh lại `scenarios/e2e.xlsx` từ `test-data/smoke-e2e.ts` |
| `npm run rules:export` | Sinh lại `rules/state-machine.xlsx` từ `test-data/status-matrix.ts` |
| `npx playwright test tests/smoke/e2e-fcl.spec.ts --project=chromium --no-deps` | Chạy Smoke FCL (`E2E-FCL-01`) |
| `npx playwright test tests/smoke/e2e-lcl.spec.ts --project=chromium --no-deps` | Chạy Smoke LCL (`E2E-LCL-01`) |
| `npx playwright test tests/e2e.spec.ts --project=chromium --no-deps` | Chạy bộ Dynamic E2E từ `scenarios/e2e.xlsx` |
| `npx playwright test tests/billing/billing-e2e.spec.ts --project=chromium --no-deps` | Chạy suite Billing (AR/AP/SOA/Receipt/VAT) |
| `npx playwright test tests/smoke/menu-all.spec.ts --project=chromium --no-deps` | Quét toàn bộ menu (gửi thêm `MENU_BASELINE=1` để xuất baseline) |
| `npx playwright test tests/rules/state.spec.ts --project=chromium --no-deps` | Chạy ma trận quy tắc trạng thái & cascade |

---

## Báo cáo & Đầu ra

Mỗi lần chạy Playwright tự động ghi:
- **HTML Report:** `playwright-report/<env>/index.html`
- **JSON Chuẩn hóa:** `results/<runId>/results.json` và `results/latest-results.json` (gồm `runId`, `build`, `status`, `flaky`, `bugId`, `screenshots`)
- **Excel Report:** `results/<timestamp>-results.xlsx`
- **Bug Draft:** Tự động tổng hợp các ca FAIL nghi lỗi mới (loại trừ `Bug-known`)

---

## Lưu ý bảo mật

- Repo dùng tài khoản trong `config/.env.<TEST_ENV>` (đã được `.gitignore` loại trừ). Tuyệt đối không commit mật khẩu hoặc `.auth/*.json`.
- Khi hoàn tất kiểm tra và không cần agent kéo mã ngoài nữa, nên chuyển lại repository `beelogistics-e2e` về chế độ **Private**.
