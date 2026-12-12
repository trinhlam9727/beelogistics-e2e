# Beelogistics E2E Automation Suite (`OXEN ONE / SLooP FMS`)

Bộ kiểm thử tự động End-to-End, Rule Matrix và Keyword-Driven cho hệ thống quản lý vận tải **OXEN ONE / SLooP FMS** (`https://oxenone-admin.alfinac.com/`), xây dựng trên **Playwright + TypeScript + Excel**.

---

## Mục tiêu & Lộ trình triển khai

Dự án tuân theo kế hoạch chuẩn tại `docs/automation-plan/01-ke-hoach-tong.md` và `docs/automation-plan/02-chi-tiet-giai-doan.md`:

| Giai đoạn | Tên | Phạm vi chính | Trạng thái |
|---|---|---|---|
| **GĐ0** | Giữ cổng release 08/12 | Chạy `E2E-FCL-01` & `E2E-LCL-01`, đối chiếu log bug release | Nghiệm thu 08/12 (FCL/LCL đỏ ở bước Costing do lỗi app BUG-QUO-05) |
| **GĐ1** | Nền động (Dynamic Engine) | Auth đa vai trò, `scenarios/e2e.xlsx` + linter, Actions & `flows/e2e.json`, Oracle tính tiền/W-M/By CBM/tỷ giá, JSON reporter, Smoke toàn bộ menu | Hoàn thành code & kiểm tra offline |
| **GĐ2** | Luồng P1 & Ma trận trạng thái | Dynamic LCL (`C00001224`) & Air (`C00001266`, `C00001240`), `rules/state-machine.xlsx` (Status, Order/BC Cascade, Inquiry↔Quotation), `tests/rules/state.spec.ts` | Hoàn thành code & kiểm tra offline |
| **GĐ3** | Billing & Tariff | Nối dài AR/AP Invoice, SOA, Receipt (mix currency / Selling rate), VAT Invoice, Tariff keyword (`specs/modules/Rate-Cost/Tariff.xlsx`), Sổ dữ liệu `tools/data-ledger.ts` | Hoàn thành code & kiểm tra offline |
| **GĐ4** | Vận hành & Nightly CI | Nightly script, Dashboard tổng hợp, Quarantine flaky, Ma trận quyền | Đang triển khai |

Xem chi tiết tiến độ kiểm soát bởi Agent Manager tại **`docs/automation-plan/PROGRESS.md`** và hướng dẫn sử dụng chi tiết cho QA/Operator tại **`docs/HDSD.md`**.

---

## Người mới bắt đầu (không cần biết lập trình)

1. Cài: bấm đúp `cai-dat.bat` (lần đầu, hoặc sau mỗi lần lấy bản mới). Đóng Workbench trước khi cài.
2. Mở: bấm đúp `mo-workbench.bat`, trình duyệt mở `http://127.0.0.1:3000/workbench`. Tab **Kiểm tra máy** phải xanh; dòng nào đỏ có câu hướng dẫn sửa.
3. Học: đọc `docs/automation-plan/08-huong-dan-nhap-mon.md` (4 bước: viết testcase, gom suite, chạy, đọc kết quả) và làm bài tập 3 testcase.
4. Gửi testcase lên: tab **Đồng bộ** trong Workbench (đưa lên nhánh `wb/...` để Lead duyệt). Không đẩy thẳng lên `main`, máy đã chặn sẵn.
5. Lấy bản mới về máy: làm theo `docs/automation-plan/11-chuyen-may-tach-loi.md` (GitHub Desktop, đóng Workbench, chạy lại `cai-dat.bat`).

Muốn tập mà không đụng hệ thống thật: `cai-dat.bat demo` rồi `mo-workbench.bat demo` mở project mẫu (web chạy ngay trên máy, xem `projects/demo/README.md`).

---

## Kiến trúc thư mục

```text
beelogistics-e2e/
├── core/                     # @qa/core: lõi dùng chung cho mọi project (có số phiên bản, CHANGELOG.md)
│   ├── runner/               # Bộ chạy keyword Excel, resolver, adapters, reporters, khóa chạy
│   ├── workbench/            # QA Workbench (giao diện, API, Kiểm tra máy, Đồng bộ)
│   ├── pages/                # Lớp nền page object (BasePage, Table, Select, SideMenu, Login cấu hình được)
│   ├── playwright/           # defineQaConfig(), spec testcase keyword, bước đăng nhập chung
│   ├── tools/                # lint-tc, lint-qa, lint-modules, harvest-labels, migrate-layout, check-core...
│   └── server.ts             # Máy chủ Workbench
├── projects/
│   ├── demo/                 # Project mẫu chỉ có cấu hình + web chạy trên máy (tập, làm mẫu project mới)
│   └── fms/                  # Mọi thứ riêng của FMS (Oxen One)
│       ├── project.json      # Môi trường, vai và biến tài khoản, cách đăng nhập, ngôn ngữ
│       ├── config/           # modules.json, labels*.json, flows.json, .env.example (.env.<môi trường> không lên git)
│       ├── specs/modules/    # Testcase Excel theo Module › Submodule
│       ├── qa/               # Suite, plan
│       ├── actions/ oracle/ pages/fms/ flows/ scenarios/ rules/ runner/ tests/ test-data/ tools/ utils/
│       └── results/          # Kết quả chạy của project (không lên git)
├── docs/                     # Kế hoạch, hướng dẫn (docs/automation-plan/)
├── scripts/                  # run-nightly.ps1, chuyển máy sang bản tách lõi, kiểm máy bận
├── cai-dat.bat               # Bộ cài dùng chung: cai-dat.bat [tên project], mặc định fms
├── mo-workbench.bat          # Mở Workbench: mo-workbench.bat [tên project]
└── chuyen-may-tach-loi.bat   # Kiểm/chuyển máy đang ở bản cũ sang bản tách lõi (mặc định chỉ kiểm)
```

---

## Cài đặt nhanh

Trên Windows: bấm đúp `cai-dat.bat` (cài thư viện, Chromium, bật chặn đẩy thẳng main, chuyển file cũ, tạo `projects/fms/config/.env.test` từ mẫu nếu chưa có), rồi bấm đúp `mo-workbench.bat`. Đóng Workbench trước khi chạy lại `cai-dat.bat`.

Dòng lệnh (Node.js LTS >= 20):

1. **Cài dependencies:**
   ```bash
   npm ci
   npx playwright install chromium
   ```
2. **Tạo cấu hình môi trường TEST:**
   - Sao chép `projects/fms/config/.env.example` thành `projects/fms/config/.env.test`.
   - Điền `BASE_URL`, `OPS_USER`/`OPS_PASS`, `SALES_USER`/`SALES_PASS`, `TEST1_USER`/`TEST1_PASS` (không commit file `.env.*` lên Git).
3. **Đăng nhập lưu phiên đa vai trò (một lần trước khi chạy suite):**
   ```bash
   npm run setup:auth
   npm run setup:auth:sales
   ```

Máy đang chạy bản cũ (trước 12/12, mọi thứ ở gốc repo): làm theo `docs/automation-plan/11-chuyen-may-tach-loi.md`.

---

## Các lệnh thường dùng

Lệnh `npm run ...` chạy ở gốc repo và tự chạy trong `projects/fms`. Lệnh `npx playwright ...` chạy trong thư mục `projects/fms`. Đường dẫn file bên dưới tính trong `projects/fms/`.

| Lệnh | Mục đích |
|---|---|
| `npm run typecheck` | Kiểm tra toàn bộ lỗi TypeScript (`tsc --noEmit`) |
| `npm run test:unit` | Unit test lõi, FMS (Oracle: W/M, By CBM, Air CW, Billing/VAT, Receipt Match) và script bộ cài, chuyển máy, project demo, đóng gói lõi |
| `npm run check-core` | Lõi không chứa chữ riêng project, không import từ project, có tăng version/CHANGELOG |
| `npm run migrate:dry` | Xem file cũ ở gốc repo sẽ chuyển vào `projects/fms` (không đổi gì) |
| `npm run core:pack` | Đóng gói lõi `@qa/core` bản JS ra `dist/qa-core-<version>.tgz` để cài ngoài repo |
| `npm run workbench` | Mở Workbench cho FMS bằng dòng lệnh (giống `mo-workbench.bat`) |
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

Mỗi lần chạy Playwright tự động ghi (đường dẫn tính trong `projects/<tên>/`):
- **HTML Report:** `playwright-report/<env>/index.html`
- **JSON Chuẩn hóa:** `results/<runId>/results.json` và `results/latest-results.json` (gồm `runId`, `build`, `status`, `flaky`, `bugId`, `screenshots`)
- **Excel Report:** `results/<timestamp>-results.xlsx`
- **Bug Draft:** Tự động tổng hợp các ca FAIL nghi lỗi mới (loại trừ `Bug-known`)

---

## Lưu ý bảo mật

- Repo dùng tài khoản trong `projects/<tên>/config/.env.<TEST_ENV>` (đã được `.gitignore` loại trừ). Tuyệt đối không commit mật khẩu hoặc `.auth/*.json`.
- Khi hoàn tất kiểm tra và không cần agent kéo mã ngoài nữa, nên chuyển lại repository `beelogistics-e2e` về chế độ **Private**.
