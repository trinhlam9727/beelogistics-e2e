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

Bản chốt sau S.2. Kiểu dữ liệu đầy đủ ở `core/project.ts` (`ProjectConfig`), bản FMS ở `projects/fms/project.json`. Thiếu file thì lõi dùng cấu hình chung tối thiểu (1 vai `user`, biến `APP_USER`/`APP_PASS`).

| Mục | Ý nghĩa | FMS |
|---|---|---|
| `name`, `title` | Tên thư mục, tên hiện trên Workbench và tiêu đề báo cáo | `fms`, "FMS (Oxen One)" |
| `uiLang`, `locale` | Ngôn ngữ giao diện ứng dụng, locale trình duyệt | en, en-US |
| `environments` | Môi trường hợp lệ và `baseUrl` mặc định. `BASE_URL` trong `config/.env.<môi trường>` vẫn được ưu tiên | test (có địa chỉ), uat, dev |
| `roles` | Vai: `id`, `label`, `userVar`, `passVar`, `nameVar`, `required`, `excelRole`, `showInHealth` | ops (bắt buộc), test1, sales, pricing, manager, inactive |
| `defaultRole`, `roleOptions` | Vai mặc định; giá trị gợi ý cho cột Role trong Excel | ops |
| `login` | Trang, ô tên, ô mật khẩu, nút, dấu hiệu đã vào, bước trước và sau đăng nhập. Mỗi phần tử tả bằng `label`/`placeholder`/`role`+`name`/`text`/`css` | chọn ngôn ngữ, Username, Password, Login |
| `languageGuard` | Giữ ngôn ngữ giao diện trước mỗi màn | nút ngôn ngữ phải hiện ENG |
| `irreversibleButtons` | Mẫu tên nút không đảo ngược (biểu thức chính quy). Testcase bấm nút khớp mẫu bị bỏ qua nếu máy không đặt `ALLOW_IRREVERSIBLE=1` | Issue, Post, Issue & Post, Mark (as) Sent, Reverse, Refund, Void, Cancel + tên chứng từ, Delete. Nút `Cancel` đóng hộp thoại không bị chặn |
| `examples`, `placeholders` | Ví dụ dưới từng loại câu và gợi ý ô nhập trên Workbench | ví dụ màn Partner |
| `bugLog`, `bugModules`, `dashboard` | Log bug và nguồn số liệu cho trang tổng hợp | log bug release 08/12, 166/282 TC |
| `legacyModuleTags`, `stateChangeIdPattern`, `defaultTcFile` | Tag module cho file Excel cũ, mẫu ID testcase đổi dữ liệu dùng chung, file testcase mặc định | `-CS-\d+$`, Partner.xlsx |

`validateProject()` kiểm file này và báo lỗi bằng câu thường, ví dụ: "Vai "user" khai hai lần", "Mục login thiếu "password"", "Không môi trường nào có baseUrl…", "baseUrl … phải bắt đầu bằng http:// hoặc https://". Khi chạy mà môi trường không có địa chỉ: "Môi trường "uat" chưa có địa chỉ web: thêm "baseUrl" … hoặc đặt BASE_URL trong config/.env.uat".

## 3. Các bước và nghiệm thu

Danh sách việc chi tiết (mã S.0.1–S.7.5, tiêu chí xong, cách giám sát kiểm) nằm ở tab "Tách lõi" trong sheet giám sát. PR và tài liệu dùng đúng các mã đó.

**Luật (S.0.3)**:
- Mỗi bước S.x là một PR, không trộn sửa tính năng.
- Chuyển file bằng `git mv` để giữ lịch sử. `git log --follow <file>` vẫn thấy lịch sử cũ.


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
- **S.1.3 Gốc đường dẫn**: `core/paths.ts` có `projectRoot()` (biến `QA_PROJECT_DIR` hoặc thư mục đang chạy), `coreRoot()`, `repoRoot()`, `inProject()`.
  - Trong `core/` không còn `process.cwd()` nào ngoài `paths.ts`.
  - Các hằng đường dẫn tính lúc nạp (ROOT, RESULTS, khóa chạy) đã đổi thành hàm, đọc lại mỗi lần dùng.
  - Test TC-CORE-S03: đổi project giữa chừng mà PIN, chế độ, khóa chạy và trạng thái plan không lẫn giữa 2 project.
  - Chạy Workbench từ thư mục khác bằng `QA_PROJECT_DIR=…/projects/fms` vẫn đúng.
- **S.1.4**: `core/playwright/config.ts` có `defineQaConfig()` lo khóa chạy, môi trường, bộ ghi kết quả, cách ly, chromium/state-change. `projects/fms/playwright.config.ts` chỉ còn khai 4 bước đăng nhập thêm. `playwright --list` vẫn 170 test, 63 TC tự động: Partner 53, Tariff 6, và 1 TC ở mỗi file Rate-Cost, Workspace, Pending-Approval, Sales-Config.
- **S.1.1**: thêm `core/CHANGELOG.md`.
- **build-dashboard còn ở lõi** vì nó dựng trang tổng hợp từ `results/` của bất kỳ project nào. Phần riêng FMS trong file này (đường dẫn log bug, tiêu đề, file đánh giá Billing) chuyển vào project.json ở S.2.5.
- **Còn tạm**: test lõi (`core/workbench/workbench.test.ts`) vẫn dùng dữ liệu FMS. S.2 và S.4 sẽ chuyển sang project mẫu.

## 6. Kết quả S.2 (12/12)

| Mã | Đã làm | Bằng chứng |
|---|---|---|
| S.2.1 | `core/project.ts`: kiểu `ProjectConfig`, `loadProject()` đọc lại khi file đổi (theo thời điểm sửa), hàm vai/biến môi trường, `validateProject()` | TC-CORE-S04, S05 |
| S.2.2 | Vai và tài khoản lấy từ project.json: `env.ts` (môi trường hợp lệ, `baseUrl`, `users`, `authFile`), Kiểm tra máy (`health.ts`), `modules.ts`, `tc-module.ts`, `/api/status`, công cụ thu nhãn. Không còn `'ops'`, `OPS_USER` trong lõi. Thêm `MANAGER_*` vào `.env.example` cho khớp project.json | TC-WB-E01, H01 chạy trong thư mục tạm có project.json |
| S.2.3 | Ngôn ngữ giao diện: `ensureUiLanguage()` chạy theo `languageGuard` (giữ tên `ensureEnglish` để không đổi bộ chạy) | Typecheck, 63 TC liệt kê như cũ |
| S.2.4 | Đăng nhập theo cấu hình: `core/pages/login.ts` (`ConfiguredLogin`), `core/locator-cfg.ts`, bước đăng nhập chung `core/playwright/setup/auth.setup.ts` dùng khi project không có bước riêng. `LoginPage`/`HeaderBar` của Oxen chuyển vào `projects/fms/pages/` | TC-CORE-S07: đăng nhập thật trên trang mẫu, có bước sau đăng nhập |
| S.2.5 | Chuỗi FMS ra khỏi lõi: ví dụ câu, gợi ý ô nhập (`workbenchHtml()` + `placeholders`), tiêu đề Workbench và tên file zip, tag module cũ, mẫu ID state-change, module cho bản nháp bug, nguồn dashboard. Xoá `config/dashboard.json` (đã vào project.json). Spec keyword chuyển vào lõi (`defineKeywordTests`), FMS chỉ còn 1 dòng gọi kèm fixture | Grep từ khoá FMS trong mã lõi = 0 (xem dưới) |
| S.2.6 | Bước không đảo ngược theo project: `core/guard.ts`; spec bỏ qua testcase có bước khớp `irreversibleButtons` khi chưa đặt `ALLOW_IRREVERSIBLE=1` và gắn tag `@khong-dao-nguoc`; keyword Bấm chặn lần hai. Bước Issue AR của FMS dùng chung hàm `irreversibleAllowed()` | TC-CORE-S06: FMS chặn Issue/Post/Cancel chứng từ, không chặn Cancel hộp thoại; project không khai thì không chặn |
| S.2.7 | Bộ ghi kết quả lấy file spec chứa test (không phải nơi gọi `test()`), nên testcase keyword vẫn ghi `tests/tc.spec.ts` | Chạy thật 1 TC: `file = tests/tc.spec.ts`, `module = Partner` |

**Kiểm tra lại toàn bộ (12/12 23:2x)**:
- `npm run typecheck` (lõi + FMS) đạt. Unit 45 + 10 = 55/55 (thêm S04–S07).
- `playwright --list`: 170 test / 32 file, trùng từng dòng với PR 41 (chỉ khác dòng chào có tên project). 63 TC tự động: Partner 53, Tariff 6, Rate-Cost 1, Workspace 1, Pending-Approval 1, Sales-Config 1.
- lint-scenarios, lint-rules, lint-qa (5 suite, 2 plan, 30 file), lint-modules (164 TC), lint-permissions, dashboard (166/282 TC Auto, 103 bug) đạt như cũ.
- Workbench chạy trong `projects/fms`: tiêu đề "QA Workbench – FMS (Oxen One)", gợi ý `/sales/quotation`. Chạy với `QA_PROJECT_DIR` trỏ thư mục trống: tiêu đề "QA Workbench – Project", gợi ý chung `/sales/orders`.
- Grep `Oxen|Partner|Quotation|Inquiry|Tariff|Booking|Shipment|Billing|Consol|FCL|LCL|sale01|operator01|OPS_USER` (nguyên từ) trong `core/` trừ test và dữ liệu test = 0. Còn trong `workbench.test.ts` và `fixtures/onboarding` (đáp án bài tập nhập môn dùng màn Partner): chuyển sang project demo ở S.4/S.6. Mẫu báo lỗi `fixtures/report` đã đổi sang "Customer".

**Còn lại cho bước sau**: page object 2 tầng (S.3), lệnh `check-core` tự grep và chặn import ngược trong CI (S.4), test lõi dùng project demo thay FMS (S.4/S.6).

## 7. Kết quả S.3 (12/12)

| Mã | Đã làm | Bằng chứng |
|---|---|---|
| S.3.1 | Lớp nền trong lõi: `core/pages/BasePage.ts` (`BaseUi`: field, input, choose có gõ lọc và thử lại, select, table, row, confirm, toast theo chuẩn ARIA; `BasePage`: path + heading + open), `components/Table.ts`, `components/Select.ts` (dùng chung cách đọc bảng và chọn dropdown với bộ chạy keyword), `pages/text.ts` (escapeRe, parseVn, parseEn), `SideMenu` | TC-CORE-S09 trên trang mẫu: điền theo nhãn, chọn dropdown, đọc cột/ô/số dòng, báo thiếu cột, hộp xác nhận, thông báo, tự dò 3 mục menu |
| S.3.2 | FMS kế thừa: `projects/fms/pages/fms/ui.ts` thành `class Ui extends BaseUi`, chỉ còn phần riêng FMS (gõ mã chọn gợi ý, hộp lookup, chờ API action-process, lịch react-day-picker, toast sonner). Các màn FMS dùng `Ui` nên kế thừa lớp nền mà không đổi chỗ gọi. `parseVn`/`escapeRe` vẫn import được từ chỗ cũ | Typecheck đạt; `playwright --list` 170 test trùng S.2 |
| S.3.3 | Testcase keyword chỉ cần catalog nhãn, không cần page object (spec ở lõi từ S.2, không import `pages/`) | 63 TC tự động như cũ |
| S.2.4 (bổ sung theo giám sát) | FMS đăng nhập qua `ConfiguredLogin` theo project.json: 5 bước setup (ops, sales, manager, pricing, test1) gọi `fmsLogin()` → `loginRole()` của lõi. Cách viết tay cũ giữ trong `pages/auth/legacy-login.ts`, chỉ dùng khi đặt `FMS_LEGACY_LOGIN=1` | TC-CORE-S08: cấu hình login FMS chạy đúng trên trang giả lập màn login (chọn ENG, Username/Password, Login, Dashboard, ENG) và dừng với câu báo rõ khi không chọn được ENG. Chạy trên TEST thật: đưa vào bước Trinh thử S.7.5 cùng SUITE-SMOKE-MENU |

**Kiểm tra (12/12 23:3x)**: typecheck đạt; unit 47 + 10 = 57/57; `playwright --list` trùng S.2; lint-qa, lint-modules, dashboard như cũ; grep từ khoá FMS (thêm alfinac, sonner) trong mã lõi = 0; lõi không import gì từ `projects/`.

**Chưa làm, ghi rõ**: các lớp màn FMS (InquiryCreatePage…) chưa đổi sang `extends BasePage`. Chúng kế thừa qua `Ui`. Đổi từng lớp sẽ làm khi có lần chạy thật để đối chiếu, không đổi mù.

## 8. Kết quả S.4 (12/12)

| Mã | Đã làm | Bằng chứng |
|---|---|---|
| S.4.1 | `core/tools/check-core.ts` (`npm run check-core`, bước riêng trong job CI `typecheck`): (1) lõi không có chữ riêng project, từ cấm lấy từ chính các project.json (`coreForbiddenWords`, tên máy chủ trong `baseUrl`, biến tài khoản của vai), so nguyên từ; (2) lõi không import từ `projects/` hay alias của project; (3) sửa mã lõi phải tăng `version` và có mục CHANGELOG (so với `origin/main`, CI lấy đủ lịch sử) | TC-CORE-S10 (project giả "shop": bắt chữ, bỏ qua "basketball" và fixtures, bắt import ngược, bắt quên tăng version/CHANGELOG), TC-CORE-S11 (lõi thật sạch) |
| S.4.2 | Nhắc version/CHANGELOG nằm trong check-core (mục 3 ở trên) | TC-CORE-S10 |
| S.4.3 | Đóng gói: `npm run core:pack` ra `dist/qa-core-<version>.tgz` (bỏ test lõi, dữ liệu test). Gói có lệnh `qa` (`qa workbench`, `qa lint-qa`, `qa harvest-labels`, `qa dashboard`, `qa migrate`, `qa check-core`, `qa version`), phụ thuộc dotenv/read-excel-file/write-excel-file/tsx, `@playwright/test` là peer | Cài vào thư mục trống ngoài repo (`/tmp/qa-ext/shop`, chỉ có project.json): `npx qa version` = 0.3.0, `npx qa workbench` mở trang "QA Workbench – Shop thử", `/api/status` liệt kê CLERK_USER/CLERK_PASS của project đó. Chạy testcase demo từ gói cài ngoài repo: nghiệm thu (e) ở S.6 |
| S.4.4 | Test lõi tự chuyển vào project dùng thử qua `workbench/fixtures/use-test-project.ts` (biến `QA_TEST_PROJECT`), script `test:unit` của lõi không còn tên FMS | Unit chạy trong thư mục sạch (không .env, không .auth) |

**Kiểm tra (12/12 23:4x)**: typecheck đạt; unit 49 + 10 = 59/59 trong thư mục sạch; check-core OK (37 từ cấm); `playwright --list` 170 test.

## 8b. Bộ cài dùng chung và chuyển máy (PR A, 13/12)

Chi tiết và hướng dẫn từng bước: file 11. Tóm tắt:
- `cai-dat.bat`, `mo-workbench.bat` nhận tên project (mặc định fms); `scripts/run-nightly.ps1 -Project <tên>`.
- `migrate-layout` có `--dry-run`, `--backup`, `--backup-auto`; mở Workbench và cài đặt đều chuyển file cũ có sao lưu (G-29). Kiểm tra máy báo file kiểu cũ còn ở gốc.
- `cai-dat.bat` chờ đóng Workbench, dừng hẳn khi lỗi, kiểm đủ thư viện sau npm ci, không dùng npx (G-30).
- `chuyen-may-tach-loi.bat`: máy bản cũ sang bản mới (mặc định chỉ kiểm, sao lưu, nhánh wb/, quay lại); Lead chuyển nhánh wb/ bố cục cũ bằng `--chuyen-nhanh`.

Bảng kiểm tiêu chí lớn (a)–(f) sau PR A:

| Tiêu chí | Nội dung | Trạng thái | Bằng chứng |
|---|---|---|---|
| (a) | Project demo chỉ bằng cấu hình, viết/chạy/xem 1 TC không sửa lõi | Chưa làm | PR B (S.6.1–S.6.2); S.6.3–S.6.4 chờ S.5 |
| (b) | FMS chạy như cũ, 63 TC tự động | Đạt (cloud) | `playwright --list` 170 test / 32 file như trước; unit lõi 54 + FMS 10 + script 13; lint như cũ. Chạy thật trên TEST ở S.7.5 |
| (c) | Lõi không có chữ riêng FMS | Đạt | `check-core` OK 0.5.2 (37 từ cấm) |
| (d) | Đổi project không cài lại | Đạt (cloud), PR S.5 | TC-WB-S5-03, TC-WB-UI-22 (giao diện → API → đổi thư mục và biến môi trường; khởi động lại máy chủ vào project chọn gần nhất). Còn thử trên máy Windows của Trinh |
| (e) | Lõi dùng được ngoài repo | Đạt ở S.4 | S.4.3; PR A không đổi cách đóng gói (thêm loại trừ file test mới) |
| (f) | Máy Trinh không gãy khi lấy bản mới | Đạt phần cloud kiểm được | TC-MIG-01..07, TC-CORE-S12/S13, TC-BAT-01..06, run-nightly chạy thật bằng PowerShell; còn chạy .bat thật trên Windows (S.7.5) |

## 8c. Project demo chỉ bằng cấu hình và gói JS (PR B, 13/12)

Phạm vi: S.6.1–S.6.2 (project demo, web mẫu trên máy, chạy 1 TC không sửa lõi), G-34 (gói lõi bản JS cài ngoài repo), G-35 (xuống dòng cố định). S.6.3–S.6.4 (đổi project trên Workbench) chờ S.5 của builder. Chi tiết project demo: `projects/demo/README.md`.

Project demo (`projects/demo/`) chỉ có file cấu hình, web mẫu và Excel, không có dòng mã test nào:
- `project.json`: môi trường test `http://127.0.0.1:4310`, vai `user` (DEMO_USER/DEMO_PASS), cách đăng nhập theo nhãn ô, `localApp { dir: "app", port: 4310 }`.
- `app/`: web tĩnh (đăng nhập, danh sách khách hàng có ô tìm, ô chọn City, bảng; form tạo khách), dữ liệu trong trình duyệt.
- `config/modules.json`, `config/harvest.json`, `config/labels.json` (thu nhãn bằng `harvest-labels` của lõi), `specs/modules/Customer.xlsx` (2 TC viết bằng Workbench).

Lõi đổi gì và vì sao (ghi đủ trong `core/CHANGELOG.md`, bản 0.6.1):

| Thay đổi | Vì sao |
|---|---|
| `project.json` có `localApp`; `tools/local-app.ts`; Playwright `webServer` và Workbench tự bật web | Project có web chạy trên máy (demo, đào tạo) không cần mạng hay hệ thống thật |
| `playwright/default.config.ts`, `config-path.ts`; Workbench và `qa test` tự thêm `--config` | Project không có mã thì cũng không có `playwright.config.ts` |
| Thiếu `flows.json`, `overrides.json`, `labels.json` thì coi là rỗng | Project mới chưa có các file này, trước đây báo ENOENT |
| `adapters/select.ts` chọn được `<select>` HTML thật | Lớp Select dùng chung chỉ biết dropdown kiểu thư viện; sửa ở lớp chung nên mọi project hưởng |
| `paths.coreFile()`, `specFilterArgs()`, `testMatch` nhận `.js`, build `scripts/dong-goi-loi.js` | G-34: gói cài ngoài repo chỉ có .js + .d.ts |
| `tests-pw/imports.spec.ts` bỏ qua có lý do khi project không có file .ts | Project chỉ cấu hình không import lõi, không có gì để kiểm |

Không sửa `core/workbench/ui*.ts`, `ui-*.js` (builder giữ U.15 phần B + S.5).

Bằng chứng (máy cloud, 13/12):
- TC-DEMO-02: `qa test` trong projects/demo tự bật web, đăng nhập theo project.json, 3 passed (đăng nhập + TC-CUSTOMER-001 + 002).
- Workbench mở trong projects/demo: Tổng quan CUSTOMER 2 TC, Kiểm tra máy xanh, chạy suite ALL-CUSTOMER 2/2 đạt.
- TC-DEMO-03, tiêu chí (a): chép cấu hình sang project thứ ba `demo2` (đổi tên, cổng 4320, biến SHOP2_USER/SHOP2_PASS), 3 passed, kết quả ghi trong demo2, `git status core` không đổi.
- TC-PACK-01/02, tiêu chí (e): `npm run core:pack` ra `dist/qa-core-<version>.tgz` chỉ có .js + .d.ts (76 + 76), `exports "./*"` → `.js` + `.d.ts`; cài gói vào thư mục trống ngoài repo cùng bản chép project demo, `qa test --grep TC-CUSTOMER-001` 2 passed bằng mã `.js` của gói. `qa lint-modules`, `qa lint-qa`, `qa workbench` cũng chạy được từ gói.
- TC-BAT-07, G-35: `.gitattributes` mã LF, `.bat/.cmd/.ps1` CRLF, xlsx/ảnh nhị phân; không còn file chữ nào lưu CRLF trong repo (16 file cũ đã chuẩn hóa); `cai-dat.bat` đặt `core.fileMode false` để Windows không coi đổi quyền chạy (core/bin/qa.js) là sửa file.
- Toàn bộ: typecheck, check-core, unit lõi 62 + FMS 10 + script 19, test:imports (fms 3 đạt; demo 2 đạt, 1 bỏ qua có lý do), lint-scenarios/rules/qa/permissions/modules, dashboard, `playwright --list` FMS 170 test / 32 file như trước.

### S.6.3–S.6.4: project demo và project mới trên Workbench (13/12)

Làm hoàn toàn bằng giao diện Workbench, kiểm bằng Q-GATE `tests-journey/demo-project.journey.ts` (chạy trên CI Ubuntu và Windows):

- S.6.3 (D1–D3b): project demo, điền tài khoản ở 1.4, đăng nhập bằng nút ở 1.7, Lead bật Nâng cao bằng PIN; xóa nhãn rồi tick cả 2 màn của Customer, bấm "Thu nhãn 2 màn đã chọn" → mỗi màn có nhãn; nhãn thu bằng nút trùng từng phần tử với `projects/demo/config/labels.json` trong repo (nên không phải sửa file này); gom suite Customer, Chạy, Fail 0 → Tổng quan: Customer **Sẵn sàng**.
- S.6.4 (D4–D10), tiêu chí (a) đầy đủ: "+ Tạo project mới" (Demo 2, mã demo2, địa chỉ web mẫu) → Mở → tài khoản DEMO2_USER/DEMO2_PASS → đăng nhập theo khung đăng nhập mặc định → thêm màn Customer List ở Màn & nhãn, thu nhãn → "+ Chức năng" Customer Search, viết 2 testcase bằng câu (1 đúng, 1 cố ý sai chữ để có lỗi) → suite → Chạy: Đạt 1, Fail 1 → trang kết quả có câu lỗi dễ hiểu, bước lỗi, ảnh chụp tải được. `git status core/` trước và sau như nhau; file của demo2 sẽ lên git chỉ là cấu hình và Excel (không có .ts/.js).

Bảng kiểm tiêu chí lớn (a)–(f), cập nhật 13/12 sau khi PR 51 merge (@qa/core 0.6.1), sửa lại sau S.6.3–S.6.4. "Đạt" chỉ ghi khi giám sát đã tự kiểm lại; còn chờ gì thì ghi rõ.

| Tiêu chí | Nội dung | Trạng thái | Bằng chứng | Còn chờ |
|---|---|---|---|---|
| (a) | Project demo chỉ bằng cấu hình, viết/chạy/xem 1 TC không sửa lõi | **Đạt** (giám sát kiểm 13/12) | Giám sát tự tạo `projects/demo3` chỉ bằng chép cấu hình (cổng 4339, biến DEMO3_*), `qa test` 3 passed, `git status core` không đổi. TC-DEMO-02/03 chạy thật trên CI (không bỏ qua). S.6.3–S.6.4 (13/12): Q-GATE D1–D10 (`tests-journey/demo-project.journey.ts`) làm cả vòng trên giao diện: thu nhãn demo bằng nút → Customer 🟢 Sẵn sàng; "Tạo project mới" demo2 → Mở → đăng nhập → thêm màn, thu nhãn → viết TC bằng câu → suite → Chạy → kết quả có ảnh chụp; `git status core` không đổi, demo2 không có file mã | Giám sát kiểm lại D1–D10 |
| (b) | FMS chạy như cũ, 63 TC tự động | Đạt phần cloud, chưa nghiệm thu | `playwright --list` 170 test / 32 file như trước tách; unit FMS 10/10; lint-scenarios/rules/qa/permissions/modules như cũ | Chạy thật trên TEST bằng máy Trinh (SUITE-SMOKE-MENU, đăng nhập kiểu mới) ở S.7.5, chỉ khi Trinh yêu cầu |
| (c) | Lõi không có chữ riêng FMS | **Đạt** (giám sát kiểm 12/12) | `check-core` chạy mỗi PR trên Ubuntu và Windows: 39 từ cấm, không import ngược, có version/CHANGELOG. Giám sát chèn thử "Oxen One" vào core/paths.ts, check-core báo lỗi | Không |
| (d) | Đổi project không cài lại | Đạt (cloud, CI Ubuntu + Windows) | S.5 (PR 58): TC-WB-S5-03, TC-WB-UI-22, Q-GATE J14 và D4 (tạo project trên trang 1.1, bấm Mở, Workbench sang project mới không cài lại, quay lại project cũ còn nguyên dữ liệu) | Thử trên máy Windows của Trinh (S.7.5), chỉ khi Trinh yêu cầu |
| (e) | Lõi dùng được ngoài repo | **Đạt** (giám sát kiểm 13/12) | `npm run core:pack` ra gói chỉ .js + .d.ts; TC-PACK-02 cài vào thư mục trống ngoài repo, chạy TC-CUSTOMER-001 qua Playwright 2 passed, chạy thật trên CI | Không |
| (f) | Máy Trinh không gãy khi lấy bản mới | Đạt phần cloud, chưa nghiệm thu | TC-MIG-01..07, TC-CORE-S12/S13, TC-BAT-01..07, run-nightly chạy thật bằng PowerShell trên cloud | Chạy `cai-dat.bat`, `mo-workbench.bat`, `chuyen-may-tach-loi.bat` thật trên máy Windows của Trinh (S.7.5), chỉ khi Trinh yêu cầu |

## 9. Bảng phân loại file (S.0.1, S.0.2)

Bảng gồm mọi file của `runner/`, `workbench/`, `tools/`, `utils/`, `fixtures/`, `pages/`, `server.ts` và `playwright.config.ts` trên main trước khi tách: 91 file và cấu hình Playwright. Không tính `workbench/fixtures/`, vì đó là dữ liệu test của lõi và nằm cùng lõi.

Các công cụ chỉ phục vụ FMS (S.0.2) đã sang project:
- export-tariff-tc, export-p2-tc, tag-billing-tcs
- export-scenarios, export-rules, export-permissions và các lint tương ứng
- dump-*, data-ledger
- utils/billing-calc, utils/data-factory
- runner/scenario, runner/rules
- oracle, actions, pages/fms

Lõi chỉ còn các phần mà project nào cũng dùng.

| File cũ | Chỗ mới | Lõi/Project | Lý do |
|---|---|---|---|
| `fixtures/index.ts` | `projects/fms/fixtures/index.ts` | Project FMS | Fixture đăng nhập theo vai của FMS |
| `pages/auth/LoginPage.ts` | `core/pages/auth/LoginPage.ts` | Lõi | Lớp nền giao diện (S.3 tách tiếp phần riêng FMS) |
| `pages/components/HeaderBar.ts` | `core/pages/components/HeaderBar.ts` | Lõi | Lớp nền giao diện (S.3 tách tiếp phần riêng FMS) |
| `pages/components/SideMenu.ts` | `core/pages/components/SideMenu.ts` | Lõi | Lớp nền giao diện (S.3 tách tiếp phần riêng FMS) |
| `pages/fms/BillingPages.ts` | `projects/fms/pages/fms/BillingPages.ts` | Project FMS | Page object nghiệp vụ FMS |
| `pages/fms/BookingPages.ts` | `projects/fms/pages/fms/BookingPages.ts` | Project FMS | Page object nghiệp vụ FMS |
| `pages/fms/ConsolPages.ts` | `projects/fms/pages/fms/ConsolPages.ts` | Project FMS | Page object nghiệp vụ FMS |
| `pages/fms/InquiryPages.ts` | `projects/fms/pages/fms/InquiryPages.ts` | Project FMS | Page object nghiệp vụ FMS |
| `pages/fms/QuotationPage.ts` | `projects/fms/pages/fms/QuotationPage.ts` | Project FMS | Page object nghiệp vụ FMS |
| `pages/fms/ShipmentJobPages.ts` | `projects/fms/pages/fms/ShipmentJobPages.ts` | Project FMS | Page object nghiệp vụ FMS |
| `pages/fms/StatusPages.ts` | `projects/fms/pages/fms/StatusPages.ts` | Project FMS | Page object nghiệp vụ FMS |
| `pages/fms/flows.ts` | `projects/fms/pages/fms/flows.ts` | Project FMS | Page object nghiệp vụ FMS |
| `pages/fms/ui.ts` | `projects/fms/pages/fms/ui.ts` | Project FMS | Page object nghiệp vụ FMS |
| `playwright.config.ts` | `projects/fms/playwright.config.ts` | Project FMS | Cấu hình Playwright của FMS (gọi defineQaConfig của lõi) |
| `playwright.config.ts` | `projects/fms/playwright.config.ts` | Project FMS | Cấu hình Playwright của FMS (gọi defineQaConfig của lõi) |
| `runner/adapters/select.ts` | `core/runner/adapters/select.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/adapters/table.ts` | `core/runner/adapters/table.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/catalog.ts` | `core/runner/core/catalog.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/collation.ts` | `core/runner/core/collation.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/describe.ts` | `core/runner/core/describe.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/errors.ts` | `core/runner/core/errors.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/impact.ts` | `core/runner/core/impact.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/language.ts` | `core/runner/core/language.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/prepare.ts` | `core/runner/core/prepare.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/registry.ts` | `core/runner/core/registry.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/runner.ts` | `core/runner/core/runner.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/settle.ts` | `core/runner/core/settle.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/steps.ts` | `core/runner/core/steps.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/tokens.ts` | `core/runner/core/tokens.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/core/types.ts` | `core/runner/core/types.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/excel/load.ts` | `core/runner/excel/load.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/excel/reader.ts` | `core/runner/excel/reader.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/keywords/actions.ts` | `core/runner/keywords/actions.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/keywords/check.ts` | `core/runner/keywords/check.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/keywords/index.ts` | `core/runner/keywords/index.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/report/bug-draft-reporter.ts` | `core/runner/report/bug-draft-reporter.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/report/explain.ts` | `core/runner/report/explain.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/report/json-reporter.ts` | `core/runner/report/json-reporter.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/report/progress-reporter.ts` | `core/runner/report/progress-reporter.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/report/xlsx-reporter.ts` | `core/runner/report/xlsx-reporter.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/resolver/locate.ts` | `core/runner/resolver/locate.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/resolver/overrides.ts` | `core/runner/resolver/overrides.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/resolver/scope.ts` | `core/runner/resolver/scope.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/rules/load.ts` | `projects/fms/runner/rules/load.ts` | Project FMS | Luật trạng thái/phân quyền của FMS (state-machine, permissions) |
| `runner/rules/permissions-sync.ts` | `projects/fms/runner/rules/permissions-sync.ts` | Project FMS | Luật trạng thái/phân quyền của FMS (state-machine, permissions) |
| `runner/rules/permissions.ts` | `projects/fms/runner/rules/permissions.ts` | Project FMS | Luật trạng thái/phân quyền của FMS (state-machine, permissions) |
| `runner/rules/sync.ts` | `projects/fms/runner/rules/sync.ts` | Project FMS | Luật trạng thái/phân quyền của FMS (state-machine, permissions) |
| `runner/run-lock.ts` | `core/runner/run-lock.ts` | Lõi | Bộ chạy keyword chung (đọc Excel, tìm phần tử theo catalog, ghi kết quả), không gắn nghiệp vụ |
| `runner/scenario/load.ts` | `projects/fms/runner/scenario/load.ts` | Project FMS | Kịch bản E2E dữ liệu của FMS |
| `runner/scenario/sync.ts` | `projects/fms/runner/scenario/sync.ts` | Project FMS | Kịch bản E2E dữ liệu của FMS |
| `server.ts` | `core/server.ts` | Lõi | Máy chủ Workbench |
| `tools/build-dashboard.ts` | `core/tools/build-dashboard.ts` | Lõi | Công cụ chung cho testcase/catalog/kết quả của mọi project |
| `tools/data-ledger.ts` | `projects/fms/tools/data-ledger.ts` | Project FMS | Công cụ chỉ phục vụ dữ liệu FMS (xuất/kiểm Excel riêng, sổ dữ liệu) |
| `tools/dump-rules.ts` | `projects/fms/tools/dump-rules.ts` | Project FMS | Công cụ chỉ phục vụ dữ liệu FMS (xuất/kiểm Excel riêng, sổ dữ liệu) |
| `tools/dump-scenarios.ts` | `projects/fms/tools/dump-scenarios.ts` | Project FMS | Công cụ chỉ phục vụ dữ liệu FMS (xuất/kiểm Excel riêng, sổ dữ liệu) |
| `tools/export-label-sheet.ts` | `core/tools/export-label-sheet.ts` | Lõi | Công cụ chung cho testcase/catalog/kết quả của mọi project |
| `tools/export-manual-sheet.ts` | `core/tools/export-manual-sheet.ts` | Lõi | Công cụ chung cho testcase/catalog/kết quả của mọi project |
| `tools/export-p2-tc.ts` | `projects/fms/tools/export-p2-tc.ts` | Project FMS | Công cụ chỉ phục vụ dữ liệu FMS (xuất/kiểm Excel riêng, sổ dữ liệu) |
| `tools/export-permissions.ts` | `projects/fms/tools/export-permissions.ts` | Project FMS | Công cụ chỉ phục vụ dữ liệu FMS (xuất/kiểm Excel riêng, sổ dữ liệu) |
| `tools/export-rules.ts` | `projects/fms/tools/export-rules.ts` | Project FMS | Công cụ chỉ phục vụ dữ liệu FMS (xuất/kiểm Excel riêng, sổ dữ liệu) |
| `tools/export-scenarios.ts` | `projects/fms/tools/export-scenarios.ts` | Project FMS | Công cụ chỉ phục vụ dữ liệu FMS (xuất/kiểm Excel riêng, sổ dữ liệu) |
| `tools/export-tariff-tc.ts` | `projects/fms/tools/export-tariff-tc.ts` | Project FMS | Công cụ chỉ phục vụ dữ liệu FMS (xuất/kiểm Excel riêng, sổ dữ liệu) |
| `tools/export-tc.ts` | `core/tools/export-tc.ts` | Lõi | Công cụ chung cho testcase/catalog/kết quả của mọi project |
| `tools/harvest-labels.ts` | `core/tools/harvest-labels.ts` | Lõi | Công cụ chung cho testcase/catalog/kết quả của mọi project |
| `tools/lint-modules.ts` | `core/tools/lint-modules.ts` | Lõi | Công cụ chung cho testcase/catalog/kết quả của mọi project |
| `tools/lint-permissions.ts` | `projects/fms/tools/lint-permissions.ts` | Project FMS | Công cụ chỉ phục vụ dữ liệu FMS (xuất/kiểm Excel riêng, sổ dữ liệu) |
| `tools/lint-qa.ts` | `core/tools/lint-qa.ts` | Lõi | Công cụ chung cho testcase/catalog/kết quả của mọi project |
| `tools/lint-rules.ts` | `projects/fms/tools/lint-rules.ts` | Project FMS | Công cụ chỉ phục vụ dữ liệu FMS (xuất/kiểm Excel riêng, sổ dữ liệu) |
| `tools/lint-scenarios.ts` | `projects/fms/tools/lint-scenarios.ts` | Project FMS | Công cụ chỉ phục vụ dữ liệu FMS (xuất/kiểm Excel riêng, sổ dữ liệu) |
| `tools/lint-tc.ts` | `core/tools/lint-tc.ts` | Lõi | Công cụ chung cho testcase/catalog/kết quả của mọi project |
| `tools/preview-tc.ts` | `core/tools/preview-tc.ts` | Lõi | Công cụ chung cho testcase/catalog/kết quả của mọi project |
| `tools/tag-billing-tcs.ts` | `projects/fms/tools/tag-billing-tcs.ts` | Project FMS | Công cụ chỉ phục vụ dữ liệu FMS (xuất/kiểm Excel riêng, sổ dữ liệu) |
| `utils/billing-calc.ts` | `projects/fms/utils/billing-calc.ts` | Project FMS | Tiện ích nghiệp vụ FMS (tính tiền, sinh dữ liệu AUTO_) |
| `utils/data-factory.ts` | `projects/fms/utils/data-factory.ts` | Project FMS | Tiện ích nghiệp vụ FMS (tính tiền, sinh dữ liệu AUTO_) |
| `utils/date.ts` | `projects/fms/utils/date.ts` | Project FMS | Tiện ích nghiệp vụ FMS (tính tiền, sinh dữ liệu AUTO_) |
| `utils/env.ts` | `core/env.ts` | Lõi | Nạp môi trường và tài khoản theo cấu hình project (S.2 bỏ vai cứng) |
| `workbench/api.ts` | `core/workbench/api.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/health.ts` | `core/workbench/health.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/impact.ts` | `core/workbench/impact.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/mode.ts` | `core/workbench/mode.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/modules.ts` | `core/workbench/modules.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/results.ts` | `core/workbench/results.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/run.ts` | `core/workbench/run.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/sentences.ts` | `core/workbench/sentences.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/store.ts` | `core/workbench/store.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/suite-module.ts` | `core/workbench/suite-module.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/sync.ts` | `core/workbench/sync.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/tc-module.ts` | `core/workbench/tc-module.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/tc-store.ts` | `core/workbench/tc-store.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/ui-run.js` | `core/workbench/ui-run.js` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/ui-tc.js` | `core/workbench/ui-tc.js` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/ui.ts` | `core/workbench/ui.ts` | Lõi | Workbench dùng chung cho mọi project |
| `workbench/workbench.test.ts` | `core/workbench/workbench.test.ts` | Lõi | Workbench dùng chung cho mọi project |


## 8d. S.5 Chọn project trên Workbench (13/12, @qa/core 0.8.0)

**Người dùng thấy gì.** Trang 1.1 Project liệt kê các project trong thư mục `projects/`. Dòng project khác có nút **Mở project này** → hộp xác nhận → trang tải lại ở project mới, góc trên báo "Đã mở project …". Chân menu đổi tên project, chế độ, môi trường theo project mới. Project có cấu hình lỗi hiện lý do, nút Mở bị khóa. Lead QA (Nâng cao) có **+ Tạo project mới**: nhập tên hiển thị, địa chỉ web môi trường test (mã project tự gợi ý), tùy chọn trang đăng nhập; Workbench sinh khung rồi bấm Mở để thiết lập theo 1.2 → 1.7.

**Mỗi project giữ riêng** (nằm trong thư mục project): testcase, kết quả `results/`, khóa chạy, chế độ và PIN, môi trường đang chọn, tài khoản `.env`, phiên đăng nhập `.auth/`, lịch sử thay đổi.

**Cách đổi (không cài lại, không tắt Workbench).** `core/workbench/projects.ts` `switchProject()`: từ chối khi đang chạy test, đăng nhập, thu nhãn hoặc có tiến trình giữ khóa chạy; gỡ biến của file .env project cũ (chỉ biến còn đúng giá trị file cũ); chuyển `QA_PROJECT_DIR` và thư mục làm việc; đặt môi trường đã chọn lần trước của project mới (không có thì test); nạp .env mới; quên kết quả đăng nhập và lượt chạy đã xong; bật web mẫu nếu có `localApp`; ghi nhớ ở `projects/.runner/workbench-project.json`. `server.ts` mở project nhớ được khi không chỉ định project.

**Khung project mới** ở `core/templates/project/` (đi cùng gói lõi): project.json hợp lệ (một vai, biến `<MÃ>_USER/_PASS`), module mẫu, harvest/labels/suites/plans rỗng. Khung qua được lint module.

**Test.** TC-WB-S5-01..05 (`core/workbench/projects.test.ts`) và TC-WB-UI-22 (trình duyệt thật: tạo project trên form, Esc hủy, Mở, lịch sử, khởi động lại máy chủ, quay lại project cũ còn chế độ Nâng cao). TC-WB-UI-15 đổi kỳ vọng: project thiếu vai hiện "Cấu hình lỗi".

**Q-GATE.** Bước hành trình "đổi project" sẽ thêm vào `tests-journey/` sau khi PR 56 vào main (PR này xếp trên PR 57, chưa có thư mục đó).
