# Plan – Partner Search & View Detail

> **Nháp 0.1.** Chỉ chốt sau khi spec qua Cổng S (CL-01..CL-10 có trả lời). Locator dưới đây là **ý định**, chưa lấy từ UI thật.

## 1. Phụ thuộc framework (Giai đoạn 0)

| Hạng mục | Cần có | Trạng thái |
|---|---|---|
| `playwright.config.ts` hợp lệ, chỉ Chromium | Sửa lỗi TS1117, bỏ firefox/webkit | Chưa |
| `env.users.ops` + `OPS_USER/OPS_PASS/OPS_NAME` trong `config/.env.test` | Tài khoản Ops từ người dùng | Chưa (chờ tài khoản) |
| `tests/setup/auth.setup.ts` → `.auth/test-ops.json` | Đăng nhập Ops một lần | Chưa |
| `fixtures/index.ts` | `partnerSearchPage`, `partnerDetailPage` | Chưa |
| `.gitignore` chứa `.env`, `config/.env.*`, `.auth/` | | Chưa |
| `scripts/suite-matrix.ts` nhận mã `TC-PRS-FV-001` | Mở rộng regex | Chưa |

## 2. Màn hình

| Màn hình | URL | Cách vào |
|---|---|---|
| Search Partner | ❓ lấy từ UI | Menu trái › Partner |
| View Partner Detail | ❓ | Bấm dòng › "View Partner" |

## 3. Locator (cần codegen)

| Phần tử | Hướng locator | Ghi chú |
|---|---|---|
| Ô Partner Code / Name / Tax Code | `getByLabel` hoặc `getByRole('textbox', { name })` | Nhãn có thể tiếng Việt (CL-02) |
| Dropdown Status, Loại công ty, Partner Role | Radix: `getByRole('combobox', { name })` rồi `getByRole('option', { name })` | |
| Nút Tìm kiếm | `getByRole('button', { name })` | |
| Bảng kết quả | `getByRole('table')`, `getByRole('row')`, `getByRole('columnheader')` | |
| Phân trang, chọn số dòng | combobox số dòng + nút Next/Prev/First/Last | |
| Ẩn/hiện cột | nút "Columns" + checkbox | |
| Tab chi tiết | `getByRole('tab', { name })` | |
| Thông báo "No records found" | `getByText` | Chuỗi đưa vào `test-data/partner/partner.json` |

Quy tắc: khi UI chưa có `data-testid`, dùng role/label; nếu bắt buộc dùng `data-slot` ghi chú trong Page Object (Constitution #7). Đề nghị dev thêm `data-testid` cho màn hình Partner (câu hỏi mở số 7 trong `docs/project/05-process-log.md`).

## 4. Page Object

| Class | File | Hành động | Kiểm tra |
|---|---|---|---|
| `PartnerSearchPage` | `pages/partner/PartnerSearchPage.ts` | `goto()`, `search({code,name,taxCode,status,companyType,role})`, `clearFilters()`, `openPartner(code)` | `expectColumns()`, `expectOnlyRows(predicate)`, `expectNoRecords()`, `expectSortedByIdDesc()` |
| `PartnerDetailPage` | `pages/partner/PartnerDetailPage.ts` | `openTab(name)` | `expectTabs([...])`, `expectGeneralInfo({...})`, `expectAuditFields()`, `expectConsistentCodeName()` |
| `DataTable` | `pages/components/DataTable.ts` | `columnHeaders()`, `rows()`, `hideColumn()`, `showColumn()`, `quickFilter(col, v)` | `expectColumnHidden()` |
| `Pagination` | `pages/components/Pagination.ts` | `setPageSize(n)`, `next/prev/first/last()` | `expectPageSize(n)`, `expectCurrentPage(n)`, `totalRowsAcrossPages()` |

## 5. Dữ liệu test

| Dữ liệu | File | Cách có | Dọn |
|---|---|---|---|
| Partner mẫu (code, name, tax, status…) | `test-data/partner/partner.json` | Có sẵn trên TEST (CL: xác nhận) | Không |
| Thông báo mong đợi ("No records found") | `test-data/partner/partner.json` › `messages` | Từ UI thật | Không |
| Chuỗi không tồn tại | `utils/data-factory.ts` › `nonExistent(prefix)` | Sinh `AUTO_NX_<ts>` | Không cần |

Chỉ đọc, **không tạo Partner** trong spec này nên không cần dọn.

## 6. Cấu trúc file test

| File | TC | Tag |
|---|---|---|
| `tests/partner/search-partner.spec.ts` | UI-002..005, FV-001..005, BV-001..007 | `@partner` `@regression` (+`@smoke` cho P1: BV-001, BV-002, BV-006) |
| `tests/partner/view-partner.spec.ts` | BV-010, BV-012..014, DI-002..004, PV-001 | `@partner` (+`@smoke` cho P1: BV-010, DI-001, DI-002, DI-004, PV-001) |
| `tests/partner/partner-status.spec.ts` | WV-001..003 | `@partner` `@regression` |
| (sau CLARIFY) | UI-001, UI-006, PV-009, BV-008, BV-009, BV-011, BV-015, BV-016 | |
| (Blocked) | PV-002..008 | `test.skip` / chưa làm |

Test dùng `storageState` Ops từ project `chromium`; không xóa phiên.

## 7. Quyết định thiết kế

| Mã | Quyết định | Lý do |
|---|---|---|
| D-01 | Bộ lọc nhận object `search({...})` thay vì nhiều hàm | Tái dùng cho Create/Update sau này |
| D-02 | Các `expect*` gom assertion theo Expected của TC, bọc trong `test.step` ở spec | Report đọc theo ngôn ngữ TC |
| D-03 | Chuỗi UI/thông báo ở `test-data`, không nhúng trong spec | Đổi ngôn ngữ UI chỉ sửa một chỗ |
| D-04 | Test dữ liệu đọc-chỉ, kiểm tra Partner mẫu tồn tại trong `beforeAll` | Tránh fail oan do dữ liệu bị đổi |

## 8. Rủi ro riêng

| Rủi ro | Giảm thiểu |
|---|---|
| Partner mẫu bị sửa/xóa bởi người khác | Kiểm tra tồn tại trước, `test.skip` có lý do; đề nghị tạo Partner `AUTO_` riêng cho automation |
| Dropdown Radix khó thao tác | Helper `selectOption` trong component dùng chung |
| Đếm tổng qua nhiều trang chậm | Đặt page size lớn nhất (100) |
| Nhãn UI đổi ngôn ngữ | D-03 |

## 9. Cổng P

- [ ] CL-01..CL-10 đã trả lời, spec qua Cổng S
- [ ] Locator đủ từ codegen
- [ ] Dữ liệu mục 5 xác nhận
- [ ] Giai đoạn 0 xong
