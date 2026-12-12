# 09. Tách lõi dùng chung khỏi phần riêng của FMS

Ngày 12/12/2026. Trinh chọn "Tách đầy đủ ngay" lúc 22:46 trên thẻ quyết định ở thread giám sát. Mục tiêu là dùng lại tool cho project khác (ví dụ finance) mà không phải cài lại.

## 1. Cách tổ chức (đề xuất Claude chốt)

Lõi và các project vẫn nằm chung trong repo này, và dùng **npm workspaces**:

- Lõi là gói `@qa/core` trong thư mục `core/`. Gói có số phiên bản riêng (bắt đầu 0.1.0) và có CHANGELOG.
- Mỗi project là một thư mục trong `projects/<tên>/`.

Lý do chưa tách lõi ra repo riêng:

- Trinh chỉ cần cài một lần, không phải quản lý 2 repo.
- Lõi và project đổi cùng một PR, nên không lệch phiên bản.
- Khi cần, `core/` tách thành repo hoặc gói npm riêng mà không phải sửa code. Lõi đã không import gì từ project, và có lint chặn chiều import đó.

```
core/                      # @qa/core, có số phiên bản
  runner/                  # keyword, resolver, adapters, excel, report/explain, run-lock
  workbench/               # giao diện, API, impact, chế độ người mới, đồng bộ, Kiểm tra máy
  pages/                   # lớp nền: BasePage, Table, Select, SideMenu theo catalog, Login cấu hình được
  tools/                   # lint-tc, lint-qa, lint-modules, harvest-labels, preview-tc, check-core
  playwright/              # hàm tạo cấu hình Playwright từ project.json
  templates/project/       # khung cho nút "Tạo project mới"
  server.ts
projects/
  fms/
    project.json           # môi trường, vai và biến tài khoản, trang đăng nhập, ngôn ngữ
    config/                # modules.json, labels*.json, flows.json, quarantine, overrides
    specs/  qa/  flows/  oracle/  actions/  pages/  scenarios/  rules/  tests/  test-data/
    results/               # kết quả chạy của project này
  demo/                    # project mẫu thứ hai, trỏ tới web mẫu chạy trên máy
cai-dat.bat  mo-workbench.bat   # một bộ cài dùng chung
```

## 2. project.json (phần riêng duy nhất mà lõi đọc)

- `name`, `title`, `uiLang`.
- `environments`: tên môi trường kèm `baseUrl`, mặc định là `test`. File `.env.<môi trường>` vẫn chứa mật khẩu, không đưa vào Git.
- `roles`: danh sách vai. Mỗi vai có `id`, `label`, `userVar`, `passVar`, `required`, `default`.
- `login`: `path`, cách tìm ô tên đăng nhập, ô mật khẩu và nút đăng nhập (theo nhãn hoặc selector), dấu hiệu đã vào được, bước sau đăng nhập (ví dụ đổi giao diện sang English).
- `menu`: cách mở menu bên trái theo catalog.
- `tcPrefix`, `modulesFile`, `catalogFiles`, `tcFile` mặc định.
- `irreversibleKeywords`: các bước không đảo ngược, ví dụ Issue, Post, Cancel.

## 3. Các bước và nghiệm thu

| Mã | Việc | Ngày | Nghiệm thu |
|---|---|---|---|
| S.1 | Tạo `core/` và `projects/fms/`, chuyển file, workspace, đường dẫn đi qua `projectRoot()`. FMS chạy như cũ | 1 | Unit và lint giữ nguyên, 63 TC tự động |
| S.2 | project.json cho FMS. Bỏ gắn cứng trong lõi: ROLES (health), vai trong modules/tc-module, LoginPage Oxen, MODULE_TAG, chuỗi FMS trong sentences/explain/ui | 1–1,5 | Grep lõi không còn chuỗi FMS (tiêu chí c) |
| S.3 | Page object 2 tầng: lõi giữ BasePage/Table/Select/SideMenu/Login; `pages/fms` chuyển sang project và kế thừa lớp nền | 0,5–1 | Typecheck đạt; testcase keyword chỉ cần catalog |
| S.4 | Lint/CI chặn lõi import từ `projects/` và chặn chuỗi FMS trong lõi (`check-core`) | 0,5 | CI đỏ nếu vi phạm |
| S.5 | Workbench chọn project; nút "Tạo project mới" sinh khung từ `templates/project`; mỗi project có kết quả, khóa chạy, PIN và chế độ riêng | 1 | Đổi project không cần cài lại (tiêu chí d) |
| S.6 | Project `demo`: web mẫu chạy trên máy, 1 TC, chỉ dùng file cấu hình | 0,5–1 | Viết, chạy, xem kết quả 1 TC mà không sửa lõi (tiêu chí a) |
| S.7 | Tài liệu (05, 08, README), ghi nhật ký quyết định, hướng dẫn Trinh kéo bản mới về máy | 0,5 | Trinh mở Workbench thấy FMS như cũ |

Tổng cộng 5–6,5 ngày. Mỗi bước là một PR, kèm unit test và ghi chú cho bên giám sát.

## 4. Ảnh hưởng

- **Thí điểm 21/12**: nếu xong S.1–S.7 trước 19/12 thì vẫn giữ ngày. Nếu trễ thì lùi thí điểm sang 23/12 và báo Trinh trước.
- **Máy Trinh**: đường dẫn file testcase đổi từ `specs/modules/...` sang `projects/fms/specs/modules/...`. Workbench tự tìm file. Lệnh cũ `npx playwright test` thay bằng `npm run test -w projects/fms` hoặc chạy từ Workbench. Sẽ có hướng dẫn từng bước khi merge S.1.
- **Kết quả cũ**: thư mục `results/` chuyển vào `projects/fms/results/`, lịch sử vẫn xem được.

## 5. Kết quả S.1 (12/12)

- Mã lõi đã chuyển vào `core/`, gồm: `runner/` (trừ `rules/` và `scenario/` là riêng FMS), `workbench/`, `server.ts`, `pages/components` + `pages/auth`, `env.ts`, và các công cụ chung (lint-tc, lint-qa, lint-modules, harvest-labels, preview-tc, export-tc, export-label-sheet, export-manual-sheet, build-dashboard, migrate-layout).
- Mọi thứ riêng FMS đã chuyển vào `projects/fms/`, kể cả `playwright.config.ts`.
- Project gọi lõi qua `@qa/core/...` (npm workspaces). Lõi lấy thư mục chạy làm gốc project, và tìm công cụ của chính nó theo vị trí file.
- Lệnh ở gốc repo giữ nguyên tên (`npm run workbench`, `npm run typecheck`, `npm run test:unit`, `npm run lint-qa`…) và tự chạy trong `projects/fms`. CI giữ job `typecheck`.
- **Máy cũ không gãy**: `npm run workbench`, `mo-workbench.bat`, `cai-dat.bat` và `scripts/run-nightly.ps1` đều tự chạy `migrate-layout` trước. Bước này chuyển các file sau ở gốc repo vào `projects/fms/`:
  - `config/.env.*`
  - `.auth/`
  - `.runner/` (gồm PIN và chế độ)
  - `results/`

  Chạy lại nhiều lần không sao. Chỗ mới đã có thì giữ bản ở chỗ mới. Test: TC-CORE-S01.
- **Đồng bộ** khi Workbench chạy trong `projects/fms`: đường dẫn git được tính từ project. Thay đổi ngoài project không bao giờ được đưa lên. Test: TC-CORE-S02.
- **Kiểm tra**:
  - Danh sách test của Playwright: 170 test / 32 file, trùng từng dòng với trước khi chuyển.
  - Unit: 40 + 10 = 50, gồm 48 test cũ và 2 test mới.
  - Lint scenarios, rules, qa, modules, permissions và dashboard (103 bug) đều đạt.
  - Đã chạy thử Workbench: mở đủ các tab không có lỗi, và chạy suite ALL-RATE ra kết quả trong `projects/fms/results/`.
- **Còn tạm**: test lõi (`core/workbench/workbench.test.ts`) vẫn dùng dữ liệu FMS. S.2 và S.4 sẽ chuyển sang project mẫu.
