# Conventions – beelogistics-e2e
 
Quy ước chung cho toàn bộ project. Mọi test mới phải tuân theo.
 
## 1. Cấu trúc – mỗi loại nội dung một chỗ
 
| Thư mục | Chứa | Không được chứa |
|---|---|---|
| `tests/` | Kịch bản test, assertion nghiệp vụ, tag | Locator, mật khẩu, `waitForTimeout` |
| `pages/` | Locator và hành động của một màn hình | Dữ liệu cụ thể (tên khách hàng, cảng) |
| `test-data/` | Dữ liệu tĩnh, message mong đợi | Mật khẩu, dữ liệu phải duy nhất mỗi lần chạy |
| `.env` | URL, tài khoản, mật khẩu | — (không bao giờ commit) |
| `docs/` | Test plan, test case, suite matrix, quy ước | Code |
 
## 2. Đặt tên
 
| Loại | Quy ước | Ví dụ |
|---|---|---|
| Thư mục | chữ thường, nối bằng gạch ngang | `auth/`, `e2e-flows/` |
| File test | `<hành-động>-<đối-tượng>.spec.ts` | `login.spec.ts`, `create-inquiry.spec.ts` |
| File API test | `<module>.api.spec.ts` | `inquiry.api.spec.ts` |
| File setup | `<tên>.setup.ts` | `auth.setup.ts` |
| Page Object | PascalCase, kết thúc `Page` | `LoginPage.ts` |
| Component | PascalCase, tên thành phần | `HeaderBar.ts` |
| Test data | `<module>.json`, camelCase cho key | `login.json` → `invalidCredential` |
| Hàm hành động | động từ nghiệp vụ | `login()`, `logout()`, `cancel()` |
| Hàm kiểm tra | bắt đầu bằng `expect` | `expectError()`, `expectOnLoginPage()` |
| Tên test | `<Mã TC> <mô tả>` | `TC-LOGIN-002 Sai password` |
| Mã TC | `TC-<MODULE>-<3 số>` | `TC-LOGIN-001`, `TC-INQ-012` |
| Business rule | `BR-<MODULE>-<2 số>` | `BR-LOGIN-03` |
| Biến môi trường | CHỮ_HOA, `<VAI_TRÒ>_<THUỘC_TÍNH>` | `SALES_USER`, `SALES_PASS` |
 
## 3. Tag
 
| Nhóm | Tag | Ý nghĩa |
|---|---|---|
| Suite | `@smoke` | Luồng sống còn, chạy mỗi lần deploy |
| | `@regression` | Toàn bộ, chạy hằng đêm |
| Module | `@auth`, `@inquiry`, `@quotation` | Theo module nghiệp vụ |
| Loại | `@api`, `@security` | Theo loại kiểm thử |
| Trạng thái | `@wip` | Đang viết, loại khỏi regression |
 
Cách gắn: `test('TC-LOGIN-001 ...', { tag: ['@smoke', '@auth'] }, async ({ page }) => { ... })`
 
## 4. `data-testid`
 
Dạng `<module>-<field>`, chữ thường, gạch ngang.
 
| Màn hình | Phần tử | `data-testid` |
|---|---|---|
| Login | Ô Email | `login-email` |
| | Ô Password | `login-password` |
| | Nút Login | `login-submit` |
| | Thông báo lỗi chung | `login-error` |
| Header | Tên user | `header-username` |
| | Menu user | `header-user-menu` |
| | Nút Logout | `header-logout` |
 
Thứ tự ưu tiên locator: `getByTestId` → `getByRole` → `getByLabel` → `getByPlaceholder` → `getByText`. Không dùng CSS class hoặc XPath.
 
## 5. Quy tắc viết test
 
- Mỗi test độc lập, không phụ thuộc test khác.
- Mỗi test có ít nhất một assertion nghiệp vụ.
- Không dùng `waitForTimeout` – dùng `expect(...)` (tự chờ).
- Không quên `await` trước `page.` và `expect(`.
- Giá trị cần duy nhất sinh bằng timestamp: `` `notexist_${Date.now()}@test.com` ``.
- Thiếu điều kiện môi trường → `test.skip(điều_kiện, 'lý do')`, không để fail sai.
- Không commit `test.only`.
## 6. Git
 
- Nhánh: `feature/<module>-tests`, ví dụ `feature/login-tests`.
- Commit: `<Mã TC>: <nội dung>`, ví dụ `TC-LOGIN-007: thêm test tài khoản Inactive`.
- Không commit: `.env`, `node_modules/`, `.auth/`, `test-results/`, `playwright-report/`.
## 7. Định nghĩa "xong" cho một test
 
- [ ] Tên có mã TC, có tag suite + module
- [ ] Locator nằm trong Page Object
- [ ] Dữ liệu lấy từ `test-data/` hoặc `.env`
- [ ] Có assertion nghiệp vụ
- [ ] Chạy `--repeat-each=5` đều pass
- [ ] Đã cập nhật `test-cases.xlsx` và `suite-matrix.md`