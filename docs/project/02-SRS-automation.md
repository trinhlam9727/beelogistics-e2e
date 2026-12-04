# SRS – Đặc tả yêu cầu phần mềm: Bộ Automation Test beelogistics-e2e

> **Đối tượng đặc tả:** bộ công cụ/framework/script automation test (sản phẩm của dự án), KHÔNG phải hệ thống SLooP.
> Căn cứ: `01-BRD-automation.md`. Thiết kế chi tiết: `03-FSD-automation.md`.

| Mục | Nội dung |
|---|---|
| Phiên bản | 0.1 |
| Ngày | 2026-11-09 |
| Trạng thái | Bản nháp |

## 1. Mục đích và phạm vi

Đặc tả yêu cầu cho bộ automation chạy trên Playwright + TypeScript, kiểm thử giao diện SLooP admin (môi trường TEST) theo testcase manual đã có. Đợt đầu: module Partner (tài khoản Ops), sau đó Inquiry (có điều kiện).

## 2. Mô tả tổng quan

### 2.1 Bối cảnh sản phẩm

```
Excel testcase  ->  Triage/Traceability  ->  Page Object + Spec  ->  Playwright runner  ->  HTML report + Suite matrix
(nguồn)             (phân loại TC)           (tests/, pages/)        (config, auth, env)    (docs/reports)
                                                       ^
                                       test-data/, utils/, fixtures/, api/
```

### 2.2 Người dùng sản phẩm

| Người dùng | Cách dùng |
|---|---|
| QA automation (Trinh) | Viết, chạy, bảo trì script; đọc report |
| Tester manual | Đọc report, xác nhận TC "Stale", bổ sung dữ liệu |
| Dev | Đọc lỗi/trace để sửa bug; thêm `data-testid` |
| CI (giai đoạn sau) | Chạy tự động theo lịch/PR |

### 2.3 Môi trường vận hành

- Windows 11, Node.js LTS, VS Code, PowerShell.
- `@playwright/test` ^1.64, TypeScript, `dotenv`, `tsx`, `exceljs` (đọc Excel).
- Trình duyệt: Chromium (Desktop Chrome).
- Hệ thống đích: SLooP admin – TEST. Biến môi trường chọn bằng `TEST_ENV` (`dev|test|uat`, mặc định `test`).

### 2.4 Ràng buộc

- Chỉ dùng tài khoản Ops ở đợt đầu.
- Môi trường TEST dùng chung, không được giả định dữ liệu độc quyền.
- Tuân thủ `docs/conventions.md` (cấu trúc thư mục, đặt tên, tag, thứ tự locator).

### 2.5 Giả định phụ thuộc

- Tài khoản Ops hoạt động; Partner mẫu tồn tại; UI không đổi lớn trong pilot.
- Locator thật chỉ có thể xác định bằng quan sát UI (codegen), không suy ra từ TC.

## 3. Yêu cầu chức năng (FR)

Ưu tiên: **M** = Must, **S** = Should, **C** = Could.

### 3.1 Cấu hình và môi trường

| Mã | Yêu cầu | Ưu |
|---|---|---|
| FR-ENV-01 | `playwright.config.ts` hợp lệ (không khai báo thuộc tính trùng), một `timeout` duy nhất, chỉ project Chromium, `expect.timeout` cấu hình theo `env.timeout` | M |
| FR-ENV-02 | `utils/env.ts` đọc `config/.env.<TEST_ENV>`; cung cấp `env.users.ops` (email, password, name) bên cạnh các user hiện có; thiếu biến bắt buộc phải báo lỗi rõ | M |
| FR-ENV-03 | Report HTML ghi theo từng môi trường (`playwright-report/<env>`) | M |
| FR-ENV-04 | `.env`, `config/.env.*`, `.auth/`, `test-results/`, `playwright-report/` nằm trong `.gitignore` | M |
| FR-ENV-05 | `workers` mặc định giới hạn (khuyến nghị 1–2) để tránh đụng dữ liệu TEST dùng chung; cấu hình được | M |

### 3.2 Xác thực

| Mã | Yêu cầu | Ưu |
|---|---|---|
| FR-AUTH-01 | `tests/setup/auth.setup.ts` đăng nhập một lần bằng tài khoản Ops và lưu `storageState` vào `.auth/<env>-ops.json` | M |
| FR-AUTH-02 | Project `chromium` dùng `storageState` này và phụ thuộc project `setup`; test Login/Logout ghi đè `storageState` rỗng | M |
| FR-AUTH-03 | Fixture `loginAs(role)` mở rộng được sang role khác khi có tài khoản (hiện chỉ `ops`) | S |
| FR-AUTH-04 | Test Login/Logout (9 TC) chuyển sang tài khoản Ops, thông báo lỗi lấy từ UI thật (không dùng chuỗi đoán) | M |

### 3.3 Truy vết và phân loại testcase

| Mã | Yêu cầu | Ưu |
|---|---|---|
| FR-TRC-01 | Đọc được file Excel testcase chấp nhận biến thể tên cột (`TestcaseID`/`Testcase ID`, `Test Steps`/…), bỏ qua sheet tổng hợp/hình ảnh | M |
| FR-TRC-02 | Sinh bảng truy vết cho mỗi module (`docs/modules/<module>/traceability.md`) gồm: mã TC, sheet, tóm tắt, role, ưu tiên, Status manual, loại (UI/API), **trạng thái tự động hóa**, file script, ghi chú | M |
| FR-TRC-03 | Trạng thái tự động hóa gồm: `Todo`, `In-progress`, `Done`, `Stale` (cần xác nhận), `Bug-known`, `Manual-only`, `Blocked` (thiếu tài khoản/dữ liệu) | M |
| FR-TRC-04 | Mã TC trong tên test phải khớp mã gốc trong Excel; `scripts/suite-matrix.ts` nhận diện được mọi dạng mã (`TC-PRS-UI-001`, `TC-CU-API-017`, `TC-INQ-DL-0003`) – regex hiện tại chỉ khớp `TC-<MODULE>-<số>` và cần mở rộng | M |
| FR-TRC-05 | Công cụ không được sửa file Excel testcase gốc | M |
| FR-TRC-06 | (Tùy chọn) Sinh khung spec `test.fixme` từ Excel, mỗi bước là `test.step` + `// TODO` | C |

### 3.4 Kịch bản test

| Mã | Yêu cầu | Ưu |
|---|---|---|
| FR-TST-01 | Mỗi spec chứa test đặt tên `<Mã TC> <mô tả>`, có tag suite (`@smoke`/`@regression`) và tag module (`@partner`, `@inquiry`, `@auth`) | M |
| FR-TST-02 | Quy ước tag suite: TC P1 → `@smoke` hoặc `@regression` theo duyệt của chủ dự án; P2/P3 → `@regression` | M |
| FR-TST-03 | Test chia theo nhóm Coverage của TC (Search, Create/Update, Permission, …) thành file riêng theo quy ước `<hành-động>-<đối-tượng>.spec.ts` | M |
| FR-TST-04 | Mỗi test độc lập, có ≥ 1 assertion nghiệp vụ lấy từ Expected của TC; không dùng `waitForTimeout`; không locator trong spec | M |
| FR-TST-05 | Mỗi bước/expected trong TC được thể hiện bằng `test.step` để report đọc được theo ngôn ngữ TC | S |
| FR-TST-06 | TC có bug đã biết dùng `test.fail()` hoặc `test.fixme()` kèm annotation `{ type: 'bug', description }`; TC Stale dùng `test.fixme` kèm lý do | M |
| FR-TST-07 | Điều kiện môi trường thiếu (dữ liệu, tài khoản) → `test.skip(điều_kiện, 'lý do')` | M |
| FR-TST-08 | Annotation `requirement` (cột Requirement Ref), `priority`, `severity` gắn vào test để hiển thị trong report | S |

### 3.5 Page Object và locator

| Mã | Yêu cầu | Ưu |
|---|---|---|
| FR-POM-01 | Mỗi màn hình một Page Object trong `pages/<module>/`; hành động là động từ nghiệp vụ, kiểm tra bắt đầu bằng `expect` | M |
| FR-POM-02 | Thứ tự locator: `getByTestId` → `getByRole` → `getByLabel` → `getByPlaceholder` → `getByText`; cấm CSS class và XPath (ngoại lệ `data-slot` của shadcn khi chưa có testid, phải ghi chú) | M |
| FR-POM-03 | Component dùng chung (`HeaderBar`, `SideMenu`, bảng kết quả, phân trang, toast, dialog xác nhận) đặt ở `pages/components/` | M |
| FR-POM-04 | Locator phụ thuộc ngôn ngữ UI phải đọc nhãn từ `test-data/` hoặc hằng số tập trung, không rải trong nhiều file | S |

### 3.6 Dữ liệu test

| Mã | Yêu cầu | Ưu |
|---|---|---|
| FR-DAT-01 | Dữ liệu tĩnh (thông báo, giá trị mong đợi) trong `test-data/<module>/*.json`, key camelCase | M |
| FR-DAT-02 | Dữ liệu cần duy nhất sinh bằng `utils/data-factory.ts` (timestamp/UUID ngắn), ví dụ mã/tên Partner test có tiền tố `AUTO_` | M |
| FR-DAT-03 | Dữ liệu tự tạo trong test phải đánh dấu được (tiền tố `AUTO_`) để dọn thủ công/tự động | M |
| FR-DAT-04 | Dữ liệu có sẵn trong TEST mà test phụ thuộc (ví dụ `P_2606_0004`) khai báo ở một file duy nhất và kiểm tra tồn tại trước khi dùng; thiếu → `test.skip` | M |
| FR-DAT-05 | Mật khẩu/token chỉ nằm trong `.env`/Secrets | M |

### 3.7 API (giai đoạn tùy chọn)

| Mã | Yêu cầu | Ưu |
|---|---|---|
| FR-API-01 | Thư mục `api/` có client dùng `APIRequestContext`, tái sử dụng token/cookie từ phiên Ops | C |
| FR-API-02 | Spec API đặt tên `<module>.api.spec.ts`, gắn tag `@api`; ánh xạ 31 TC `TC-PRS-API-*` và `TC-CU-API-*` | C |
| FR-API-03 | API helper dùng để tạo/dọn dữ liệu tiền đề cho UI test (nếu API cho phép) | C |

### 3.8 Báo cáo và vận hành

| Mã | Yêu cầu | Ưu |
|---|---|---|
| FR-RPT-01 | `npm run suite-matrix` sinh `docs/reports/suite-matrix.md`, không đếm trùng (chỉ một project trình duyệt) và nhận diện đủ mã TC | M |
| FR-RPT-02 | Trace/screenshot lưu khi fail (`retain-on-failure`, `only-on-failure`) | M |
| FR-RPT-03 | Script npm: `test`, `test:smoke`, `test:partner`, `typecheck`, `suite-matrix`, `trace` | S |
| FR-RPT-04 | Kết quả mỗi lần chạy có ý nghĩa được ghi vào `05-process-log.md` | M |
| FR-CI-01 | Workflow GitHub Actions chạy `npm ci`, cài Chromium, chạy suite, upload report; dùng Secrets; chỉ bật sau khi qua cổng G2 | S |

## 4. Yêu cầu phi chức năng (NFR)

| Mã | Yêu cầu | Chỉ tiêu |
|---|---|---|
| NFR-REL-01 | Độ ổn định | Test "Done" pass 5/5 với `--repeat-each=5` |
| NFR-REL-02 | Không phụ thuộc thứ tự | Chạy từng test riêng lẻ (`-g`) đều pass |
| NFR-PERF-01 | Thời gian | Smoke ≤ 5 phút; toàn bộ Partner UI ≤ 20 phút (với 1–2 worker) |
| NFR-SEC-01 | Bí mật | Không có mật khẩu/token trong mã, report, log; `.env` không commit |
| NFR-MNT-01 | Dễ bảo trì | Khi UI đổi, chỉ sửa trong `pages/` |
| NFR-MNT-02 | Dễ đọc | Tên test và step bằng tiếng Việt theo TC; mã/biến tiếng Anh |
| NFR-MNT-03 | Type safety | `npm run typecheck` không lỗi trước mỗi lần commit |
| NFR-TRC-01 | Truy vết | 100% test có mã TC; 100% TC trong phạm vi có trạng thái tự động hóa |
| NFR-DAT-01 | Không làm bẩn TEST | Dữ liệu test tạo ra nhận diện được và không xóa/sửa dữ liệu của người khác |

## 5. Giao diện bên ngoài

| Giao diện | Mô tả |
|---|---|
| UI SLooP (web) | Đối tượng test; shadcn/Radix (`data-slot`, role); chưa có `data-testid` |
| API SLooP | Ví dụ `POST /partner/search` (từ TC API); chỉ dùng ở giai đoạn tùy chọn |
| Excel testcase | Đầu vào chỉ đọc |
| Hệ thống file | `.env`, `config/.env.<env>`, `.auth/*.json` |
| GitHub Actions | Giai đoạn sau |

## 6. Quy tắc nghiệp vụ của dự án

| Mã | Quy tắc |
|---|---|
| RULE-01 | Hệ thống TEST thực tế là nguồn sự thật cao nhất; TC mâu thuẫn → đánh dấu `Stale`, không sửa expected tự ý |
| RULE-02 | Không tự động hóa TC `PENDING` chưa từng được tester chạy tay xác nhận hành vi, trừ khi chủ dự án duyệt |
| RULE-03 | TC có `Status = FAIL` → `Bug-known`; chạy được nhưng kỳ vọng fail (`test.fail`) hoặc `fixme` |
| RULE-04 | TC cần email/PDF/EDI/DB/nhiều người → `Manual-only` kèm lý do |
| RULE-05 | TC cần role khác Ops → `Blocked` đến khi có tài khoản |
| RULE-06 | Định nghĩa "Xong" theo `docs/conventions.md` mục 7 + dòng truy vết được cập nhật |

## 7. Ma trận phạm vi TC đợt đầu

### 7.1 Partner – `TestCase Partner.xlsx`

| Sheet | Tổng | UI | API | PASS | FAIL | Pending |
|---|---|---|---|---|---|---|
| TC-Search | 57 | 43 | 14 | 37 | 2 | 18 |
| TC-CreateUpdate | 72 | 55 | 17 | 43 | 2 | 27 |
| **Cộng** | **129** | **98** | **31** | **80** | **4** | **45** |

Nhóm mã: `PRS-UI/FV/BV/PV/DI/WV/API`, `CU-UI/FV/BV/PV/DI/WV/API`. UI PASS = 80 (P1&PASS = 27).

### 7.2 Inquiry – `Testcase Inquiry.xlsx`

| Sheet | Tổng | PASS | FAIL | Pending | Role trong TC | Chạy được với Ops? |
|---|---|---|---|---|---|---|
| TC-Create | 78 | 64 | 12 | 2 | Sale | Chưa (chờ tài khoản Sale) |
| TC-Search | 37 | 32 | 2 | 3 | Sale / Sale Admin | Chưa rõ – cần xác nhận |
| TC-Edit | 83 | 58 | 11 | 14 | Sale / Sale Manager | Chưa |
| TC-View | 18 | 16 | 0 | 2 | Sale / Sale Admin | Chưa rõ |
| TC-Delete | 33 | 12 | 2 | 19 | Sales / Manager / OPS | Một phần (27 TC có OPS) |
| TC-Change Status | 45 | 20 | 2 | 23 | Sales / Sale Manager / OPS | Một phần (41 TC có OPS) |
| **Cộng** | **294** | **202** | **29** | **63** | | |

> Delete và Change Status cần Inquiry có sẵn ở trạng thái xác định, nên phải có cách tạo/xác định dữ liệu (xem FSD mục dữ liệu).

## 8. Tiêu chí nghiệm thu

| Mã | Tiêu chí |
|---|---|
| ACC-01 | Cổng G0: `npm run typecheck` sạch; 9 TC Login chạy bằng tài khoản Ops và pass (hoặc có lý do ghi nhận); `.gitignore` đúng |
| ACC-02 | Cổng G1: bảng truy vết Partner đủ 129 dòng, mỗi dòng có trạng thái; ≥ 60% TC UI ở trạng thái Done và pass 5/5 |
| ACC-03 | Cổng G2: suite chạy trọn trên máy local ổn định 3 ngày liên tiếp; sẵn sàng bật CI |
| ACC-04 | Tài liệu: BRD, SRS, FSD, plan, process log được cập nhật theo thực tế |

## 9. Truy vết BRD → SRS

| BRD | SRS |
|---|---|
| BR-AUTO-01 | FR-TRC-02, FR-TRC-04, FR-TST-01, NFR-TRC-01 |
| BR-AUTO-02 | RULE-01, RULE-02, FR-TRC-03 |
| BR-AUTO-03 | FR-TST-06, RULE-03 |
| BR-AUTO-04 | FR-ENV-02, FR-ENV-04, FR-AUTH-01, FR-DAT-05, NFR-SEC-01 |
| BR-AUTO-05 | FR-DAT-02, FR-DAT-03, FR-ENV-05, NFR-DAT-01 |
| BR-AUTO-06 | FR-RPT-01, FR-RPT-02, FR-ENV-03 |
| BR-AUTO-07 | FR-RPT-04 |
| BR-AUTO-08 | FR-TRC-03, RULE-04, RULE-05 |
| BR-AUTO-09 | FR-CI-01 |
| BR-AUTO-10 | NFR-MNT-01..03, conventions |
