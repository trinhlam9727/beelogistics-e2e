# Hướng Dẫn Sử Dụng Bộ Automation Test FMS (`beelogistics-e2e`)

Tài liệu này dành cho QA/Tester vận hành bộ automation trên máy cá nhân kết nối vào môi trường TEST (`https://oxenone-admin.alfinac.com/`).

---

## 1. Chuẩn bị máy chạy (làm một lần)

1. Mở terminal tại thư mục gốc dự án (`beelogistics-e2e`).
2. Cài đặt thư viện và trình duyệt Chromium (dự án chỉ chạy Chromium):
   ```bash
   npm ci
   npx playwright install chromium
   ```
3. Tạo file biến môi trường cho TEST:
   - Copy `config/.env.example` thành `config/.env.test`.
   - Điền tài khoản tương ứng các vai trò (`OPS_USER`, `SALES_USER`, `PRICING_USER`, `TEST1_USER`, `MANAGER_USER` và mật khẩu).
   - Đặt `UI_LANG=en` để giữ giao diện tiếng Anh nhất quán cho bộ locator.

> **Lưu ý:** Không commit file `config/.env.test` và thư mục `.auth/` lên Git.

---

## 2. Tạo phiên đăng nhập lưu sẵn (`setup:auth`)

Để không phải đăng nhập lại ở từng test case và giữ giao diện `ENG`, chạy lần lượt theo vai trò cần dùng:

```bash
npm run setup:auth          # Lưu phiên Ops (operator01)
npm run setup:auth:sales    # Lưu phiên Sales (sale01)
npm run setup:auth:test1    # Lưu phiên Pricing/Costing (test1)
npm run setup:auth:pricing  # Lưu phiên Pricing (nếu dùng)
npm run setup:auth:manager  # Lưu phiên Manager (khi cần duyệt)
```

- Khi phiên hết hạn (thường sau 1–2 ngày hoặc khi đổi mật khẩu), chỉ cần chạy lại nhóm lệnh trên.
- Nếu chạy spec có cờ `--no-deps`, Playwright sẽ dùng thẳng phiên đã lưu trong `.auth/`, tiết kiệm thời gian.

---

## 3. Chạy GĐ0: Smoke Giữ Cổng Release

Trong ngày release, chạy hai luồng chính với cờ `--no-deps`:

```bash
# 1. Smoke FCL (11 bước từ Inquiry → Mark Billable AR)
npx playwright test tests/smoke/e2e-fcl.spec.ts --project=chromium --no-deps

# 2. Smoke LCL (2 Order → Consol Schedule/Batch → Convert → Allocation AP → Mark Billable)
npx playwright test tests/smoke/e2e-lcl.spec.ts --project=chromium --no-deps
```

### Tùy chọn hữu ích khi chạy Smoke / Resume:
- Nếu cần bỏ qua bước `Mark Billable` (ví dụ chỉ kiểm tới Binding/AP):
  - Windows PowerShell: `$env:SKIP_BILLABLE="1"; npx playwright test tests/smoke/e2e-fcl.spec.ts --project=chromium --no-deps`
  - Bash/macOS: `SKIP_BILLABLE=1 npx playwright test tests/smoke/e2e-fcl.spec.ts --project=chromium --no-deps`
- LCL hỗ trợ chạy tiếp nếu bước trước đã tạo xong Order/Consol bằng `LCL_RESUME_ORDERS`, `LCL_RESUME_SCHEDULE`, `LCL_RESUME_CONSOL`, `LCL_RESUME_JOBS`.

---

## 4. Chạy & Sửa Kịch bản Động (`scenarios/e2e.xlsx`)

Thay vì sửa code TypeScript, QA có thể thêm hoặc sửa test case trực tiếp trên file **`scenarios/e2e.xlsx`**:

- **Sheet `Scenarios`:** Mỗi dòng là một kịch bản E2E (`ID`, `Flow` = `FCL` / `LCL` / `AIR`, `Sample`, `Mode`, `POL`, `POD`, `Container`, `Packages`, `KG`, `CBM`, `Customer`, `Carrier`, `Agent`, `Tag`, `Auto`).
  - Đặt `Auto = Yes` để bật chạy tự động; đặt `Auto = No` để tạm tắt (ví dụ `SCN-AIR-002` đang chờ hoàn thiện tiền điều kiện).
- **Sheet `Charges`:** Danh sách dòng phí AR/AP gắn với từng `Scenario ID` (`ChargeCode`, `CalcMethod`, `Unit`, `Qty`, `Currency`, `Cost`, `Selling`, `VAT`, `Side`).
- **Sheet `Parties`:** Danh sách đối tác tham gia (`Role`: `CARRIER`, `SHIPPER`, `CONSIGNEE`, `AGENT`, `VENDOR`).

### Quy trình chuẩn mỗi khi sửa file Excel:
```bash
# Bước 1: Kiểm tra cú pháp & dữ liệu trước khi chạy
npm run lint-scenarios

# Bước 2: Chạy bộ spec động
npx playwright test tests/e2e.spec.ts --project=chromium --no-deps
```
Nếu cần khôi phục hoặc cập nhật lại Excel từ file mẫu TypeScript gốc (`test-data/smoke-e2e.ts`):
```bash
npm run scenarios:export
```

---

## 5. Quét toàn bộ menu màn hình (`SMOKE-MENU-01`)

Kiểm tra nhanh toàn bộ các màn hình sidebar xem có màn nào bị lỗi `403`, `404`, `500`, trang trắng hoặc `Coming soon` ngoài danh sách đã biết:

```bash
# Chạy lần đầu để xuất danh sách baseline (không làm fail suite)
MENU_BASELINE=1 npx playwright test tests/smoke/menu-all.spec.ts --project=chromium --no-deps

# Chạy kiểm tra bình thường (màn ngoài config/menu-known-issues.json sẽ báo fail)
npx playwright test tests/smoke/menu-all.spec.ts --project=chromium --no-deps
```
Kết quả baseline ghi ra `results/menu-baseline-<role>.md` và `.json`. Các màn hình được duyệt miễn trừ đặt trong `config/menu-known-issues.json`.

---

## 6. Chạy Unit Test Oracle (Tính tiền & Quy tắc nghiệp vụ)

Bộ Oracle trong `oracle/calc.ts` kiểm chứng độc lập các công thức:
- Quy đổi **W/M LCL**: `max(CBM, KG / 1000)`
- Phân bổ **By CBM**: chia đều phần dư về HBL cuối cho khớp tổng Consol (`1.198,30` và `2.056,70 USD`)
- **Chargeable Weight Air (1:6000)**
- Tổng AR/AP theo dòng, thuế VAT và quy tắc **Override tỷ giá ±2%** (chỉ Accountant ở trạng thái Draft, có lý do).

Chạy nhanh (không cần mở trình duyệt):
```bash
npm run test:unit
```

---

## 7. Chạy Ma trận Trạng thái & Cascade (`rules/state-machine.xlsx`)

Bộ GĐ2 tách quy tắc chuyển trạng thái sang Excel 3 sheet:
- **`StatusTransitions`**: 28 ca Task, Event, Job, Shipment, Consol.
- **`OrderBCCascade`**: Cascade Order ↔ Booking Confirmation, Split/Merge BC, Consol Batch.
- **`InquiryQuotation`**: 16 sự kiện mapping Inquiry ↔ Quotation (các dòng chờ `BA-xx` tự động để `Auto = No`).

Lệnh kiểm tra và chạy:
```bash
npm run lint-rules
npx playwright test tests/rules/state.spec.ts --project=chromium --no-deps
npx playwright test tests/status/inquiry-quotation-mapping.spec.ts --project=chromium --no-deps
```
- Các ca đã gắn **BugID** (`BUG-STS-xx`, `BUG-IQ-xx`) được tự động bọc bằng `test.fail(...)` — Playwright sẽ báo xanh nếu bug vẫn tái hiện đúng như log và báo **cần kiểm tra** nếu hệ thống bất ngờ pass (đã fix!).

---

## 8. Đọc kết quả & Xử lý lỗi thường gặp

1. **Xem báo cáo trực quan:**
   ```bash
   npx playwright show-report playwright-report/test
   ```
2. **Xem JSON tổng hợp (dùng cho Dashboard):**
   Mở `results/latest-results.json` hoặc `results/<runId>/results.json`.
3. **Xem file Excel kết quả:**
   Mở file mới nhất trong thư mục `results/` có tên `<timestamp>-results.xlsx`.
4. **Lỗi thường gặp:**
   - *Giao diện tự đổi về Tiếng Việt:* Tài khoản bị người khác đăng nhập chọn VNI. Không dùng chung tài khoản automation với người thật; chạy lại `npm run setup:auth`.
   - *Lỗi timeout / ENOENT `test-results`:* Không chạy 2 lệnh Playwright song song cùng lúc trong cùng một thư mục repo.
   - *Lỗi `Missing required env variable`:* Kiểm tra lại `config/.env.test` đã đủ biến và đúng tên chưa.

---

## 9. Chạy GĐ3: Billing (AR/AP, SOA, Receipt, VAT), Tariff & Sổ Dữ Liệu

```bash
# Chạy suite Billing & kiểm tra sheet Receipts + BugID (BUG-VAT-01/03, BUG-RCV-01)
npx playwright test tests/billing/billing-e2e.spec.ts --project=chromium --no-deps

# Kiểm tra cú pháp bộ Tariff Keyword
npm run lint-tc -- specs/modules/Rate-Cost/Tariff.xlsx

# Quét kết quả để lập sổ chứng từ AUTO_* cần dọn (Deactivate / Reverse / Cancel)
npm run ledger:scan
```

### Checklist chạy live trên máy TEST để chốt hoàn tất GĐ0–GĐ2
1. **GĐ0 (0.1–0.3):** chạy `e2e-fcl.spec.ts` (`E2E-FCL-01`) và `e2e-lcl.spec.ts` (`E2E-LCL-01`) trên build release, đối chiếu `docs/qa-release-0812/log-bug-FMS-release-0812.xlsx`.
2. **1.8 & 2.6:** chạy `tests/e2e.spec.ts` (FCL, LCL, AIR-01) và `tests/rules/state.spec.ts` trên TEST mỗi bộ **3 lần**, gắn `BugID` cho mọi fail.
3. **Menu Baseline:** chạy `MENU_BASELINE=1 npx playwright test tests/smoke/menu-all.spec.ts --project=chromium --no-deps`, rồi commit `results/menu-baseline-test1.json` để Lead duyệt `config/menu-known-issues.json`.
4. **Air Charge Codes:** ở lần chạy Air đầu tiên, kiểm log/annotation hoặc `results/resolved-charge-codes.json` để chốt mã thật của `Trucking`, `Pallet`, `Import Service` vào `scenarios/e2e.xlsx` / `test-data/smoke-e2e.ts`.

---

## 9. Chạy GĐ3: Billing (AR/AP, SOA, Receipt, VAT), Tariff & Sổ Dữ Liệu

```bash
# Chạy suite Billing & kiểm tra sheet Receipts + BugID (BUG-VAT-01/03, BUG-RCV-01)
npx playwright test tests/billing/billing-e2e.spec.ts --project=chromium --no-deps

# Kiểm tra cú pháp bộ Tariff Keyword
npm run lint-tc -- specs/modules/Rate-Cost/Tariff.xlsx

# Quét kết quả để lập sổ chứng từ AUTO_* cần dọn (Deactivate / Reverse / Cancel)
npm run ledger:scan
```

### Checklist chạy live trên máy TEST để chốt hoàn tất GĐ0–GĐ2
1. **GĐ0 (0.1–0.3):** chạy `e2e-fcl.spec.ts` (`E2E-FCL-01`) và `e2e-lcl.spec.ts` (`E2E-LCL-01`) trên build release, đối chiếu `docs/qa-release-0812/log-bug-FMS-release-0812.xlsx`.
2. **1.8 & 2.6:** chạy `tests/e2e.spec.ts` (FCL, LCL, AIR-01) và `tests/rules/state.spec.ts` trên TEST mỗi bộ **3 lần**, gắn `BugID` cho mọi fail.
3. **Menu Baseline:** chạy `MENU_BASELINE=1 npx playwright test tests/smoke/menu-all.spec.ts --project=chromium --no-deps`, rồi commit `results/menu-baseline-test1.json` để Lead duyệt `config/menu-known-issues.json`.
4. **Air Charge Codes:** ở lần chạy Air đầu tiên, kiểm log/annotation hoặc `results/resolved-charge-codes.json` để chốt mã thật của `Trucking`, `Pallet`, `Import Service` vào `scenarios/e2e.xlsx` / `test-data/smoke-e2e.ts`.
