# Nhật ký thay đổi của @qa/core

Mỗi lần sửa mã trong `core/` thì tăng số phiên bản trong `core/package.json` và ghi một dòng ở đây. CI sẽ nhắc khi quên (S.4.2).

## 0.1.0 – 12/12/2026
- Tách lõi khỏi phần riêng FMS (file 09, S.1). Lõi gồm: bộ chạy keyword, Workbench, bộ ghi kết quả, giải thích lỗi, lint testcase/QA/module, thu thập nhãn, tạo cấu hình Playwright (`defineQaConfig`).
- Mọi đường dẫn đi qua `paths.ts`: `projectRoot()` (biến `QA_PROJECT_DIR` hoặc thư mục đang chạy), `coreRoot()`, `repoRoot()`.
- `tools/migrate-layout.ts`: chuyển file cục bộ của bố cục cũ vào `projects/<tên>/`.
