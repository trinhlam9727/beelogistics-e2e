# QA Workbench (W.1 Test suite/Test plan, W.2 Test case, W.3 Chạy và kết quả)

Giao diện cho QA tạo và quản lý Test suite, Test plan ngay trong repo. Dữ liệu là file trong git, không cần công cụ ngoài.

> **Từ 12/12/2026 (tách lõi, file 09):** mã Workbench ở `core/workbench/` (các chỗ ghi `workbench/...`, `runner/...`, `tools/...` dưới đây là trong `core/`). Dữ liệu của từng project (`specs/`, `qa/`, `config/`, `results/`, `.runner/`, `.env`) nằm trong `projects/<tên>/`, với FMS là `projects/fms/`. Đường dẫn dữ liệu trong tài liệu này tính từ thư mục project. Máy đang ở bản cũ: xem file 11.

## Mở

```bash
npm run workbench        # chuyển file cũ (có sao lưu) rồi chạy core/server.ts trong projects/fms, mở http://127.0.0.1:3000/workbench
mo-workbench.bat [tên]   # Windows, bấm đúp; mặc định project fms
```

- Mặc định chỉ mở trên máy này (127.0.0.1) vì Workbench ghi file và gọi Playwright. Muốn cho máy khác vào thì đặt `WORKBENCH_HOST=0.0.0.0` (không khuyến nghị).
- Nút "Xem test được chọn" chạy `playwright test --list` nên cần `config/.env.test` như khi chạy thật.

## Dữ liệu

| File | Nội dung |
| --- | --- |
| `qa/suites.json` | Suite: mã, tên, module, ưu tiên, người phụ trách, điều kiện chọn test (`files`, `tags`, `tcIds`, `grep`, `project`). Điều kiện cộng dồn (VÀ); trong một ô là HOẶC |
| `qa/plans.json` | Plan: mã, tên, build, môi trường (test/uat), danh sách suite, ngày bắt đầu/kết thúc, trạng thái (Draft/Ready/Running/Done/Cancelled), lịch chạy, tiêu chí đạt, ghi chú |

Sửa qua giao diện hoặc sửa tay đều được. Sau khi sửa: `npm run lint-qa` (CI cũng chạy), rồi commit.

Mẫu có sẵn: `SUITE-SMOKE-E2E`, `SUITE-SMOKE-MENU`, `SUITE-E2E-DYNAMIC`, `SUITE-STATE-RULES`; plan `PLAN-GD0-REL-0812`, `PLAN-NGHIEMTHU-GD1-GD2`.

## Chạy một suite bằng dòng lệnh

Mở suite, bấm "Xem test được chọn": dòng "Lệnh" là lệnh Playwright tương ứng, chép ra terminal để chạy.

## Test case (W.2)

Tab **Test case** đọc và ghi thẳng file Excel trong `specs/` (bộ 17 cột chuẩn: STT, TestcaseID, Function, …, Note, BugID).

- Chọn file và sheet, bấm một dòng để sửa, hoặc "+ TC mới". "+ File mới" tạo `specs/workbench/TC-<Module>.xlsx`.
- Test Steps nhập theo bảng: Hành động → Component (lọc theo hành động) → Tên (gợi ý từ `config/labels.json`, `config/flows.json`) → Dữ liệu (gợi ý tham số luồng, giá trị dropdown). Có nút "Dán dạng chữ" để dán nhiều dòng `Hành động | Component | Tên | Dữ liệu`.
- "Kiểm tra bước" chạy cùng bộ kiểm tra với runner và hiện runner sẽ làm gì ở từng bước. Lưu bị chặn khi: còn lỗi bước, TC Auto = Yes mà không có bước Kiểm tra, trùng mã TC, thiếu Summary, Priority khác P1–P3, hoặc file đang mở trong Excel (có file `~$`).
- Cột Note được ghi dạng `[Auto: Yes | Bug-known] ghi chú`; bước được đánh số `1. …`.
- Mỗi lần lưu/xóa, bản cũ được sao lưu vào `.runner/backup/` (không commit). Ghi lại file làm mất định dạng màu/ô gộp của Excel: tiêu đề được tô lại, độ rộng cột đặt sẵn.
- Sheet có cột khác bộ chuẩn chỉ xem được, không sửa.
- Sau khi lưu: commit file Excel. Chạy riêng file đó (trong `projects/fms`): `TC_FILE="specs/workbench/TC-<Module>.xlsx" npx playwright test tests/tc.spec.ts`.

## Chạy và xem kết quả (W.3)

- Mở suite hoặc plan, bấm **▶ Chạy suite** / **▶ Chạy plan**, xác nhận. Workbench chạy Playwright ngay trên máy này với `config/.env.<môi trường>` (plan dùng môi trường và build của plan: `TEST_ENV`, `APP_BUILD`).
- Mỗi lần chỉ một lượt chạy. Plan chạy lần lượt từng suite; mỗi suite ghi `results/<runId>/results.json` với runId dạng `wb-<plan>-<giờ>-<suite>`.
- Tab **Chạy & kết quả**: log trực tiếp, nút Dừng (trên Windows dừng cả cây tiến trình), danh sách các lần chạy đọc từ `results/*/results.json`, bấm một dòng để xem từng test (lọc Fail/Flaky/Skip, xem lỗi, BugID). Dashboard tổng vẫn ở `/dashboard`.
- Suite chạy testcase Excel riêng: điền ô "File testcase Excel" (biến `TC_FILE`) và để `tests/tc.spec.ts` trong danh sách spec.
- Workbench không tự bật `ALLOW_IRREVERSIBLE`. Bước không đảo ngược (Issue, Post, Cancel…) chỉ chạy khi máy đã đặt biến này; khi đó log có dòng cảnh báo.
- Khóa chạy (08/12, U.5): mỗi thư mục repo chỉ một lượt Playwright tại một thời điểm, kể cả lượt chạy từ dòng lệnh. Lượt đến sau dừng ngay với lời nhắn ai đang chạy (file `.runner/run.lock`, `runner/run-lock.ts`). Khóa của tiến trình đã tắt tự được lấy lại.
- Bước Issue AR Invoice (`billing.issueArInvoice`) bị bỏ qua khi máy không đặt `ALLOW_IRREVERSIBLE=1`; các bước sau của luồng FCL_BILLING (SOA, Receipt, VAT) cũng không chạy (K12).
- Lịch sử lượt chạy từ Workbench lưu ở `.runner/workbench-runs.json` (không commit).

## Các phần tiếp

- W.2: xong (mục Test case ở trên).
- W.3: xong (mục Chạy và xem kết quả ở trên).

## U.3 Cài đặt một chạm (08/12)

- `cai-dat.bat` (thư mục gốc repo, bấm đúp): kiểm Node.js (thiếu thì cài bằng winget hoặc mở nodejs.org), `npm ci`, cài Chromium cho Playwright, tạo `config/.env.test` từ mẫu nếu chưa có rồi mở Notepad để điền. Không ghi đè file `.env.test` đã có.
- `mo-workbench.bat` (bấm đúp): mở Workbench và tự mở trình duyệt vào tab **Kiểm tra máy**. Đóng cửa sổ đen là tắt Workbench.
- Tab **Kiểm tra máy** (`/api/qa/health`, `workbench/health.ts`): xanh/vàng/đỏ cho Node.js, thư viện, Chromium, file `.env`, tài khoản từng vai và tuổi phiên đăng nhập, vào được môi trường test, nhánh git và số file chưa đồng bộ, lượt chạy đang giữ thư mục. Mỗi dòng có cách sửa bằng lời thường. Không hiện mật khẩu hay tên tài khoản.
- Lưu ý: tắt Workbench trước khi chạy lại `cai-dat.bat` (`npm ci` xóa và cài lại thư viện).

### Bộ cài dùng chung (13/12, PR A tách lõi)

- `cai-dat.bat [tên project]` và `mo-workbench.bat [tên project]`: mặc định `fms`, đọc thêm biến `QA_PROJECT`. Không còn gắn cứng `projects\fms`.
- `cai-dat.bat` (G-30): kiểm máy bận trước khi cài (`scripts/kiem-may-ban.js`: Workbench mở ở cổng 3000, hoặc `.runner/run.lock` của tiến trình còn sống) và chờ đóng; mọi bước `npm ci`, cài Chromium, chuyển file cũ lỗi là dừng hẳn; sau `npm ci` kiểm đủ `@playwright/test`, `playwright.cmd`, `tsx.cmd`, `@qa/core` (npm ci đôi khi báo EPERM mà vẫn trả mã 0); không dùng `npx` để không bao giờ bị hỏi "Need to install ... Ok to proceed?".
- `mo-workbench.bat` (G-29): máy vừa kéo bản mới mà chưa cài lại (thiếu `@qa/core`) thì bảo chạy `cai-dat.bat`; Workbench đang mở thì chỉ mở trình duyệt; trước khi mở chạy `migrate-layout --backup-auto` (chuyển file cũ ở gốc repo vào project, sao lưu bản cũ ra thư mục `-sao-luu-<giờ>` cạnh repo, không ghi đè file đã có ở chỗ mới).
- Kiểm tra máy có dòng **File kiểu cũ ở gốc repo** (còn file cũ, sẽ tự chuyển khi mở lại) và **File kiểu cũ bị trùng** (có ở cả gốc và trong project; Workbench chỉ dùng bản trong project), kèm cách xử lý.
- `scripts/run-nightly.ps1 -Project <tên>` (mặc định `fms`): `npm ci` lỗi hoặc thiếu thư viện thì dừng; lấy `baseUrl` từ `project.json` khi `.env` không có; chỉ chạy các bước đăng nhập/sổ dữ liệu mà project có (bản cũ gọi `setup:auth:test1` không tồn tại).
- Test: `scripts/bo-cai.test.js` (TC-BAT-01..06, kiểm tĩnh các file .bat và kiểm thật bộ phát hiện máy bận), `core/tools/migrate-layout.test.ts` (TC-CORE-S12, S13).

## U.5 Chế độ người mới (08/12)

- Ô **Chế độ** trên đầu trang: Người mới (mặc định) hoặc Nâng cao. Lưu riêng từng máy ở `.runner/workbench-settings.json`, không lên Git. Bật Nâng cao cần mã PIN của Lead QA (từ 12/12, xem G-05 bên dưới).
- Người mới chỉ chạy được suite **Chỉ đọc**. Workbench tự tính từ bộ lọc, không dựa vào khai báo tay: chỉ đọc khi mọi file spec là `tests/tc.spec.ts` hoặc `tests/smoke/menu-all.spec.ts` và project là `chromium`. Suite hoặc plan có suite tạo/đổi dữ liệu bị từ chối kèm lý do. Cột "Dữ liệu trên TEST" trong danh sách suite cho biết từng suite thuộc loại nào.
- Người mới chỉ sửa/xóa testcase trong `specs/modules/` và `specs/workbench/`; bộ testcase gốc trong `specs/` chỉ xem.
- Cùng với khóa chạy và chặn Issue AR Invoice (PR 24), đây là phần U.5 của file 07.

## U.4 Đồng bộ an toàn (08/12)

- Tab **Đồng bộ** (`workbench/sync.ts`, `/api/qa/sync`):
  - Cho biết nhánh đang dùng, máy chậm bao nhiêu thay đổi so với main, file testcase/suite/plan nào chưa đồng bộ, file code/cấu hình nào bị sửa (không được đồng bộ).
  - **Đồng bộ lên**: chỉ lấy file trong `specs/`, `qa/`, `scenarios/`, `rules/`, `flows/`, `config/modules.json`, `config/labels.json`, `config/harvest.json` (G-28: danh sách màn cần thu nhãn; thiếu file này thì màn đã thêm mất khi chuyển máy). Đang ở main thì tạo nhánh `wb/<tên>-<thời điểm>`, commit đúng các file đó, gộp bản mới của main (trùng file thì dừng, không ép), đẩy lên nhánh riêng và đưa link tạo Pull Request. Không bao giờ đẩy main.
  - **Lấy bản mới nhất**: chỉ chạy khi máy không còn thay đổi chưa đồng bộ; về main và `git pull --ff-only`.
- `.githooks/pre-push`: chặn `git push` lên main từ dòng lệnh. `cai-dat.bat` bật hook này (`git config core.hooksPath .githooks`) trên máy mới.

### Bật bảo vệ nhánh main trên GitHub (Trinh làm một lần)

1. Mở https://github.com/trinhlam9727/beelogistics-e2e/settings/branches.
2. Bấm **Add branch ruleset** (hoặc **Add classic branch protection rule**), Branch name pattern: `main`.
3. Bật **Require a pull request before merging**. Số người duyệt có thể để 0 nếu chỉ có một Lead.
4. Bật **Require status checks to pass**, chọn check `typecheck`.
5. Bật **Block force pushes**. Lưu.

Sau bước này, mọi thay đổi vào main phải qua Pull Request, kể cả từ máy đã có bản cũ như sự cố đêm 08/12.

## Đợt 2 – Mô hình Module › Submodule (12/12)

### U.1 Khai báo module

- `config/modules.json`: 12 module, 30 file Excel theo danh sách Trinh chốt 08/12 (file 07 mục 6). Mỗi module có mã (CHỮ HOA), tên, vai đăng nhập mặc định (`ops`, `sales`, `pricing`, `test1`, `manager`). Module có submodule thì khai file ở từng submodule; module không có submodule thì khai file ở module.
- Mỗi submodule có `screens` (tên màn trong catalog `config/labels.json`) và `menu` (tiền tố đường menu, dùng để gợi ý màn còn thiếu).
- Mã testcase tự sinh sẽ dạng `TC-<module>-<submodule>-<số>` (ví dụ `TC-SALES-QUO-014`) hoặc `TC-<module>-<số>`; testcase cũ giữ mã cũ.
- `workbench/modules.ts` kiểm tra:
  - **Lỗi:** mã sai dạng hoặc trùng, thiếu tên, vai không có, module có submodule lại khai file, file không nằm trong `specs/modules/` hoặc hai đơn vị dùng chung một file, màn không có trong catalog, một màn thuộc hai submodule.
  - **Cảnh báo:** màn trong catalog có đường menu khớp `menu` của một submodule nhưng chưa được khai.
- `npm run lint-qa` kiểm cả suite, plan và module.

### U.2 Chuyển dữ liệu

| Trước | Sau |
| --- | --- |
| `specs/TestCase Partner - updated2.xlsx` | `specs/modules/Partner.xlsx` (giữ nguyên mọi sheet và mã TC) |
| `specs/Tariff-P2-Keyword.xlsx` | `specs/modules/Rate-Cost/Tariff.xlsx` |
| `specs/P2-Doc-Rate-Admin-Keyword.xlsx` (4 TC) | Tách theo màn: `Document/Workspace.xlsx` (TC-DOC-P2-01), `Document/Pending-Approval.xlsx` (TC-DOC-P2-02), `Rate-Cost/Rate-Cost.xlsx` (TC-RAT-P2-01), `System-Admin/Sales-Config.xlsx` (TC-ADM-P2-01) |
| `specs/partner-search/TC-Partner-Search-updated*.xlsx` (43 mã trùng) | `specs/_archive/partner-search/` |

- Số testcase tự động trước và sau khi chuyển: **63 = 63** (Partner 53, Tariff 6, P2 4; đếm bằng `playwright --list` trên cả project chromium, state-change, quarantine).
- File Excel mặc định của runner (`TC_FILE`) đổi thành `specs/modules/Partner.xlsx`.
- `tariff:export` và `p2:export` giờ chỉ sinh bản tham khảo vào `.runner/export/`, không ghi đè file module nữa (xử lý điểm lệch K9). File trong `specs/modules/` là nguồn chính.
- Dashboard đọc file mới.

### Suite tự tìm file Excel theo mã TC (Trinh hỏi 12/12, điểm lệch K2)

- Suite chỉ ghi mã TC (`TC-…`, không tag, không grep, không file nào khác ngoài `tests/tc.spec.ts`) không cần chọn "File testcase Excel" nữa.
- Khi chạy, Workbench tìm từng mã trong các file Excel ở `specs/` (ưu tiên `specs/modules/`), rồi tách thành nhiều lượt, mỗi lượt một file, chạy lần lượt dưới cùng một khóa chạy. Log ghi rõ mỗi lượt có bao nhiêu TC và ở file nào. Mã không tìm thấy hoặc có ở nhiều file đều được báo trong log.
- "Xem test được chọn" cũng tìm file như vậy.
- Suite loại này được tính là **Chỉ đọc**: chạy qua project chromium, bỏ qua test `@state-change`.
- Suite trộn mã TC với tag, grep hoặc file khác thì Workbench không tự tìm được file và sẽ cảnh báo.

### U.12 Kiểm tra trên CI

- `npm run lint-modules` (`tools/lint-modules.ts`) chạy trên CI thay cho hai bước export Tariff/P2. Lệnh này:
  - kiểm `config/modules.json`;
  - kiểm từng file trong `specs/modules/` bằng `lint-tc` (cột chuẩn, cú pháp keyword);
  - báo lỗi khi có file nằm trong `specs/modules/` mà chưa khai, hoặc một mã TC xuất hiện ở hai file.

### Kiểm thử Đợt 2

- `workbench/workbench.test.ts` (chạy trong `npm run test:unit`) có 11 test TC-WB-*: modules.json hợp lệ, lint bắt từng loại lỗi, gợi ý màn, tiền tố mã TC, tính chỉ đọc, cảnh báo suite trộn, tìm file theo mã TC, quyền ghi của người mới, khóa chạy.
- Chạy thật qua API: tạo suite chỉ có TC-DOC-P2-01 và TC-TRF-001 thì Workbench tách thành 2 lượt, đúng `TC_FILE` cho từng lượt. Trên cloud, setup đăng nhập fail vì không vào được TEST, còn phần chọn file và tách lượt chạy đúng.

### Sửa các điểm giám sát nêu sau Đợt 2 (12/12)

Thread giám sát đối chiếu PR 35 với tiêu chí §9 file 07 và nêu các điểm G-01…G-08 (sổ giám sát `docs/automation-plan/giam-sat.md`). Đã sửa:

| Mã | Vấn đề | Cách sửa |
|---|---|---|
| G-01 (Cao) | Người mới "chỉ đọc" chỉ tính theo tên file spec, trong khi testcase Excel có thể bấm Save, Change Status, Submit… | `runner/core/impact.ts` đọc từng bước (sau khi mở rộng luồng): tab, tab con, liên kết, nút Search/View/Edit/Create/Show-Hide column/phân trang là chỉ đọc; mục menu và mọi nút khác là có ghi (nút chưa phân loại cũng coi là có ghi). `tests/tc.spec.ts` gắn tag `@ghi-du-lieu` cho testcase có ghi. `workbench/impact.ts` tính chỉ đọc theo đúng testcase suite chọn (mã `-CS-` cũng là có ghi). Ở chế độ Người mới: không tạo/sửa được suite có testcase ghi dữ liệu, lượt chạy luôn thêm `--grep-invert @ghi-du-lieu`, và xem trước liệt kê testcase bị loại kèm lý do. Hiện Partner có 14/53 testcase có ghi (7 Change Status, 6 Save, 1 Cancel), Tariff 3/6 (Submit, Activate/Deactivate, Clone). |
| G-03 | Kiểm tra máy chưa báo hook chặn push main | Thêm dòng "Chặn đẩy thẳng main" (xem `core.hooksPath`); vàng thì có nút **Bật chặn** chạy `git config core.hooksPath .githooks`. |
| G-04 | Người mới phải mở Notepad sửa `.env` | Khung **Tài khoản đăng nhập** ở tab Kiểm tra máy: điền địa chỉ môi trường, tên đăng nhập, mật khẩu từng vai rồi bấm Lưu. Ô để trống giữ giá trị cũ, dòng khác trong file giữ nguyên, file chưa có thì tạo từ `.env.example`. Trang không bao giờ hiện lại mật khẩu hay tên đăng nhập, chỉ báo "đã có/chưa có". |
| G-05 | Ai cũng bật được Nâng cao | Bật Nâng cao cần **mã PIN của Lead QA** (lần đầu nhập thì thành PIN; lưu dạng băm scrypt trong `.runner/workbench-settings.json`). Về Người mới không cần PIN. Mỗi lần đổi, kể cả nhập sai PIN, ghi vào `.runner/mode-log.jsonl`; xem ở mục "Lịch sử đổi chế độ". Người mới không sửa/xóa được suite kỹ thuật và không chạy plan có suite kỹ thuật. |
| G-06 | Thiếu test tự động cho chế độ, đồng bộ, kiểm tra máy | Thêm test (xem dưới). |
| G-07 | Xem trước không giải thích testcase bị loại, hiện test setup, lỗi tiếng Anh | Xem trước ghi "N testcase sẽ chạy" và bảng testcase bị loại (không tự động / cần project đổi trạng thái / có ghi dữ liệu ở chế độ Người mới); ẩn test đăng nhập; không còn "No tests found". |
| G-08 | Kết quả chưa mang module theo modules.json | `tc.spec.ts` lấy module từ `config/modules.json` theo `TC_FILE` (tag `@partner`, `@rate`…, chú thích "Rate & Cost › Tariff"); `results.json` có thêm `tcFile`. |

Kiểm thử thêm (tổng 27 test trong `npm run test:unit`, đều đạt):

- TC-WB-I01, I02: phân loại bước; suite có TC-PRS-CS-001 hoặc TC-TRF-003 không còn là chỉ đọc; suite cả file Partner cũng không.
- TC-WB-P01: PIN dưới 4 ký tự bị từ chối; lần đầu đặt PIN; sai PIN bị chặn và ghi log; file cấu hình và log không chứa PIN.
- TC-WB-E01: form tài khoản ghi đúng ô, giữ dòng khác, giá trị có dấu cách/nháy/# đọc lại đúng, chặn xuống dòng và địa chỉ không phải http(s), không trả lại mật khẩu.
- TC-WB-H01: repo git tạm: dòng hook vàng có nút, bấm thì xanh, `git push origin main` bị chặn, nhánh riêng vẫn đẩy được.
- TC-WB-Y01: repo git tạm với remote: Đồng bộ lên chỉ đưa file testcase/suite (kể cả tên file có dấu) lên nhánh `wb/<tên>-<ngày>`, main trên remote không đổi, file code ở lại máy; Lấy bản mới bị chặn khi còn thay đổi.
- Chạy server và trình duyệt Chromium: chế độ Người mới từ chối tạo suite có TC-PRS-CS-001 kèm lý do; đổi chế độ qua khung PIN (ngắn, đúng, sai) và lịch sử hiển thị đúng; tab Kiểm tra máy hiện nút Bật chặn và 11 ô tài khoản (mật khẩu là ô ẩn). Không có lỗi JavaScript (hai lỗi 403 trên console là hai lần nhập sai PIN có chủ đích).

## Đợt 3 – Viết testcase theo module bằng câu tiếng Việt (12/12)

Tab **Test case** viết lại cho người nghiệp vụ. Code: `workbench/tc-module.ts` (module, mẫu, kiểm tra, nhãn), `workbench/sentences.ts` (câu ↔ cú pháp keyword), `workbench/ui-tc.js` (giao diện, phục vụ ở `/workbench/tc.js`). Runner, catalog, file Excel giữ nguyên (nguyên tắc 3 của file 07).

### U.6 Form testcase theo Module › Submodule

- Chọn **Module**, **Submodule** (ẩn khi module không có submodule), **Chức năng** (= một sheet `TC-<tên>` trong file của submodule). Nút **+ Chức năng** tạo sheet mới; file Excel chưa có thì tạo luôn với đúng 17 cột chuẩn.
- Form đúng 16 cột chuẩn (STT do hệ thống đánh). Case, Role, Severity, Priority, Status là danh sách chọn; giá trị cũ ngoài danh sách vẫn hiện "(giá trị cũ)" để không mất.
- **Mã tự sinh** `TC-<MODULE>-<SUB>-NNN` (vd `TC-SALES-QUO-001`, Partner là `TC-PARTNER-001`), tính trên mọi sheet của file, không dùng lại số đã xóa. Sửa testcase thì mã giữ nguyên; người dùng không gõ, không đổi được mã. Testcase cũ giữ mã cũ (`TC-PRS-…`).
- **STT tự đánh lại** 1..n sau mỗi lần lưu hoặc xóa.
- Công tắc **Chạy tự động** và ô **Lỗi đã biết** (bắt buộc kèm BugID); hệ thống tự ghi thẻ `[Auto: Yes | Bug-known]` vào cột Note.
- Sheet không đúng bộ 17 cột chỉ xem. Trình sửa theo cú pháp cũ (W.2) vẫn còn, gom vào mục **Nâng cao** cuối tab, chỉ hiện ở chế độ Nâng cao.

### U.7 Bước bằng câu tiếng Việt

- Mỗi bước: chọn **loại câu** rồi chọn/điền chỗ trống. 24 loại câu phủ đủ 9 hành động của runner (bảng mục 7.2 file 07 và các dạng đang dùng trong bộ Partner/Tariff): Mở màn hình, Mở đường dẫn, Nhập, Xóa trống ô, Chọn, Tick/Bỏ tick (trong vùng / ở dòng có cột = giá trị), Bấm nút/tab/tab con/liên kết/mục menu, Kiểm tra thấy chữ, đang ở trang, ô báo lỗi bắt buộc/bị khóa/thứ tự tab, có các cột/nút/bộ lọc/tab/tab con/trường, nút bấm được, trường có giá trị, danh sách có các lựa chọn, điều kiện bảng (7 dạng), Đóng menu/hộp thoại, Làm sẵn việc (luồng con, từng tham số một ô), Bước làm tay.
- **Ô tên chỉ cho chọn** từ nhãn của màn đang đứng (màn mở gần nhất, hoặc màn cuối mà luồng con mở), nhóm "Màn khác của module" để dưới; danh sách chọn nhiều có nút "Chọn hết trên màn này". Không gõ ký tự `|`: ô nhập tự bỏ ký tự này và máy chủ từ chối nếu còn.
- **Mở lại testcase cũ hiện đúng thành câu**: dòng không theo cú pháp keyword (testcase chạy tay viết tự do) thành "Bước làm tay", giữ nguyên chữ. Test TC-WB-U01 đổi toàn bộ 756 dòng của `specs/modules` sang câu rồi ghi lại: mọi testcase tự động cho ra đúng các bước runner hiểu như cũ, ghi lần hai không đổi gì thêm.
- **5 mẫu dựng sẵn** (chọn mẫu + màn): mở màn và kiểm tra cột, bộ lọc, nút; tìm kiếm theo một điều kiện; mở chi tiết và kiểm tra trường; bỏ trống ô bắt buộc; kiểm tra nút theo trạng thái bản ghi. Mẫu điền sẵn những gì lấy được từ catalog, chỗ còn trống viền đỏ.
- Nút **Nhân bản testcase** mở bản sao chưa lưu (mã mới khi lưu, Summary thêm "(bản sao)"); nút ⧉ nhân đôi một bước.
- **Lỗi báo tại bước bằng câu thường**, ví dụ "Bước 2: màn Partner Search không có nút "Export"", "Chưa điền "giá trị"", "Còn 1 bước làm tay: máy không chạy được…"; nhãn có ở màn khác thì nhắc kiểm tra đã mở đúng màn; màn ngoài module thì cảnh báo. Testcase có bước lưu/đổi dữ liệu được báo trước là chế độ Người mới sẽ không chạy. Phần "Máy sẽ làm lần lượt" diễn giải từng bước đã mở rộng luồng.

### U.8 Nhãn màn hình theo module

- `config/modules.json` có thêm `planned`: màn cần cho submodule nhưng catalog chưa có (đề xuất theo menu, Lead sửa). Lint báo màn planned đã vào catalog mà chưa chuyển, hoặc trùng giữa hai submodule.
- Đầu tab hiện trạng thái từng submodule: 🟢 **Sẵn sàng** (đủ nhãn), 🟡 **Thiếu nhãn** kèm tên màn thiếu, ⚪ **Chưa thu thập**, và từng màn có bao nhiêu nhãn, đã có đường dẫn để thu thập chưa. Hiện tại (12/12): 5/30 Sẵn sàng (Partner, Tariff, Document › Workspace, Document › Pending Approval, Sales Config), 5 Thiếu nhãn (Rate & Cost, SOA, Invoice, Receipt, Dashboard), 20 Chưa thu thập.
- Khung **Nhãn màn hình của module** (chỉ chế độ Nâng cao): thêm màn cần thu thập (tên, đường dẫn, loại màn bằng lời thường) ghi vào `config/harvest.json` và `planned`; nút **Cập nhật nhãn màn hình** chạy `tools/harvest-labels.ts --merge` cho các màn của submodule (chỉ đọc giao diện, giữ khóa chạy, vai của module chưa có phiên thì dùng phiên ops); xong thì màn dự kiến đã có nhãn tự chuyển sang `screens`. `harvest-labels` nhận nhiều `--screen`, `--role` và ghi thêm `results/labels-diff.json`.
- Nút **Xem testcase bị ảnh hưởng**: kiểm mọi testcase tự động của submodule, liệt kê testcase có bước dùng nhãn không còn trong danh mục hoặc nhãn mà lần thu thập gần nhất không thấy trên giao diện.

### Điểm giám sát sửa kèm (sổ giám sát 12/12)

- **G-07** (phần còn lại): xem trước và lượt chạy tính trước mã nào chạy (`selectTcIds`); file không còn mã nào thì bỏ hẳn lượt đó, không gọi Playwright, không còn "No tests found". Thiếu biến môi trường thì báo "Máy chưa có địa chỉ môi trường test…: điền ở tab Kiểm tra máy", bỏ dòng ngăn xếp.
- **G-09**: nút chuyển chế độ không tạo PIN. Máy chưa có PIN thì Kiểm tra máy báo vàng "Mã PIN Lead QA: chưa đặt" kèm nút **Đặt PIN**; khung "Mã PIN Lead QA" đặt PIN lần đầu, đổi PIN phải nhập PIN cũ. Lịch sử ghi giờ, người, **tên máy**, cả lần đặt/đổi PIN và lần nhập sai.
- **G-10**: bấm liên kết mang tên hành động ghi (Delete, Approve…) tính là có ghi; liên kết mã bản ghi, View vẫn chỉ đọc.
- Sửa thêm: id `p-msg`, `p-save`, `p-new` của khung PIN trùng với form Test plan, đã đổi sang `pin-*`; test TC-WB-UI01 chặn trùng id về sau.

### Kiểm thử Đợt 3

- `npm run test:unit`: 35 test đạt (10 oracle + 25 Workbench). Mới: U01 (756 dòng cũ đổi sang câu và ghi lại giữ nghĩa), U02 (lỗi câu thiếu/sai bằng câu thường, ghép điều kiện bảng, tick dòng, luồng), U03 (lỗi tại bước có tên màn, nhãn ở màn khác, bước làm tay), U04 (5 mẫu dựng và điền bằng chọn là hợp lệ, không có `|` thừa), U05 (thư mục tạm: tạo file/chức năng, mã tự sinh, mã gõ tay bị bỏ qua, STT đánh lại sau xóa, sửa giữ mã, Lỗi đã biết cần BugID, runner đọc được, mở lại đúng câu), U06 (ba trạng thái nhãn), U07 (thêm màn, thu thập giả lập, màn dự kiến vào module, testcase bị ảnh hưởng), UI01 (không trùng id); P01 viết lại cho G-09.
- Chạy server trên bản sao repo và Chromium: chọn Partner › thêm chức năng "Thử mẫu" › dùng lần lượt 5 mẫu, chỉ chọn trong danh sách (không gõ `|`), lưu được TC-PARTNER-001…005; `lint-tc` file đó 0 lỗi; mở lại hiện đúng câu; nhân bản ra mã 006; mở TC-PRS-UI-001 cũ hiện 3 câu, kiểm tra hợp lệ; Sales › Quotation hiện "Chưa thu thập"; thêm màn Quotation Search và bấm cập nhật nhãn thì báo đúng lỗi thiếu phiên đăng nhập; chế độ Người mới ẩn khung nhãn và trình sửa cú pháp. Không lỗi JavaScript.
- Chưa làm được trên cloud: thu thập nhãn thật (cần TEST và phiên đăng nhập trên máy Trinh).

### Sửa điểm giám sát sau Đợt 3 (12/12)

- **G-11, G-15**: mẫu "Bỏ trống ô bắt buộc" chạy được ở chế độ Người mới. Chỉ miễn khi bấm Save trên form TẠO MỚI còn trống (màn tên có Create/Tạo, hoặc bước Bấm duy nhất trước đó là nút Create/Tạo mới/New; Add/Thêm dòng không tính, G-16), không có Nhập/Chọn/Tick hay Bấm nào khác ở giữa, và sau đó kiểm ô báo lỗi bắt buộc (`runner/core/impact.ts`). Form sửa (Edit) có dữ liệu thật nên Save vẫn là ghi. Test TC-WB-I03 có cả các ca Partner Edit → Save và Search → Edit Partner → Save.
- **G-12**: chọn mẫu trên một màn thì Workbench chuyển sang chức năng (sheet) khớp màn (vd Partner Create → CreateUpdate) và điền Function là tên màn; không có sheet khớp thì nhắc kiểm tra ô Chức năng.
- **G-13**: Role của testcase mới điền sẵn vai mặc định của module (ops → Operation, sales → Sales, pricing → Pricing, test1 → Finance/Billing, manager → Manager).
- **G-14**: lưu vào sheet có cột trống thừa sau 17 cột (vd "Cột 1" do Excel thêm) thì bỏ cột thừa; chân trang tab đổi thành câu nghiệp vụ (lưu trên máy, bấm Đồng bộ để Lead duyệt); lưu lỗi chỉ báo "Chưa lưu được. Xem các lỗi bên dưới", lỗi từng bước chỉ hiện một lần. Test TC-WB-U08.

## Đợt 4 – Suite, plan và kết quả theo module (12/12)

Làm theo file 07, mục 7.4–7.6 và các việc U.9–U.11.

### U.9 Suite theo module

- Form suite mới: chọn **Module › Submodule** (hoặc cả module), lọc theo **Priority / Case / Role** bằng ô tick lấy từ giá trị có trong file Excel, rồi chọn một trong hai cách:
  - **Mọi testcase khớp bộ lọc**: testcase thêm sau cũng tự vào suite.
  - **Chỉ những testcase tôi tick**: danh sách có ô tìm, nút "Tick hết đang hiện" và "Bỏ tick hết".
- Ô Role ghi nhiều vai ("Operation, Manager") được tách ra; testcase khớp khi có một vai được chọn.
- Không phải nhập ô kỹ thuật nào. Mã suite tự sinh dạng `SUITE-<MODULE>[-<SUB>]-NN`. Suite lưu trong `qa/suites.json` với trường `scope` (`workbench/store.ts`).
- Số testcase sẽ chạy hiện ngay trên form, chia theo submodule. Testcase không chạy được gom theo lý do: chưa bật chạy tự động, đổi trạng thái (chỉ chạy ở Nâng cao), có bước lưu/đổi dữ liệu (Người mới không chạy), đang cách ly.
- Con số được tính bằng chính hàm chọn mã mà lượt chạy dùng (`selectScope` → `selectTcIds`). Hàm này nay loại thêm mã đang cách ly trong `config/quarantine.json`, giống `playwright.config.ts`. Nút "Hỏi bộ chạy" gọi `playwright --list` cho từng file và báo khớp hoặc khác số trên form.
- **Suite mặc định**: mỗi module và mỗi submodule có sẵn suite "Tất cả testcase tự động", tổng cộng 37 suite, mã `ALL-<MODULE>[-<SUB>]`. Các suite này sinh từ `config/modules.json`, không lưu file. Chỉ xem và chạy được; nút "Tạo suite riêng từ đây" chép phạm vi sang suite mới. Module chưa có testcase tự động được ẩn, tick "Hiện cả module chưa có testcase tự động" để xem.
- **Bộ kỹ thuật** (E2E, smoke, ma trận trạng thái) nằm trong mục gập riêng. Các ô kỹ thuật cũ nằm ở mục "Nâng cao" đóng sẵn của form, dùng khi chọn "Không theo module".
- **Suite nhiều file**: runner đọc một file Excel mỗi lượt, nên Workbench tách thành từng lượt (`results/<id>/pN/`) rồi gộp lại thành một kết quả `results/<id>/results.json` (`workbench/results.ts`, `mergeRun`). Người dùng chỉ thấy một lần chạy.
- Ở chế độ Người mới, suite theo module hiện là "Chỉ đọc": lượt chạy tự bỏ testcase có bước lưu/đổi dữ liệu và ghi rõ đã bỏ bao nhiêu testcase.

### U.10 Plan theo module

- Form plan chia suite thành hai nhóm: **theo module** (kèm số testcase) và **Bộ kỹ thuật** (gập). Bên cạnh là bảng **Tổng testcase theo module** cập nhật khi tick. Nếu cùng một testcase có ở hai suite thì báo trước là sẽ chạy hai lần.
- Trạng thái tự chuyển: **Running** khi bắt đầu chạy, **Done** khi chạy xong.
  - Lượt bị dừng, lỗi, hoặc môi trường lỗi thì giữ trạng thái Lead đặt.
  - Lead chọn tay sau lần chạy thì giá trị Lead chọn thắng.
  - Trạng thái ghi ở `.runner/plan-runs.json` trên máy chạy, không ghi vào `qa/plans.json`, để mỗi lần chạy không sinh thay đổi phải đồng bộ.
  - Danh sách plan có cột "Lần chạy gần nhất" và nhãn "tự động".
- Mở một plan sẽ thấy **Bảng tổng lần chạy gần nhất**: mỗi module › submodule có bao nhiêu đạt, fail, bỏ qua, chập chờn; kèm bảng theo suite và liên kết xem chi tiết.

### U.11 Kết quả dễ đọc

- **Tiến độ**: thanh tiến độ và câu "Đang chạy testcase 5/23 (TC-…)", số đạt/fail/bỏ qua, danh sách testcase vừa xong.
  - Số liệu lấy từ `runner/report/progress-reporter.ts`, chỉ bật khi Workbench đặt `WB_PROGRESS=1`.
  - Lượt chưa chạy dùng số dự kiến. Khi đăng nhập hỏng, màn báo "Không chạy được N".
  - Log Playwright thô nằm trong mục gập "Log chi tiết".
- **Lỗi bằng câu thường** (`runner/report/explain.ts`): mỗi testcase fail có bước lỗi (số bước và câu tiếng Việt của bước), màn đang mở, mong đợi, thực tế và việc nên làm.
- **Gợi ý nguyên nhân** gồm:
  - Nghi lỗi ứng dụng.
  - Lỗi kịch bản: nhãn đã đổi (có gợi ý tên gần giống), bước viết sai, trùng tên phần tử.
  - Lỗi môi trường: không kết nối, 5xx, tài khoản chưa cấu hình, không đăng nhập được, quá giờ ở bước Mở, máy chưa cài trình duyệt.
  - Thiếu dữ liệu test.
  - Lỗi đã biết.
  - Lỗi đã biết nay đạt.
- **Ảnh** chụp lúc fail được chép vào `results/<runId>/shots/` (Playwright xóa `test-results/` ở lượt sau) và hiện ngay dưới testcase. Bấm vào ảnh để xem cỡ thật. Route `/api/qa/file` chỉ phục vụ ảnh trong `results/`.
- **Tạo bug nháp**: điền sẵn tiêu đề, mã testcase, module, mức độ gợi ý theo ưu tiên, môi trường/build/thời điểm, tiền điều kiện, các bước tái hiện, mong đợi, thực tế, đường dẫn ảnh. Có nút "Chép bug nháp". Workbench không tự gửi bug.
- **Kết quả theo module trước**: bảng module › submodule (bấm để lọc), rồi tới danh sách testcase kèm cột "Nguyên nhân gợi ý" và bộ lọc theo nguyên nhân. Lỗi môi trường hiện thành dải đỏ phía trên kèm cách xử lý.
- `results.json` ghi thêm `submodule`, `suite`, `plan`, `failure`, `tc` cho từng testcase, cùng `kind`, `target`, `suite`, `plan`, `parts`, `groups`, `notRun` cho cả lần chạy. Bước đăng nhập ghi là `ĐĂNG-NHẬP` / module "Đăng nhập" và không tính vào tổng testcase.

### Kiểm thử Đợt 4

- `npm run test:unit`: 46/46 (36 Workbench + 10 oracle).
- Test mới:
  - TC-WB-U09: suite mặc định.
  - TC-WB-U10: suite theo module không cần ô kỹ thuật, mã tự sinh, kiểm lỗi, lọc Role nhiều vai.
  - TC-WB-U11: số trên form bằng số `playwright --list` cho ALL-PARTNER và ALL-RATE (2 file); tick tay; mã không còn.
  - TC-WB-P02: tổng theo module, bộ kỹ thuật tách riêng.
  - TC-WB-P03: plan 3 module, bảng tổng khớp 3 file kết quả, trạng thái tự chuyển, Lead sửa tay thắng, lượt dừng không đổi trạng thái.
  - TC-WB-R01: 7 nhóm kiểu fail, câu lỗi đúng bước, màn, nguyên nhân.
  - TC-WB-R02: chạy thật 7 testcase mẫu qua json-reporter trong `workbench/fixtures/report/`; kiểm câu lỗi, ảnh trong `results/`, sự kiện tiến độ; tự bỏ qua khi máy không có Chromium.
  - TC-WB-R03: tiến độ.
  - TC-WB-UI02: mọi id script dùng đều có trên trang.
- Chạy thử trên Chromium (bản sao repo, không vào TEST):
  - Tạo suite Partner P1 bằng tick, 9 testcase; bộ chạy xác nhận 9.
  - Suite mặc định Rate & Cost: 4 testcase ở 2 file; bộ chạy xác nhận 4.
  - Plan 3 module: bảng tổng 47 testcase, chạy được và gộp 5 lượt thành một kết quả; đăng nhập hỏng hiện "Lỗi môi trường … Không kết nối được tới môi trường test" và "41 testcase không chạy vì không đăng nhập được".
  - Trang kết quả hiện ảnh, câu lỗi, bug nháp; không có lỗi JavaScript.

## Đợt 5 – Tài liệu nhập môn (U.13, 12/12)

- `docs/automation-plan/08-huong-dan-nhap-mon.md`: một trang gồm 4 bước có hình (Kiểm tra máy, viết testcase, tạo suite và chạy, đọc kết quả), bảng nguyên nhân gợi ý, bảng thuật ngữ, bài tập 3 testcase trên Partner Search kèm đáp án, bảng lỗi hay gặp. Hình chụp từ Workbench thật, lưu ở `docs/automation-plan/hinh-nhap-mon/`.
- Trợ giúp ngay trên form: mỗi loại trong 24 loại bước có một ví dụ (trường `example` trong `workbench/sentences.ts`), hiện dưới bước đang soạn.
- TC-WB-D01 kiểm tra:
  - Loại bước nào cũng có ví dụ.
  - 3 đáp án (`workbench/fixtures/onboarding/dap-an-bai-tap.json`) qua bộ kiểm bước không lỗi và đều chỉ đọc.
  - Tài liệu có đủ 4 hình và ghi đúng đáp án.
- Còn lại: nghiệm thu "người chưa dùng đọc xong làm được bài tập trong 60 phút" phải do người thật làm, ở U.14 (pilot từ 21/12, cần tên người tham gia).

## Sửa lỗ hổng giám sát G-17, G-18, G-19, G-21 (12/12)

- **G-21**: khi một suite trong plan không đăng nhập được (lỗi môi trường), các suite sau không chạy nữa. Lý do: đăng nhập sai liên tiếp có thể khóa tài khoản TEST. Log ghi một dòng "Dừng các suite còn lại…", và trang kết quả ghi rõ lý do ở từng suite bị bỏ. Test: TC-WB-P04. Đã thử thật bằng plan 3 module với môi trường không vào được: lượt 1 lỗi, 4 lượt sau đều "stopped" và không đăng nhập lại.
- **G-17**: plan chạy xong thật thì trạng thái tự chuyển Running → Done (TC-WB-P03). Nếu lần chạy bị dừng hoặc lỗi môi trường, plan giữ trạng thái Lead đặt, và danh sách plan ghi thêm một dòng nói rõ lý do ("Lần chạy gần nhất chưa xong (lỗi môi trường), trạng thái giữ nguyên"). Vì vậy không còn trường hợp trạng thái đứng yên mà không có lời giải thích.
- **G-18**: mục "Nên làm" khớp với từng nguyên nhân:

  | Nguyên nhân | Nên làm |
  |---|---|
  | Thiếu trình duyệt | Bấm đúp `cai-dat.bat` |
  | Sai mật khẩu | Vào tab Kiểm tra máy, và đừng chạy lại khi chưa sửa |
  | Tài khoản chưa cấu hình | Đăng nhập tay thử, rồi báo dev |
  | TEST trả 5xx | Báo dev |
  | Không kết nối được | Kiểm tra mạng hoặc VPN |

  Người mới không còn phải gõ lệnh.
- **G-19**:
  - Câu "chưa có keyword cho X | Y" đổi thành "Bộ chạy chưa hỗ trợ loại bước "X Y"".
  - Chân trang tab Chạy chỉ hiện `config/.env.<môi trường>` và `ALLOW_IRREVERSIBLE` ở chế độ Nâng cao. Người mới thấy câu thường.
  - Dòng đăng nhập hiện là "(bước chuẩn bị)" và giữ nguyên tiêu đề "Đăng nhập …". Trước đây tiêu đề bị cắt mất chữ đầu, vì chỉ được bỏ mã khi tiêu đề bắt đầu đúng bằng mã đó.
