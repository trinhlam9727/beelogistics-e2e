# Nhật ký thay đổi của @qa/core

Mỗi lần sửa mã trong `core/` thì tăng số phiên bản trong `core/package.json` và ghi một dòng ở đây. CI sẽ nhắc khi quên (S.4.2).

## 0.4.0 – 12/12/2026
- `tools/check-core.ts`: kiểm lõi sạch (chữ riêng project lấy từ project.json, import ngược, version/CHANGELOG). Project khai thêm từ cấm bằng `coreForbiddenWords`.
- Gói cài được: `bin/qa.js` (lệnh `qa`), `files`, `dependencies`, `peerDependencies`.

## 0.3.0 – 12/12/2026
- Page object 2 tầng (S.3): `pages/BasePage.ts` (`BaseUi`, `BasePage`), `pages/components/Table.ts`, `pages/components/Select.ts`, `pages/text.ts`.
- `pages/login.ts`: thêm `loginRole(page, role)` (đăng nhập theo project.json và lưu phiên); bước đăng nhập chung dùng hàm này.

## 0.2.0 – 12/12/2026
- `project.json` (S.2): môi trường, vai và biến tài khoản, cách đăng nhập, giữ ngôn ngữ giao diện, ví dụ và gợi ý trên Workbench, log bug và nguồn dashboard, tag module cũ, mẫu ID state-change, file testcase mặc định, nút không đảo ngược. `validateProject()` báo lỗi bằng câu thường.
- `pages/login.ts` (`ConfiguredLogin`) và bước đăng nhập chung `playwright/setup/auth.setup.ts`; `LoginPage`/`HeaderBar` riêng của FMS chuyển ra project.
- `playwright/keyword.ts` (`defineKeywordTests`): spec testcase Excel nằm trong lõi.
- `guard.ts`: chặn bước không đảo ngược theo `irreversibleButtons`, tag `@khong-dao-nguoc`.
- Bộ ghi kết quả ghi file spec chứa test.
- Thay đổi không tương thích: project phải có `project.json` để có vai ngoài vai `user` mặc định; `config/dashboard.json` không còn dùng.

## 0.1.0 – 12/12/2026
- Tách lõi khỏi phần riêng FMS (file 09, S.1). Lõi gồm: bộ chạy keyword, Workbench, bộ ghi kết quả, giải thích lỗi, lint testcase/QA/module, thu thập nhãn, tạo cấu hình Playwright (`defineQaConfig`).
- Mọi đường dẫn đi qua `paths.ts`: `projectRoot()` (biến `QA_PROJECT_DIR` hoặc thư mục đang chạy), `coreRoot()`, `repoRoot()`.
- `tools/migrate-layout.ts`: chuyển file cục bộ của bố cục cũ vào `projects/<tên>/`.
