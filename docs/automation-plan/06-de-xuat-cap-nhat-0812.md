# Đề xuất cập nhật 08/12: Workbench và Đợt A

Lập 08/12/2026 00:50 theo yêu cầu của Trinh. Trinh đồng ý đưa vào repo 08/12 00:45; 6 quyết định ở mục 7 vẫn chờ Trinh chốt từng mục. Bản gốc: tab "Đề xuất cập nhật 08/12" của doc kế hoạch. Nguồn đã đọc: nhánh main của repo (sau PR 18), Decision Log, tab "Chi tiết giai đoạn" và `docs/automation-plan/`.

## 1. Hiện trạng

| Đầu việc | Trạng thái | Bằng chứng | Còn thiếu |
| --- | --- | --- | --- |
| 1. Ghi quyết định Workbench vào Decision Log | Xong | Hai dòng 08/12 (Đợt A; Workbench theo hướng mở rộng server.ts) đã có trong Decision Log và bản md | Bổ sung các dòng ở mục 8 |
| 2a. Quy trình chuyển TC đã Pass thành automation (Đợt A) trong plan | Xong phần viết | Mục "Việc bổ sung 08/12", bước A.1–A.8, thứ tự module, lịch | Chưa bước nào được thực hiện |
| 2b. Việc Workbench trong plan | Xong phần viết, lịch đã lỗi thời | W.1–W.3 ghi lịch 08–17/12 nhưng code đã xong sớm | Sửa lịch theo mục 5 |
| 3. Phần 1: Suite và Test plan | Code xong, đã merge (PR 17) | typecheck, lint-qa, thử trên trình duyệt trong máy Claude | Chưa nghiệm thu trên máy Trinh |
| 4. Phần 2: Form TC keyword ghi Excel | Code xong, đã merge (PR 18) | Lưu, sửa, xóa, chặn trùng mã; runner đọc được TC vừa lưu | Chưa nghiệm thu trên máy Trinh; chưa thử với Excel đang mở trên Windows |
| 5. Phần 3: Nút Run và trang kết quả | Code xong, đã merge (PR 18) | Chạy thử một suite, chặn chạy song song, dừng plan, đọc results.json | Chưa có lượt chạy thật nào với TEST |
| Đợt A (140 TC chỉ đọc) | Chưa bắt đầu | Bảng kê 630 TC đã có | A.1 chờ Trinh duyệt; A.2 chờ thu thập catalog |
| Chạy thật trên TEST (GĐ0 0.1–0.3, nghiệm thu 1.8 và 2.6) | Chưa làm | Chưa có `results/<runId>/results.json` nào từ TEST | Trinh chạy trên máy |

Không có việc nào đang làm dở về code. Việc đang chờ đều ở phía chạy thật và duyệt.

## 2. Phụ thuộc giữa các phần

- Phần 1 (suite, plan) là nền cho Phần 3: nút Run đọc bộ lọc của suite và danh sách suite của plan.
- Phần 2 (form TC) phụ thuộc Keyword Catalog (`config/labels.json`, `config/flows.json`): màn nào chưa có trong catalog thì form không gợi ý được và bước bị báo lỗi.
- Phần 3 phụ thuộc bộ ghi `results.json` của runner và file `config/.env.<môi trường>` trên máy chạy.
- Đợt A phụ thuộc theo chuỗi: A.1 (Trinh duyệt) → A.2 (catalog) → A.3–A.5 (viết keyword qua Phần 2) → A.6 (suite, plan qua Phần 1) → A.7 (chạy qua Phần 3) → A.8 (ghi lại).
- Nút thắt lớn nhất là A.2: catalog có 16 màn, chưa có màn Quotation nào, trong khi 120 trên 140 TC Đợt A thuộc Quotation.
- Mọi thứ đều phụ thuộc lượt chạy thật đầu tiên trên TEST. Cho tới lúc đó, Workbench và GĐ1–GĐ4 mới chỉ được kiểm ngoại tuyến.

## 3. Kiểm tra tính nhất quán

Đã chạy kiểm ngoại tuyến trên main: mọi TC `[Auto: Yes]` trong 6 file Excel đều qua bộ kiểm bước (63 TC: Partner 53, Tariff 6, P2 4), `lint-qa` sạch (4 suite, 2 plan). Các điểm lệch tìm thấy:

| Mã | Giữa | Điểm lệch | Hệ quả | Đề xuất |
| --- | --- | --- | --- | --- |
| K1 | Excel TC ↔ Suite | Không suite nào chứa `tests/tc.spec.ts` | 63 TC keyword không nằm trong suite hay plan nào, bấm Run sẽ không chạy tới | Tạo suite cho từng file Excel (dùng ô "File testcase Excel") |
| K2 | Excel TC ↔ Runner | Runner chỉ đọc một file Excel mỗi lượt (`TC_FILE`) | Một suite không gom được TC từ hai file | Quy ước một file Excel một suite; plan gom nhiều suite |
| K3 | Runner ↔ results.json | TC keyword ngoài Partner đều nhận tag `@other`, và cột module trong results.json ghi `tc.spec.ts` cho mọi TC keyword | Không lọc suite theo module bằng tag được; dashboard theo module gộp sai | Lấy module từ cột Function hoặc tiền tố mã TC (sửa nhỏ, cần Trinh đồng ý) |
| K4 | Excel TC ↔ Excel TC | 43 mã TC-PRS-UI trùng ở 3 file (`partner-search/…updated.xlsx`, `…updated-v2.xlsx`, file Partner chính) | Workbench chỉ chặn trùng trong một file; kết quả theo mã có thể bị hiểu nhầm | Chuyển 2 file bản sao vào `specs/_archive` |
| K5 | Catalog ↔ Đợt A | Catalog thiếu Quotation, Booking, Shipment | 120/140 TC Đợt A chưa viết keyword được | Làm A.2 trước, Quotation đầu tiên |
| K6 | Suite ↔ Runner | TC `@state-change` bị loại khỏi project `chromium`, phải chạy bằng project `state-change`; project này khai báo phụ thuộc `chromium` | Suite đổi trạng thái có thể kéo chạy cả bộ thường trước | Kiểm khi nghiệm thu; nếu đúng thì cần quyết định cách chạy riêng |
| K7 | Plan ↔ results.json | Plan N suite sinh N file kết quả; `latest-results.json` chỉ giữ suite chạy cuối; results.json không ghi mã suite, plan (chỉ suy từ runId) | Dashboard "lần chạy gần nhất" chỉ phản ánh suite cuối; không có số tổng của plan | Thêm suiteId, planId vào results.json và một bảng tổng theo plan |
| K8 | Plan ↔ Run | Trạng thái plan (Draft, Ready, Running, Done) sửa tay, nút Run không đổi; lịch sử chạy nằm ở `.runner/` không vào git | Trạng thái plan có thể lệch thực tế | Giữ sửa tay trong giai đoạn này, ghi rõ trong hướng dẫn |
| K9 | Workbench ↔ export script | `Tariff-P2-Keyword.xlsx` và `P2-Doc-Rate-Admin-Keyword.xlsx` được sinh lại bởi `tariff:export`, `p2:export` (CI có chạy) | TC sửa qua Workbench ở hai file này sẽ bị ghi đè khi chạy export | Chọn một nguồn chính cho hai file này (xem mục 7) |
| K10 | Excel TC ↔ CI | CI chỉ chạy `lint-tc` cho 2 file; file Partner và `specs/workbench/` không được kiểm trên CI | TC sửa tay sai cú pháp có thể lọt vào main | Cho CI lint mọi file Excel có sheet chuẩn |
| K11 | Workbench ↔ results.json | Bộ ghi kết quả nhận mã theo tiền tố TC, E2E, SCN, SMK, ST, COST, FIN; form cho phép tiền tố bất kỳ | Mã lạ vẫn chạy nhưng dễ lệch quy ước | Form cảnh báo khi tiền tố ngoài danh sách |
| K12 | Run ↔ quy tắc an toàn | Bước Issue AR Invoice trong luồng FCL_BILLING chưa có chặn `ALLOW_IRREVERSIBLE` | Có nút Run thì dễ chạy nhầm bước không đảo ngược hơn | Thêm chặn trước khi dùng Run cho SUITE-E2E-DYNAMIC |

Các điểm khớp: cột Priority trong Excel thành tag `@P1…@P3` và vào đúng cột priority của results.json; nhãn `Bug-known` thành test dự kiến fail; mã TC đứng đầu tiêu đề test nên bộ lọc "Mã TC" của suite và cột id trong results.json dùng chung một mã.

## 4. Thứ tự triển khai đề xuất

| # | Việc | Ai | Phụ thuộc | Ước lượng |
| --- | --- | --- | --- | --- |
| 1 | Nghiệm thu Workbench trên máy Trinh: mở `npm run workbench`, chạy SUITE-SMOKE-MENU, lưu một TC thử | Trinh, Claude sửa lỗi | Không | 0,5 buổi |
| 2 | Chốt 6 quyết định ở mục 7 | Trinh | Không | 15 phút |
| 3 | Thêm chặn `ALLOW_IRREVERSIBLE` cho Issue AR Invoice (K12) | Claude | Trinh đồng ý | 0,25 ngày |
| 4 | GĐ0 và nghiệm thu GĐ1–GĐ2 qua nút Run (PLAN-GD0-REL-0812, PLAN-NGHIEMTHU-GD1-GD2) | Trinh chạy | 1, 3 | theo plan cũ |
| 5 | Tạo suite cho 3 file Excel đang có TC Auto (K1, K2), dọn file trùng (K4) | Claude | 2 | 0,25 ngày |
| 6 | A.1: Trinh duyệt bảng kê Đợt A, bắt đầu từ 74 TC Quotation View/Search/Rule Builder | Trinh | Không | Trinh |
| 7 | A.2: thu thập catalog Quotation trước, rồi Receipt, VAT, Booking, Shipment, Document | Claude viết, chạy trên máy Trinh | 1 | 1,5 ngày |
| 8 | Sửa các điểm lệch K3, K7, K10, K11 | Claude | 2 | 1 ngày |
| 9 | A.3–A.6 theo thứ tự module, mỗi module xong là có suite chạy được | Claude | 6, 7 | 4 ngày |
| 10 | A.7–A.8: chạy 3 lần, sửa, ghi lại | Trinh chạy, Claude sửa | 9 | 1,5 ngày |

Lý do xếp vậy: việc 1 và 4 trả lời câu hỏi lớn nhất (mọi thứ có chạy được trên TEST không) và không tốn công dev. Việc 3 đi trước việc 4 vì an toàn dữ liệu. Catalog (7) đi trước mọi việc viết keyword. Các sửa nhất quán (8) không chặn Đợt A nên làm xen kẽ.

Workbench xong sớm khoảng 5 ngày công so với lịch 08–17/12, nên tải tổng giảm từ khoảng 37,5 xuống khoảng 32,5 ngày, vẫn sát mốc 09/01.

## 5. Sửa đề xuất cho Implementation Plan

Áp dụng vào tab "Chi tiết giai đoạn" và `02-chi-tiet-giai-doan.md` sau khi Trinh duyệt:

- W.1, W.2, W.3: đổi cột ngày thành "Xong code 08/12 (PR 17, PR 18)", thêm việc **W.4 Nghiệm thu Workbench trên máy Trinh** (tiêu chí ở mục 6).
- Thêm **W.5 Sửa nhất quán** gồm K1, K3, K4, K7, K10, K11 (1,25 ngày).
- Thêm việc **0.4 Chặn bước không đảo ngược trong Run** (K12) vào GĐ0.
- A.2 kéo lên 09–12/12 (trước đây 10–16/12), Quotation làm đầu.
- A.3: mỗi module một file `specs/workbench/TC-<Module>.xlsx`, mỗi file một suite `SUITE-AUTO-A-<MODULE>` có điền file testcase.
- A.7: chạy bằng nút Run của plan `PLAN-AUTO-A`, kết quả đọc ở tab "Chạy & kết quả".
- Mục "Tải": sửa số theo mục 4.

## 6. Tiêu chí nghiệm thu và testcase

**Phần 1: Suite và Test plan**

Tiêu chí: tạo, sửa, xóa suite và plan qua giao diện; dữ liệu nằm ở `qa/suites.json`, `qa/plans.json`; `lint-qa` sạch; "Xem test được chọn" liệt kê đúng test.

| Mã | Bước | Kỳ vọng |
| --- | --- | --- |
| TC-WB-S01 | Tạo suite chỉ có file spec, lưu | Suite hiện trong danh sách, file JSON có suite mới |
| TC-WB-S02 | Tạo suite không có điều kiện nào | Bị chặn, báo phải có ít nhất một điều kiện |
| TC-WB-S03 | Nhập file spec không tồn tại | Bị chặn, báo không thấy file |
| TC-WB-S04 | Suite có tag và mã TC, bấm Xem test | Chỉ liệt kê test thỏa cả hai điều kiện |
| TC-WB-S05 | Xóa suite đang nằm trong plan | Bị chặn, nêu tên plan |
| TC-WB-S06 | Tạo plan với ngày kết thúc trước ngày bắt đầu | Bị chặn |
| TC-WB-S07 | Gửi lệnh ghi không có header `x-workbench` | Bị từ chối (403) |
| TC-WB-S08 | Mở Workbench từ máy khác trong mạng | Không truy cập được (chỉ mở 127.0.0.1) |

**Phần 2: Form TC keyword**

Tiêu chí: TC lưu từ form được runner đọc và chạy không cần sửa tay; dropdown lấy từ catalog; mọi lần ghi có bản sao lưu; không ghi đè khi file đang mở.

| Mã | Bước | Kỳ vọng |
| --- | --- | --- |
| TC-WB-C01 | Tạo file mới cho module, thêm TC 2 bước, lưu | File `specs/workbench/TC-<Module>.xlsx` có đủ 17 cột, Note là `[Auto: Yes]` |
| TC-WB-C02 | Chọn Hành động "Nhập" | Dropdown Component chỉ còn input text, number, date, textarea |
| TC-WB-C03 | Chọn Component "màn hình", gõ tên | Gợi ý đúng danh sách màn trong catalog |
| TC-WB-C04 | Nhập tên màn không có trong catalog, bấm Kiểm tra bước | Báo lỗi đúng dòng, không lưu được |
| TC-WB-C05 | TC Auto = Yes không có bước Kiểm tra | Bị chặn |
| TC-WB-C06 | Lưu TC trùng mã trong cùng file | Bị chặn |
| TC-WB-C07 | Đổi mã một TC đã có | Dòng cũ được thay, không sinh dòng mới |
| TC-WB-C08 | Mở file bằng Excel rồi lưu từ Workbench | Bị chặn, báo file đang mở |
| TC-WB-C09 | Sau khi lưu, chạy `TC_FILE=<file> playwright --list` | Thấy TC vừa lưu |
| TC-WB-C10 | Xóa TC | Dòng mất, có bản sao lưu trong `.runner/backup/` |
| TC-WB-C11 | Mở sheet có cột khác bộ chuẩn | Chỉ xem, nút Lưu bị khóa |
| TC-WB-C12 | Dùng bước "Gọi" một luồng trong flows.json | Ô Dữ liệu gợi ý tham số; Kiểm tra bước hiện các bước con |

**Phần 3: Run và kết quả**

Tiêu chí: chạy suite và plan từ giao diện; mỗi lượt sinh `results/<runId>/results.json`; trang kết quả khớp số với file; không tự bật bước không đảo ngược.

| Mã | Bước | Kỳ vọng |
| --- | --- | --- |
| TC-WB-R01 | Chạy SUITE-SMOKE-MENU | Log chạy trực tiếp; xong có dòng mới trong danh sách kết quả |
| TC-WB-R02 | Bấm Run lần hai khi đang chạy | Bị từ chối, nêu lượt đang chạy |
| TC-WB-R03 | Chạy plan 3 suite | Chạy lần lượt, 3 file kết quả, runId có mã plan và mã suite |
| TC-WB-R04 | Bấm Dừng giữa chừng | Tiến trình Playwright và trình duyệt tắt hết; suite còn lại ghi "Đã dừng" |
| TC-WB-R05 | Mở một lần chạy, lọc Fail | Số dòng bằng `summary.failed`; mở được lỗi và BugID |
| TC-WB-R06 | Plan môi trường uat khi thiếu `config/.env.uat` | Báo lỗi rõ trong log, trạng thái "Lỗi khi chạy" |
| TC-WB-R07 | Suite có file testcase Excel riêng | Log ghi `TC_FILE`, chỉ chạy TC của file đó |
| TC-WB-R08 | Chạy khi máy không đặt `ALLOW_IRREVERSIBLE` | Bước không đảo ngược bị bỏ qua, không có chứng từ Issue mới trên TEST |
| TC-WB-R09 | Tắt Workbench khi đang chạy | Ghi nhận hành vi (cần chốt: dừng theo hay chạy tiếp) |
| TC-WB-R10 | Đóng tab trình duyệt rồi mở lại khi đang chạy | Log và trạng thái hiện lại đúng |

**Đợt A**

Tiêu chí: mỗi TC Đồng ý trong bảng kê có đúng một TC keyword cùng mã; 0 lỗi kiểm bước; nằm trong đúng một suite `SUITE-AUTO-A-*`; xanh 3 lần liên tiếp hoặc fail có BugID; tag `[Auto]` ở file gốc khớp số TC trong suite.

| Mã | Bước | Kỳ vọng |
| --- | --- | --- |
| TC-DA-01 | Đếm TC Đồng ý trong bảng kê và TC Auto = Yes trong các file Đợt A | Hai số bằng nhau theo từng module |
| TC-DA-02 | Chạy kiểm bước cho mọi file Đợt A | 0 lỗi |
| TC-DA-03 | Chạy PLAN-AUTO-A ba lần | Mọi fail còn lại có BugID trong log bug |
| TC-DA-04 | So dữ liệu trước và sau khi chạy trên TEST | Không có bản ghi mới (TC chỉ đọc) |

## 7. Rủi ro, tình huống biên và quyết định còn thiếu

**Rủi ro**

- Chưa có lượt chạy thật nào. Lỗi môi trường trên Windows (đường dẫn, quyền, trình duyệt Playwright) chỉ lộ khi Trinh chạy.
- Lưu từ Workbench ghi lại cả file Excel nên mất màu, ô gộp, công thức, comment. Có sao lưu nhưng không vào git.
- Bảng kê Đợt A phân loại bằng suy đoán. TC "chỉ đọc" có thể hóa ra cần tạo dữ liệu.
- TC chỉ đọc dựa vào bản ghi cố định trên TEST. Bản ghi bị dọn hoặc đổi trạng thái thì TC fail giả.
- Tải khoảng 32,5 ngày vẫn sát mốc 09/01.

**Tình huống biên cần thử khi nghiệm thu**

- Tên file có dấu cách và tiếng Việt (file Partner hiện tại).
- Hai người cùng sửa một file Excel trên hai máy: git báo xung đột file nhị phân, không gộp được.
- Regex bộ lọc trên Windows với dấu ngoặc và dấu `|` (Workbench truyền thẳng tham số, không qua shell).
- Suite không chọn được test nào: Playwright trả mã lỗi, không sinh results.json.
- Log rất dài: Workbench giữ 4.000 dòng cuối.
- Phiên đăng nhập hết hạn giữa lượt chạy plan dài.

**Quyết định còn thiếu (cần Trinh chốt)**

1. Nguồn chính của `Tariff-P2-Keyword.xlsx` và `P2-Doc-Rate-Admin-Keyword.xlsx`: script export hay Workbench (K9). Đề xuất: Workbench, bỏ bước export khỏi CI sau khi chốt.
2. Hai file bản sao trong `specs/partner-search/` chuyển vào `_archive` (K4). Đề xuất: có.
3. Quy ước một file Excel một suite, TC mới của Đợt A nằm ở `specs/workbench/` (K1, K2). Đề xuất: có.
4. Cho sửa nhỏ runner để ghi module, suiteId, planId vào results.json (K3, K7). Đề xuất: có, không đổi kiến trúc.
5. Thêm chặn `ALLOW_IRREVERSIBLE` cho Issue AR Invoice trước khi chạy SUITE-E2E-DYNAMIC bằng nút Run (K12). Đề xuất: có.
6. File Excel TC gốc của Trinh có cho Workbench ghi đè không, hay chỉ ghi vào file trong `specs/workbench/`. Đề xuất: chỉ ghi file Workbench, file gốc chỉ xem.

Ngoài ra còn treo từ trước: bảng phân quyền 8 dòng giả định, dọn `public/assets/aistudio` và tài liệu trùng, sample bổ sung, vai để dò menu.

## 8. Decision Log cần bổ sung

| Ngày | Quyết định | Người quyết định | Nguồn | Tình trạng |
| --- | --- | --- | --- | --- |
| 08/12/2026 | Workbench phần 2 và 3 làm ngay, không chờ lịch 10–17/12; giao trong PR 18, đã merge. Chưa nghiệm thu trên TEST. | Trinh ("làm luôn") | Thread kế hoạch automation, 08/12 | Đã ghi |
| 08/12/2026 | Nút Run của Workbench không tự bật `ALLOW_IRREVERSIBLE`; bước không đảo ngược chỉ chạy khi người chạy tự đặt biến trên máy. | Claude đề xuất theo quy tắc sẵn có của Trinh | PR 18, `05-qa-workbench.md` | Đã ghi |
| 08/12/2026 | Đề xuất cập nhật kế hoạch (tab này): thứ tự 10 việc, W.4 nghiệm thu, W.5 sửa nhất quán, 6 quyết định còn thiếu. | Claude đề xuất, chờ Trinh duyệt | Tab này | Đã ghi |
| Chờ | 6 quyết định ở mục 7 | Trinh | | Ghi khi Trinh chốt |
