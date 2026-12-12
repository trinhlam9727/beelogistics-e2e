# Giám sát hoàn thành bộ automation (U.1–U.14)

Người giám sát: Claude, thread "Giám sát hoàn thành bộ automation" (độc lập với thread dựng "Lên plan dựng automation test FMS").
Lập 12/12/2026 theo yêu cầu của Trinh (12/12 21:26 giờ VN): "cho tôi thêm 1 agent có đủ khả năng để giám sát task này hoàn thành".

Chuẩn đối chiếu: `07-dieu-chinh-workbench-nguoi-dung-nghiep-vu.md` (mục 9: tiêu chí xong từng việc; mục 7: mô tả chi tiết), `05-qa-workbench.md`, `PROGRESS.md`.
Yêu cầu của Trinh 12/12: làm đủ từng việc, không bản rút gọn; mỗi việc có test tự động, tự đóng vai người mới bấm thử, tài liệu đầy đủ.

## Cách giám sát

Mỗi PR/đợt builder giao:
1. Checkout nhánh, `npm ci`, chạy `typecheck`, `test:unit`, mọi lint trong CI.
2. Mở Workbench (`PORT=… npx tsx server.ts`), đóng vai QA mới gọi đúng các thao tác trên giao diện/API.
3. Đối chiếu từng U.x với **tiêu chí xong** và **mô tả mục 7** của file 07, ghi bằng chứng (lệnh, kết quả).
4. Gửi lỗ hổng cụ thể cho thread dựng. Chỉ báo Trinh verdict theo đợt và việc cần Trinh quyết.
5. Không merge PR, không đẩy main.

Mức đánh giá: **Đạt** (đủ tiêu chí, có bằng chứng) · **Đạt một phần** (code có, thiếu tiêu chí/bằng chứng) · **Chưa đạt** · **Chưa giao**.

## Trạng thái từng việc

| Mã | Việc | Đánh giá | Bằng chứng | Lỗ hổng còn mở |
| --- | --- | --- | --- | --- |
| U.1 | Khai báo module (`config/modules.json`) | Đạt (PR 35, chưa merge) | 12 module/30 file; unit TC-WB-M01/M02 kiểm màn không có trong catalog, màn thuộc hai submodule, file dùng chung; `lint-qa` 0 cảnh báo | |
| U.2 | Chuyển dữ liệu vào `specs/modules/` | Đạt (PR 35, chưa merge) | Giám sát đếm độc lập bằng `playwright --list` trên chromium + state-change: file gốc main 46+7 / 6 / 4 = 63; file module 46+7 / 6 / 1+1+1+1 = 63. Suite SUITE-DOC-01 không chọn file vẫn tìm đúng `Document/Workspace.xlsx` | G-07, G-08. Rà catalog Partner trên TEST còn chờ máy Trinh |
| U.3 | Cài đặt một chạm + trang Kiểm tra máy | Đạt một phần (G-03, G-04 đã sửa ở PR 35; còn thiếu nghiệm thu trên máy Windows sạch) | PR 26; Trinh chạy trang Kiểm tra máy trên Windows 12/12 xanh | G-03, G-04, G-06 |
| U.4 | Đồng bộ an toàn | Đạt một phần | `workbench/sync.ts:98–104` không đẩy main; `.githooks/pre-push` chặn main | G-02, G-03 |
| U.5 | Chế độ người mới | Đạt (PR 35), còn G-09 | Gọi `POST /api/qa/run` SUITE-E2E-DYNAMIC ở chế độ người mới → bị từ chối kèm lý do (12/12) | G-01, G-05 |
| U.6 | Form testcase theo module | Đạt (PR 36, chưa merge) | Giám sát bấm thử trên Chromium ở chế độ người mới: Partner › mẫu "Mở màn và kiểm tra" → lưu TC-PARTNER-001 vào sheet TC-Search, STT tự đánh lại, `[Auto: Yes]` ghi vào Note, `playwright --list` thấy test trong project chromium | G-12, G-13, G-14 |
| U.7 | Bước bằng câu tiếng Việt | Đạt (PR 36 `01c3dbf`), còn G-15 | 5 mẫu có trên giao diện; lưu mẫu 1 không gõ `|`; unit U01 756/756 dòng giữ nghĩa; lỗi báo tại bước ("Bước 3: Chưa điền các mục") | G-11 |
| U.8 | Catalog theo module | Đạt về code (PR 36) | Giao diện hiện "Partner: Sẵn sàng" kèm số nhãn từng màn; module chưa có catalog hiện không có số TC; unit U07 giả lập harvest + danh sách TC bị ảnh hưởng. Thu thập nhãn thật cần máy Trinh | |
| U.9 | Suite theo module | Đạt (PR 39 `73c64de`, chưa merge) | Giám sát bấm thử: suite mặc định 9 module/submodule có TC; form tick chọn, lọc Priority/Case/Role; số hiện 41 Partner = 46 chromium − 5 TC ghi (đối chiếu số --list); bảng TC không chạy kèm lý do | |
| U.10 | Plan theo module | Đạt (PR 40) | Plan 3 module chạy thành 5 lượt, results.json có parts theo module | G-17, G-21 |
| U.11 | Kết quả dễ đọc | Đạt (PR 40) | Chạy 7 fail mẫu: ảnh hiện, phân loại lỗi kịch bản/ứng dụng/môi trường, bước + màn + mong đợi + thực tế, nút Tạo bug nháp; lỗi môi trường hiện thành câu thường | G-18, G-19 |
| U.12 | Kiểm tra trên CI | Đạt (PR 35, chưa merge) | Giám sát cố ý làm sai 2 kiểu trong `Rate-Cost/Tariff.xlsx` (màn không có, component sai) → `lint-modules` exit 1, báo đúng file; CI có bước `npm run lint-modules` | |
| U.13 | Tài liệu nhập môn | Đạt về tài liệu (PR 39 `2c5ab4a`); chưa nghiệm thu với người thật | 08-huong-dan-nhap-mon.md: 4 bước có 4 hình thật, thuật ngữ, 3 bài tập có đáp án, lỗi hay gặp; không có lệnh terminal; unit D01 | Tiêu chí "người chưa dùng làm được" chờ U.14 |
| U.14 | Thí điểm (cần người thật, Q8 chưa có tên) | Chưa giao | | Chờ Trinh chọn người |

## Kiểm tra nền (main `d10173f`, 12/12)

| Lệnh | Kết quả |
| --- | --- |
| `npm run typecheck` | Sạch |
| `npm run test:unit` | 10/10 pass (chỉ có test của `oracle/`) |
| `lint-scenarios`, `lint-rules`, `lint-qa`, `lint-permissions` | 0 lỗi |
| Workbench `GET /api/qa/suites` | 5 suite; chỉ SUITE-SMOKE-MENU là chỉ đọc |

## Lỗ hổng (gap)

| Mã | Mức | Việc | Mô tả | Bằng chứng | Đề xuất | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- |
| G-01 | Cao | U.5, U.6, U.7 | Suite dùng `tests/tc.spec.ts` luôn được tính là chỉ đọc, nhưng testcase keyword có thể bấm Save/Submit/Approve. Chỉ mã `-CS-\d+` được gắn `@state-change`. Khi người mới viết TC mã mới `TC-SALES-QUO-014` có bước "Bấm nút Save" trên màn Create, chế độ người mới vẫn cho chạy và tạo dữ liệu trên TEST | `workbench/mode.ts` READ_ONLY_SPECS; `tests/tc.spec.ts:23`; Partner TC-CU-FV-001..006 đã bấm Save (hiện là validate ô trống nên vô hại) | Phân loại theo nội dung bước, không theo mã: TC có bước Bấm vào nút ghi (Save, Submit, Approve, Confirm, Delete, Issue…) hoặc Gọi luồng → `@state-change`; `suiteImpact` tính theo danh sách TC thực chọn. Có unit test | Đóng 12/12 (PR 35 `9dbc46b`): phân loại theo từng bước, nút chưa biết coi là ghi; giám sát thử suite {CS-001, CU-FV-001, TRF-001} ở chế độ người mới → bị từ chối, nêu đúng nút "Change Status", "Save" |
| G-02 | Cao | U.4 | Main vẫn nhận push thẳng: commit `d10173f` "commit" (Trinh, 12/12 15:00 giờ VN) vào main không qua PR. Tiêu chí "thử lại tình huống đêm 08/12 thì bị chặn" chưa đạt trên máy mới | `git log origin/main` | Trinh bật branch protection (việc của Trinh, xem G-03 cho phần code) | Một phần 12/12 22:3x: Trinh bật bảo vệ main (bắt buộc PR, check typecheck), nhưng `enforce_admins` = false nên admin vẫn đẩy thẳng được. Cần bật "Do not allow bypassing the above settings" |
| G-03 | Trung bình | U.3, U.4 | Trang Kiểm tra máy không kiểm `core.hooksPath = .githooks`, nên máy mới chưa chạy `cai-dat.bat` (DESKTOP-JREP4QD) không biết mình thiếu chặn main | `workbench/health.ts` không có mục hook | Thêm dòng "Chặn đẩy main" xanh/đỏ, nút tự cài hook | Đóng 12/12: trang Kiểm tra máy có dòng "hook" (vàng khi chưa bật) và nút Bật chặn |
| G-04 | Trung bình | U.3 | Mục 7.1 yêu cầu "Lead điền tài khoản một lần qua form trên trang Kiểm tra máy"; hiện chỉ hướng dẫn mở `.env` bằng Notepad | `workbench/health.ts:69–75`, `ui.ts:175` | Form nhập BASE_URL và tài khoản từng vai, ghi `config/.env.test` (không lên git, không hiện lại mật khẩu) | Đóng 12/12: route `/api/qa/env` đọc/ghi `config/.env.<env>`, không trả lại mật khẩu (giám sát kiểm code, chưa bấm thử giao diện) |
| G-05 | Trung bình | U.5 | Công tắc chế độ không có khóa: `POST /api/qa/mode` chuyển sang nâng cao chỉ một lần bấm, người mới tự tắt được. File 07 mục 7.8 ghi "Lead tắt" | `workbench/api.ts` route mode | Mã PIN của Lead (lưu băm trong `.runner/`), hoặc xác nhận gõ lại; ghi nhật ký ai đổi lúc nào. Suite/plan sửa ở chế độ người mới cũng không được biến suite kỹ thuật thành của mình | Đóng phần chính 12/12: PIN Lead băm scrypt, sai PIN bị chặn, `.runner/mode-log.jsonl` ghi mỗi lần đổi; người mới sửa SUITE-E2E-DYNAMIC bị chặn. Còn G-09 |
| G-06 | Trung bình | Tất cả U | Chưa có test tự động nào cho `workbench/` (mode, sync, store, tc-store, health); CI không chạy gì của Workbench. Trái yêu cầu "mỗi việc có test tự động" | `test:unit` chỉ chạy `oracle/calc.test.ts` | Thêm `workbench/*.test.ts` (node:test) vào `test:unit`, chạy trên CI; gồm ca từ chối người mới, chặn main, đường dẫn ngoài `specs/` | Đóng 12/12: test:unit 27/27, có test mode, sync (repo tạm, push main bị chặn), health |
| G-07 | Trung bình | U.2 (K2), U.9 | Suite theo mã có TC đổi trạng thái bị bỏ âm thầm: suite thử {TC-PRS-CS-001, TC-TRF-001} được tính chỉ đọc, xem trước chỉ còn TC-TRF-001 kèm lỗi tiếng Anh "Error: No tests found." của lượt file Partner, không nói vì sao CS-001 biến mất. Trái nguyên tắc "số testcase hiện đúng với số runner sẽ chạy" (U.9) | API `/api/qa/suites/SUITE-SV-01/preview` trên PR 35 | Xem trước và log chạy liệt kê từng mã bị loại kèm lý do bằng câu thường; lượt rỗng không hiện lỗi Playwright thô; setup đăng nhập không tính là testcase | Đóng 12/12 (PR 36 `10478f4`): lượt file rỗng bị bỏ, không gọi Playwright |
| G-08 | Thấp | U.2 (K3), U.11 | Tag module vẫn lấy từ bảng cứng trong `tests/tc.spec.ts:15` (chỉ PRS/CS/CU → @partner), TC Document/Tariff/Sales nhận `@other`; không dùng `modules.json`. Kết quả theo module (U.11) sẽ sai nhóm | Preview SUITE-DOC-01: tags `auto, other, …` | Lấy module/submodule từ vị trí file trong `modules.json`, gắn tag và ghi vào `results.json` | Đóng 12/12: tag theo modules.json (TRF → rate, DOC → doc), `results.json` thêm tcFile |
| G-09 | Trung bình | U.5 | Máy chưa có PIN thì ai bật Nâng cao đầu tiên sẽ tự đặt PIN, kể cả người mới ("Nhập một mã PIN mới… để đặt và chuyển sang Nâng cao"). Mode-log không ghi ai đổi | API `/api/qa/mode` trên `9dbc46b` | PIN do Lead đặt lúc cài (`cai-dat.bat` hỏi) hoặc trang Kiểm tra máy báo đỏ "Chưa đặt PIN Lead"; người mới không đặt PIN được qua nút chuyển chế độ | Đóng 12/12 (PR 36): setMode không tạo PIN; PIN đặt ở Kiểm tra máy, đổi cần PIN cũ, health có dòng pin, log ghi host |
| G-10 | Thấp | U.5, U.7 | `runner/core/impact.ts` bỏ qua mọi bước Bấm component `liên kết`/`link`/`tab`, nên "Bấm liên kết Delete" được tính chỉ đọc | `impact.ts` writeReasons | Áp cùng luật tên nút (READ_BUTTONS/WRITE_HINT) cho liên kết; tab giữ nguyên | Đóng 12/12 (PR 36): liên kết tên hành động ghi tính là có ghi |
| G-11 | Trung bình | U.7 | Mẫu "Bỏ trống ô bắt buộc thì báo lỗi" (1 trong 5 mẫu dành cho người mới, mục 7.2) luôn có bước "Bấm nút Save", nên chế độ người mới không chạy được testcase dựng từ mẫu này | Bấm thử trên Partner Create: cảnh báo vàng "chế độ Người mới sẽ không chạy testcase này" | Coi là chỉ đọc khi TC không có bước Nhập/Chọn/Tick nào trước Save và có bước kiểm ô báo lỗi bắt buộc (form trống không lưu được); hoặc ghi rõ trên mẫu "Lead chạy". Có unit test | Sửa ở PR 36 `01c3dbf` (emptyFormSave, test I03) nhưng quá rộng, xem G-15 |
| G-12 | Thấp | U.6 | Chọn mẫu trên màn Partner Create khi đang đứng ở chức năng Search thì Function = Search và TC lưu vào sheet TC-Search | Bấm thử mẫu 4 | Gợi ý chức năng/sheet theo màn của mẫu, hoặc hỏi lại trước khi lưu | Đóng 12/12 (PR 36 `01c3dbf`, giám sát kiểm code + lời builder thử Chromium) |
| G-13 | Thấp | U.6 | Vai thực hiện (Role) để trống, không lấy vai mặc định của module trong `modules.json` | Form mẫu Partner | Điền sẵn vai mặc định của module | Đóng 12/12 (PR 36 `01c3dbf`) |
| G-14 | Thấp | U.2, giao diện | Sheet TC-Search còn cột thừa "Cột 1" (có từ file gốc, file có 18 cột thay vì 17); chân trang Test case vẫn ghi `qa/suites.json`, `.runner/backup/`, "Nhớ commit sau khi sửa" (trái với nút Đồng bộ và nguyên tắc người dùng không thấy khái niệm kỹ thuật); thông báo lỗi bước bị lặp hai lần (danh sách và từng hộp riêng) | Ảnh chụp tab Test case | Bỏ cột thừa; đổi chân trang thành câu nghiệp vụ ("Lưu xong bấm Đồng bộ để Lead duyệt"); hiện lỗi một lần | Đóng 12/12 (PR 36 `01c3dbf`, test U08: TC-Search còn 17 cột) |
| G-15 | Cao | U.5, U.7 | `emptyFormSave` (runner/core/impact.ts:28) coi Save là chỉ đọc chỉ cần trước đó không có Nhập/Chọn/Tick và sau đó có bước kiểm lỗi bắt buộc. Không xét màn là form tạo mới trống: "Mở màn Partner Edit → Bấm Save → Kiểm tra lỗi bắt buộc" và "Mở Partner Search → Bấm Edit Partner → Bấm Save → Kiểm tra lỗi bắt buộc" đều ra `[]` (chỉ đọc). Form sửa đã có dữ liệu bản ghi thật, bấm Save là ghi lên TEST | Giám sát gọi `writeReasons` trực tiếp 12/12 | Chỉ miễn khi màn vừa mở là màn tạo mới (loại màn Create trong catalog/`modules.json`, hoặc tới bằng nút Create/Tạo mới) và giữa đó với Save không có bước Bấm nào khác; thêm 2 ca trên vào test I03 chiều âm | Đóng 12/12 (PR 36 `fa61cc0`): giám sát chạy 8 ca, Edit→Save, Search→Edit→Save, Clone→Save, Save thứ hai đều ra có ghi; Create→Save→kiểm lỗi ra chỉ đọc. Còn G-16 |
| G-16 | Thấp | U.5 | Nút "Add line/Thêm dòng" được tính là nút tạo mới, nên "Mở Quotation Detail → Bấm Add line → Bấm Save → Kiểm tra lỗi bắt buộc" ra chỉ đọc, dù Save lưu cả bản ghi đang có | `writeReasons` 12/12 | Chỉ miễn với Create/Tạo mới/New mở form mới; Add line trên màn Detail/Edit tính là có ghi | Đóng 12/12 (PR 36 `0d96f61`): giám sát chạy lại ca Add line → có ghi |
| G-17 | Trung bình | U.10 | Trạng thái plan không tự chuyển: chạy xong PLAN-SV-01 vẫn "Draft", chỉ `lastRun.status` đổi. File 07 mục 7.5: "Tự chuyển Running khi chạy, Done khi xong; Lead vẫn sửa tay được" | `GET /api/qa/plans` sau khi chạy | Đổi `status` sang Running lúc bắt đầu, Done khi chạy xong không lỗi môi trường (giữ nếu Lead đã đặt tay sau đó) | Đóng 12/12 (PR 40 `920de6f`): Running khi chạy, Done khi chạy xong thật; lỗi môi trường/dừng giữ trạng thái Lead kèm lý do (chấp nhận: chưa chạy xong thật thì không Done) |
| G-18 | Trung bình | U.11 | Lỗi thiếu trình duyệt bảo người mới "chạy npx playwright install chromium" (lệnh terminal) và mục "Nên làm" nói chung chung về địa chỉ, mật khẩu, không khớp nguyên nhân | `runner/report/explain.ts:99`; trang kết quả lượt ALL-RATE-TRF | Câu sửa theo từng nguyên nhân: thiếu trình duyệt → "Bấm đúp cai-dat.bat"; sai mật khẩu → "Mở Kiểm tra máy, nhập lại tài khoản"; TEST không vào được → "Báo dev" | Đóng 12/12 (PR 40): gợi ý theo nguyên nhân, không còn lệnh npx |
| G-19 | Thấp | U.11 | Còn chữ kỹ thuật với người mới: "Thực tế: chưa có keyword cho Kiểm tra \| bảng"; chân trang Chạy & kết quả hiện `config/.env.<môi trường>`, `ALLOW_IRREVERSIBLE`; dòng đăng nhập hiện như một testcase mã "ĐĂNG-NHẬP", tiêu đề bị cắt mất chữ đầu ("nhập Operation…") | Ảnh chụp tab Chạy & kết quả | Dịch "keyword" thành "loại bước" và hiện câu; ẩn chân trang kỹ thuật ở chế độ người mới; sửa cắt tiêu đề | Đóng 12/12 (PR 40, giám sát kiểm code + unit, chưa chụp lại màn) |
| G-21 | Trung bình | U.10 | Plan gặp lỗi môi trường (không đăng nhập được) ở lượt 1 vẫn chạy tiếp 4 lượt, mỗi lượt đăng nhập lại. Nếu lỗi là sai mật khẩu, 5 lần đăng nhập sai liên tiếp có thể khóa tài khoản TEST | Plan 3 module, 5 lượt đều ENVIRONMENT_ERROR trong 6 giây | Lỗi môi trường ở một lượt thì dừng cả plan, báo một lần | Đóng 12/12 (PR 40): giám sát chạy plan 3 module không vào được TEST → 1 lượt lỗi, 4 lượt stopped, không đăng nhập lại |
| G-22 | Cao | U.15 | Không có trang tổng quan; mở lên vào thẳng Kiểm tra máy | Ảnh 11a, API units không được giao diện dùng | Trang Tổng quan mặc định (plan giao diện U.15.1) | Mở 12/12 23:35 |
| G-23 | Cao | U.15 | Màn đã thêm không xem lại, sửa, xóa được; màn dự kiến hiện như lỗi | Ảnh 11b, `#u-catalog` ẩn ở Người mới | Trang Màn & nhãn (U.15.2) | Mở 12/12 23:35 |
| G-24 | Trung bình | U.15 | Thu nhãn không có trạng thái Đang chạy/Xong/Lỗi | Góp ý của Trinh 23:2x | U.15.3 | Mở 12/12 23:35 |
| G-25 | Cao | U.15 | Cấu hình bị trộn (PIN, tài khoản trong Kiểm tra máy; nhãn trong Test case). Trinh: "không trộn" | Trang Kiểm tra máy cao 1835px | U.15.4 | Mở 12/12 23:35 |
| G-26 | Trung bình | U.15 | Người mới vẫn thấy chữ kỹ thuật (lint, HEAD, specs/, BASE_URL, NNN) | Văn bản các tab | U.15.5 | Mở 12/12 23:35 |
| G-27 | Trung bình | U.15 | 7 tab ngang, không theo thứ tự công việc, không có việc nên làm tiếp | Ảnh 11a, 11b | Menu nhóm theo công việc (mục 3 plan) | Mở 12/12 23:35 |
| G-28 | Cao | U.4 | Đồng bộ lên bỏ sót config/harvest.json: màn thêm ở Màn & nhãn mất khi chuyển máy | sync.ts DATA_PATHS; máy Trinh có harvest.json thay đổi | Thêm vào DATA_PATHS + test mọi file Workbench ghi | PR 46 cbb764d: giám sát kiểm unit 53+10, check-core 0.5.1, CI xanh → chờ merge |
| G-29 | Cao | S.6 | Pull bố cục mới mà chưa migrate/npm ci: .env/.auth/.runner có thể còn ở gốc, @qa/core chưa liên kết | Thread support 23:50 | Migrate lúc mở Workbench có sao lưu; Kiểm tra máy báo file kiểu cũ; mo-workbench kiểm @qa/core | Giao thread bộ cài (PR A) |
| G-30 | Cao | S.6 | cai-dat.bat: npm ci lỗi EPERM (Workbench còn mở) vẫn chạy tiếp; npx hỏi cài playwright bản khác | Máy Trinh 23:52 | Dừng khi lỗi, npx --no-install, phát hiện Workbench đang chạy | Giao thread bộ cài (PR A) |
| G-31 | Cao | U.15.3 | Thu nhãn không tự đăng nhập khi chưa có phiên; Kiểm tra máy vẫn báo sẵn sàng | Máy Trinh 23:54 không có .auth | Tự đăng nhập 1 lần, nút đăng nhập lưu phiên, Kiểm tra máy nói rõ | PR 50: TC-WB-G31 chạy thật trên Chromium với trang giả lập; chờ Trinh thu nhãn thật |
| G-32 | Nghiêm trọng | S.3 | Đăng nhập kiểu mới hỏng: import động '@qa/core/pages/login' không resolve qua Playwright (không có exports) | Máy Trinh setup:auth fail; giám sát tái hiện bằng spec 1 dòng | Sửa import + test resolve qua Playwright trong CI | PR 48 (merge 17:13Z): giám sát tái hiện lỗi và thấy bản sửa qua; test:imports qua Playwright trong CI. Chờ Trinh đăng nhập thật không cần FMS_LEGACY_LOGIN |
| G-33 | Trung bình | U.15.3 | Thu nhãn phải chạy cả module; Trinh cần chọn từng màn | Trinh 00:00 13/12 | Ô tick, API nhận screens | PR 50: TC-WB-G33 đạt; chờ Trinh thử thật |
| G-34 | Cao | S.7 (e) | Gói pack chỉ có .ts, Playwright không dịch TS trong node_modules | Builder thử cài ngoài repo | core:pack dựng JS | Giao thread bộ cài (PR B) |
| G-35 | Trung bình | S.6 | core/bin/qa.js hiện "đã sửa" trên Windows (CRLF/chmod), chặn Lấy bản mới nhất | Máy Trinh 00:05 | .gitattributes | Giao thread bộ cài (PR B); PR 50 tự bỏ file chỉ khác xuống dòng |
| G-36 | Trung bình | U.4 | Đồng bộ báo "không kiểm tra được GitHub" khi push thành công; Workbench cũ vẫn chạy sau pull | Máy Trinh 00:05 | Sửa trạng thái; dải nhắc mở lại | PR 50: TC-WB-G36 đạt |
| G-37 | Cao | U.4 | Sau Đồng bộ lên máy kẹt ở nhánh wb/, tưởng đã mới nhất | Máy Trinh 00:15 | Tự về main khi đã gộp; câu chỉ rõ máy đang ở đâu | PR 50: TC-WB-G37 đạt |
| G-38 | Trung bình | U.15.2 | Màn có nhãn nhưng thiếu đường dẫn vẫn hiện 🟢 Đã thu, ô tick khóa không lý do | Máy Trinh 00:27 (Inquiry), main (Partner Edit) | Chip 🟡 Thiếu đường dẫn + chú thích | Giao builder (PR B) |
| G-39 | Cao | CI | Unit test đọc dữ liệu thật FMS, QA thêm màn là CI đỏ (PR 52) | PR 52 đỏ ở TC-WB-U15-03 | Fixture đóng băng + test bảo vệ | PR 54 merge; lần đầu CI đỏ vì reporter TAP/spec, sửa a355729; PR 52 xanh và merge |
| G-40 | Thấp | U.15.4 | Không có nút Đăng nhập lại khi phiên còn hạn | health.ts | Luôn có nút | PR 55 (phần lịch sử ở PR B) |
| G-41 | Cao | U.15.4 | Câu kết quả đăng nhập bị runHealth ghi đè | Máy Trinh 00:43 | Ô riêng, dòng đỏ khi lỗi | PR 55 đạt (TC-WB-G42) |
| G-42 | Nghiêm trọng | S.3 | login-role.ts mở trang không baseURL → "Cannot navigate to invalid URL"; TC-WB-G31 không đi qua đường này | Máy Trinh 00:43 /api/qa/health/login | baseURL + ConfiguredLogin ghép path; test đi đúng đường nút → API → tiến trình con | PR 55 @7daa7a7 đạt, chờ Trinh merge + đăng nhập thật |
| G-43 | Thấp | U.15.5 | Kiểm tra máy ở Người mới hiện "Nhánh HEAD"; test N5 quét trước khi bảng nạp | Giám sát rà PR 57 | Lời thường, tên nhánh chỉ ở Nâng cao; test chờ nạp xong | PR 57 f0787d2 đạt |

## Tách lõi dùng chung (Trinh chọn "Tách đầy đủ ngay" 12/12 22:46)

Kế hoạch builder: `09-tach-loi-dung-chung.md` (nhánh `claude/core-split-1797090549`), S.1–S.7, npm workspaces trong cùng repo.

Tiêu chí nghiệm thu giám sát:

| Mã | Tiêu chí | Trạng thái |
| --- | --- | --- |
| (a) | Project giả thứ hai (demo) chỉ bằng file cấu hình, không sửa lõi; viết, chạy, xem kết quả 1 TC | Chưa giao |
| (b) | FMS sau tách: 63 TC tự động, unit/lint giữ nguyên | Đạt ở S.1 (PR 41 `9085569`): --list 170/32 trùng main, 63 TC, unit 50/50 |
| (c) | Grep lõi không còn chuỗi FMS | Chưa giao |
| (d) | Đổi project trên Workbench không cần cài lại | Chưa giao |
| (e) | Lõi dùng được ngoài repo này: `npm pack` `@qa/core` → cài vào một thư mục trống bên ngoài, chạy được project demo. Bù cho chỗ lệch: Trinh chọn phương án ghi "lõi thành repo riêng", builder đề xuất chung repo | Chưa giao |
| (f) | (Đạt ở S.1, PR 41: giám sát giả lập máy cũ, migrate đúng) Máy Trinh không gãy: S.1 tự chuyển `config/.env.*`, `.auth/`, `.runner/` (không có trong git) sang chỗ mới hoặc đọc được ở chỗ cũ; `run-nightly.ps1` cập nhật đường dẫn; tên check CI `typecheck` giữ nguyên để bảo vệ main không chặn mọi PR | Chưa giao |

## Nhật ký giám sát

| Thời điểm (giờ VN) | Việc | Kết quả |
| --- | --- | --- |
| 12/12 21:30 | Kiểm nền main `d10173f`: typecheck, unit, 4 lint, mở Workbench, thử U.5 | Nền xanh; U.3–U.5 đạt một phần; mở G-01..G-06, gửi thread dựng |
| 12/12 21:35 | Kiểm PR 35 (Đợt 2: U.1, U.2, U.12, K2): typecheck, unit 21/21, lint-qa, lint-modules, 3 lint khác, dashboard; đếm 63 độc lập; thử CI đỏ; thử suite theo mã qua API | U.1, U.2, U.12 đạt. G-01 vẫn mở và nay áp dụng cho mọi suite theo mã. Mở G-07, G-08 |
| 12/12 21:40 | Kiểm lại PR 35 `9dbc46b` (sửa G-01, G-03..G-08): typecheck, unit 27/27, 7 lint + dashboard; thử qua API: suite có TC ghi, PIN, sửa suite kỹ thuật, preview loại TC, tag, dòng hook | Đóng G-01, G-03, G-04, G-06, G-08; G-05 đóng phần chính; G-07 một phần. Mở G-09, G-10. U.5 lên Đạt (trừ G-09) |
| 12/12 22:00 | Kiểm PR 36 (Đợt 3: U.6, U.7, U.8, G-07, G-09, G-10): typecheck, unit 35/35, 7 lint + dashboard; bấm thử tab Test case trên Chromium như người mới; kiểm Excel và `playwright --list` | U.6 đạt, U.7 đạt một phần, U.8 đạt về code. Đóng G-07, G-09, G-10. Mở G-11..G-14 |
| 12/12 22:05 | Kiểm lại PR 36 `01c3dbf` (G-11..G-14): typecheck, unit 37/37, lint-modules; thử `writeReasons` với form Edit | Đóng G-12, G-13, G-14. G-11 sửa quá rộng → mở G-15 (Cao) |
| 12/12 22:10 | Kiểm lại PR 36 `fa61cc0` (G-15): unit 37/37, typecheck, 8 ca `writeReasons` | Đóng G-15, mở G-16 (Thấp) |
| 12/12 22:12 | Kiểm lại PR 36 `0d96f61` (G-16) | Đóng G-16. Đợt 3 xong phía giám sát |
| 12/12 22:50 | Kiểm PR 39 (Đợt 4 U.9–U.11, Đợt 5 U.13): typecheck, unit 47/47, lint; bấm thử tab Test suite, chạy suite và plan (lỗi môi trường cố ý), xem 7 fail mẫu; đọc tài liệu nhập môn; kiểm bảo vệ main qua API | U.9 đạt; U.10, U.11 đạt một phần; U.13 đạt về tài liệu. Mở G-17, G-18, G-19, G-21; G-02 một phần |
| 12/12 22:55 | Kiểm PR 40 (G-17, G-18, G-19, G-21): typecheck, unit 48/48, lint; chạy lại plan lỗi môi trường. Đọc kế hoạch tách lõi 09 | Đóng 4 lỗ hổng; U.10, U.11 lên Đạt. Thêm tiêu chí (e), (f) cho tách lõi |
| 12/12 23:05 | Lập tab "Tách lõi" (38 việc S.0–S.7) theo yêu cầu Trinh 22:55. Kiểm PR 41 (S.1) | (b), (f) đạt ở S.1. Chưa đạt: S.1.3 (40 process.cwd() trong core), S.0.1 thiếu bảng phân loại |
| 12/12 23:35 | Soát giao diện theo góp ý Trinh (bản lõi tách, chế độ Người mới, chụp từng tab). Ghi kết quả S.2/S.3: S.2 đạt (S.2.4 chờ đăng nhập thật trên TEST), S.3 đạt (S.3.2 một phần, chấp nhận). PR 44 (S.4) nhận, chưa kiểm | Mở G-22..G-27; lập plan giao diện U.15 tại giam-sat-plan-giao-dien.md, gửi builder |
| 12/12 23:58 | Kiểm PR 44 (S.4): unit 49+10, check-core bắt chữ cấm cố ý, npm pack cài ngoài repo chạy `qa version`. Kiểm U.15 phần A trên main c69428f: Tổng quan mặc định, số liệu khớp (63 TC tự động, Partner 152/53, Tariff 8/6), Màn & nhãn xem nhãn ở Người mới, xóa màn báo TC bị ảnh hưởng + hỏi PIN. Kiểm PR 46 (G-28) | S.4 đạt (S.4.3 phần chạy TC demo ngoài repo để S.6). U.15.1 đạt, U.15.2 đạt, U.15.3 chưa nghiệm thu (cần thu nhãn thật, vướng G-31). Mở G-28..G-32; S.3 hạ xuống Chưa đạt do G-32 |
| 13/12 00:20 | Kiểm PR 47 (bộ cài, G-29/G-30): unit 55+10+13, CI xanh, đã merge. PR 48 (G-32) @e2cbb70: tái hiện lỗi bằng spec 1 dòng, bản sửa qua, CI xanh, đã merge. PR 50 (G-31/33/36/37) @34f676d: unit 59+10+13, 0 skip, CI xanh, mergeable → báo Trinh merge. Đặt quy tắc: chỉ báo sẵn sàng khi đã gộp main mới nhất + CI xanh; version lõi chốt ở bước gộp cuối | Mở G-33..G-37. Chờ nghiệm thu thật trên máy Trinh cho G-31/32/33 |
| 13/12 01:10 | PR 53 docs đạt. PR 54 (G-39) CI đỏ lần đầu, giám sát đọc log chỉ ra lỗi reporter, bản sửa đạt → merge; giám sát tự Update branch PR 52 theo yêu cầu Trinh, CI xanh, Trinh merge. PR 55 (G-40/41/42) đạt. Trinh yêu cầu xử lý gốc: giao thread bộ cài làm Q-GATE (PR 56: test hành trình trên Workbench thật + CI Windows) và Definition of Done mới; PR xếp chồng để sáng merge một lượt | Nghiệm thu thật G-33 đạt trên máy Trinh; G-31/G-32 chờ đăng nhập thật sau PR 55 |
| 13/12 03:45 | Kiểm chuỗi merge buổi sáng (mọi PR base main, PR sau chứa PR trước): PR 55 @7daa7a7 unit 64+1+10+19; PR 56 Q-GATE @db460f3 journey 19/19 (rà spec: 68 thao tác bấm/điền, không gọi tắt API), CI Ubuntu + Windows xanh; PR 57 U.15 B + Design System @cbbdacb unit 81+1+10, journey 19/19, rà từng trang Người mới; PR 58 S.5 @9340458 unit 87+1, journey 20/20 (J14 đổi project) | Đưa Trinh danh sách 55 → 56 → 57 → 58. Tiêu chí (d) đạt phần cloud. Chờ Trinh: required check windows, enforce_admins, đăng nhập thật G-31/G-32 |

### 13/12 ~04:10 (giám sát)
- PR 59 @429f2da (U.15.6b, chỉ tài liệu + TC-WB-D01 kiểm 6 ảnh): **Đạt**. Giám sát làm lại BT1 file 08 đúng chữ trong tài liệu: mẫu "Mở màn và kiểm tra cột, bộ lọc, nút" trên Partner Search ra 4 bước, bộ lọc khớp đáp án §4 (Partner Code; Partner Name; Tax Code; Status; Company Type), "Kiểm tra các bước" hợp lệ. Unit core 87 pass/1 skip (skip có lý do từ trước), 1, 10, scripts 17/17 (cần Chromium). CI typecheck + windows xanh, mergeable clean. Phiếu 14 (5 câu, 15 phút) đủ đáp án cho người ghi.
- Chuỗi merge sáng: 55 → 56 → 57 → 58 → 59.
- S.6.3–S.6.4 (thread bộ cài, commit bd38b3a, journey 31/31 trên cloud theo báo cáo): bị chặn push nhánh mới. Giám sát chọn: builder áp patch lên nhánh từ 429f2da, mở PR 60 xếp sau 59. Tiêu chí (a) **chưa nghiệm thu** tới khi giám sát tự chạy D1–D10 trên PR 60.
- Nhận xét nhỏ (không chặn): form TC mới để trống Mức độ và Kết quả chạy tay; ô BugID có chữ mờ "BUG-QUO-05" dễ hiểu nhầm là giá trị.
- 13/12 ~04:30: PR 60 @82d9bea (S.6.3–S.6.4, patch của thread bộ cài do builder áp): diff chỉ demo-project.journey.ts + docs 09, 13; base main, clean; CI typecheck + windows xanh. Giám sát tự chạy `playwright test -c tests-journey demo-project`: 11/11 đạt, 0 bỏ qua; `git status core/` và cây làm việc sạch sau khi chạy. S.6.3 **Đạt**; S.6.4 **Đạt một phần** (hành trình tự động đạt, còn thiếu lượt giám sát tự bấm tay theo tài liệu S.7.2 chưa viết). Chuỗi sáng: 55 → 56 → 57 → 58 → 59 → 60.
- G-44 (Cao, builder phát hiện 13/12 04:27): project mới tạo ở 1.1 không gửi được lên git (DATA_PATHS thiếu project.json) và file của project khác chặn "Lấy bản mới nhất". Duyệt sửa ở PR lõi 0.8.1 sau 60, kèm luật cấm gửi .env/.auth, journey bấm nút Đồng bộ lên → Lấy bản mới. S.7.2 viết sau khi sửa.
