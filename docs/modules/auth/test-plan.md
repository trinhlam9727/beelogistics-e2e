# Test Plan – Automation: Login / Logout
 
| Mục | Nội dung |
|---|---|
| Dự án | beelogistics-e2e |
| Module | Auth (Login, Logout, chặn truy cập trái phép) |
| Phiên bản | 0.1 (sample) |
| Người lập | Trinh |
| Tài liệu tham chiếu | BRD Login (BR-LOGIN-01 → 07), `docs/test-cases.xlsx` |
 
## 1. Mục tiêu
- Tự động hóa toàn bộ luồng đăng nhập/đăng xuất để chạy lại sau mỗi lần deploy.
- Smoke Login chạy dưới 1 phút; toàn bộ bộ Auth chạy dưới 3 phút.
- Làm mẫu (template) cho các module tiếp theo: Inquiry, Quotation.
## 2. Phạm vi
 
**Trong phạm vi**
| Mã | Nội dung |
|---|---|
| BR-LOGIN-01 | Đăng nhập thành công, hiển thị tên user |
| BR-LOGIN-02 | Sai Email / Password |
| BR-LOGIN-03 | Bắt buộc nhập Email, Password |
| BR-LOGIN-04 | Định dạng Email |
| BR-LOGIN-05 | Tài khoản Inactive |
| BR-LOGIN-06 | Logout, không Back lại được |
| BR-LOGIN-07 | Chặn URL nội bộ khi chưa đăng nhập |
 
**Ngoài phạm vi**
- Quên mật khẩu, đổi mật khẩu, SSO, CAPTCHA/OTP.
- Khóa tài khoản sau N lần sai (chưa có rule trong BRD).
- Giao diện (màu sắc, bố cục), hiệu năng, đa trình duyệt (chỉ Chromium).
## 3. Chiến lược
| Hạng mục | Quyết định |
|---|---|
| Công cụ | Playwright + TypeScript |
| Mức test | E2E UI (Login không có API test riêng ở giai đoạn này) |
| Thiết kế | Page Object: `LoginPage`, `HeaderBar` |
| Test data | `test-data/login.json` (message, case lỗi); tài khoản trong `.env` |
| Data-driven | TC-LOGIN-004/005/006 sinh từ `validationCases` |
| Locator | Ưu tiên `data-testid` theo `docs/conventions.md` |
| Session | Test Login/Logout xóa session (`storageState` rỗng) để bắt đầu khi chưa đăng nhập |
| Suite | Theo tag – xem `docs/suite-matrix.md` |
 
## 4. Môi trường và dữ liệu
| Hạng mục | Giá trị |
|---|---|
| Môi trường | TEST (`BASE_URL` trong `.env`) |
| Trình duyệt | Chromium (Desktop Chrome) |
| Tài khoản | 1 user **Active** (`SALES_USER`), 1 user **Inactive** (`INACTIVE_USER`) |
| Dữ liệu sinh tự động | Email không tồn tại: `notexist_<timestamp>@test.com` |
| Dọn dữ liệu | Không cần (Login không tạo dữ liệu) |
 
## 5. Tiêu chí
**Bắt đầu**
- Môi trường TEST ổn định, truy cập được.
- Dev đã thêm `data-testid` cho màn hình Login và header.
- Có đủ 2 tài khoản Active / Inactive.
**Kết thúc**
- 9/9 test case đã có script (TC-LOGIN-007 được phép Skip nếu chưa có tài khoản Inactive).
- Smoke pass 100%; bộ Auth pass ≥ 95%.
- `npx playwright test tests/auth --repeat-each=5` không có lần fail.
- Không có `waitForTimeout`, locator trong file test, mật khẩu trong code.
## 6. Rủi ro và giảm thiểu
| Rủi ro | Ảnh hưởng | Giảm thiểu |
|---|---|---|
| Chưa có `data-testid` | Locator dễ hỏng | Tạm dùng `getByLabel`/`getByRole`, chỉ sửa trong Page Object |
| Không có tài khoản Inactive | Không chạy được TC-007 | `test.skip` có lý do, yêu cầu admin tạo |
| Message lỗi khác BRD | Test fail | Đối chiếu BRD → log bug hoặc cập nhật `login.json` |
| Tài khoản test bị đổi mật khẩu/khóa | Toàn bộ suite fail | Tài khoản riêng cho automation, không dùng chung |
| Môi trường chậm/down | Fail hàng loạt | `retries: 1` trên CI, báo team hạ tầng |
 
## 7. Lịch và phụ trách
| Việc | Phụ trách | Dự kiến |
|---|---|---|
| Viết test case, test plan | Trinh | Tuần 1 |
| Thêm `data-testid`, tạo tài khoản test | Dev / Admin | Tuần 1 |
| Page Object + test script | Trinh | Tuần 2 |
| Chạy ổn định, đưa lên CI | Trinh | Tuần 2 |
 
## 8. Báo cáo
- Report HTML: `npx playwright show-report` (trên CI: artifact `playwright-report`).
- Kết quả từng lần chạy ghi vào cột **Kết quả chạy** trong `docs/test-cases.xlsx`.
 