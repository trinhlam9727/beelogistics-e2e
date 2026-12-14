# FMS – Quy trình QA/QC và kế hoạch test release 08/12

Dec 4, 2026 · @Trinh

## Tóm tắt

Mục tiêu: đưa ra khuyến nghị **Go/No-Go lúc 14:00 thứ Ba 08/12/2026**, dựa trên kết quả chạy hai luồng ưu tiên (FCL/Air và LCL) trên môi trường TEST. Chuẩn nghiệp vụ là tài liệu "FMS – Bức tranh nghiệp vụ", với các mã quy tắc BR.

Phân công và theo dõi tiến độ 05–08/12 (bản cập nhật sau kết quả 04/12): Phân công team 05–08/12

**Tiêu chí Go**

- 100% testcase E2E P1 của hai luồng đã chạy, tỷ lệ Pass ≥ 95%.
- Không còn lỗi Blocker hoặc Critical ở trạng thái mở.
- Lỗi Major còn mở ≤ 5, mỗi lỗi có cách làm vòng được Product Owner chấp nhận.
- Testcase module P1 đã chạy ≥ 90%.
- Automation smoke hai luồng chạy xanh ít nhất một lần trên bản build cuối.

**No-Go** khi còn Blocker/Critical, hoặc một trong hai luồng không đi được từ đầu đến AR/AP.

**Mốc thời gian**

| Mốc | Thời điểm |
| --- | --- |
| Kickoff, giao việc | Thứ Sáu 04/12, 14:00 |
| Xong testcase E2E P1 (đã duyệt) | Thứ Sáu 04/12, 18:00 |
| Xong testcase module P1 (đã duyệt) | Thứ Bảy 05/12, 12:00 |
| Chạy vòng 1 toàn bộ P1, log bug | Thứ Bảy 05/12 đến Thứ Hai 07/12, 12:00 |
| Automation smoke hai luồng chạy được | Thứ Hai 07/12, 17:00 |
| Code freeze, bản build release lên TEST | Thứ Hai 07/12, 18:00 (cần dev xác nhận) |
| Retest lỗi + regression vòng 2 | Thứ Ba 08/12, 08:00–12:00 |
| Go/No-Go | Thứ Ba 08/12, 14:00 |

## Vai trò và phân công

Team giả định gồm 1 QA Lead và 4 tester (T1–T4). Thay tên thật vào cột Người. Mỗi tester sở hữu một đoạn luồng và chạy E2E cho đoạn đó, để lỗi nối giữa các module có người chịu trách nhiệm.

| Người | Vai trò | Module sở hữu | Testcase cũ tái sử dụng | E2E phụ trách |
| --- | --- | --- | --- | --- |
| Trinh | QA Lead | Duyệt testcase, triage bug, báo cáo, Go/No-Go | – | Duyệt cả hai luồng |
| T1 | Tester Sales | Partner, Inquiry, Quotation, Order | Inquiry v2, Quotation 2, Booking-Order, Partner | Đoạn đầu của cả hai luồng, tới Order Confirmed |
| T2 | Tester Ops FCL/Air | Booking, Shipment, Freight Job, Service Job, Documents | Shipment, Freight Jobs, Service Jobs (viết lại Booking confirm) | Luồng 1 từ Booking tới Job |
| T3 | Tester Ops LCL | Consol Schedule, Consol Batch, Carrier Booking, Consol, Allocation | LCL Consol Schedule, Consol Batch, Master Consol, Consol Charge (viết lại Carrier Booking) | Luồng 2 từ Batch tới Allocation |
| T4 | Tester Tài chính | AR/AP, Incidental, COB, Invoice, AP invoice, SOA smoke | AR Commercial, AP Commercial (sửa lớn) | Đoạn cuối AR/AP của cả hai luồng |
| Tự động hóa (Lead hoặc tester mạnh code nhất) | Automation | Repo beelogistics-e2e, CI, trang report | Bộ runner Excel hiện có | Smoke E2E hai luồng |

Khi một người xong sớm, Lead chuyển người đó sang hỗ trợ luồng đang chậm nhất trên báo cáo ngày.

## Lịch làm việc theo ngày

Lịch giả định team làm sáng Thứ Bảy 05/12. Nếu không, dồn vòng 1 vào Thứ Hai và cắt testcase module P2.

| Ngày | Lead (Trinh) | T1 Sales | T2 Ops FCL/Air | T3 Ops LCL | T4 Tài chính | Automation |
| --- | --- | --- | --- | --- | --- | --- |
| T6 04/12 chiều | Kickoff 14:00; duyệt E2E tới 18:00 | Viết E2E đoạn Sales; tạo dữ liệu nền: Partner, Cost | Viết lại Booking; E2E luồng 1 | Viết lại Carrier Booking; E2E luồng 2 | Viết lại lưới AR/AP (Lock/Unlock, cột mới) | Dựng khung smoke FCL trên runner |
| T7 05/12 sáng | Duyệt module P1 tới 12:00; triage bug | Sửa Order, Quotation 2 theo BR; chạy E2E đoạn Sales | Sửa Shipment (milestone, task); chạy E2E luồng 1 | Sửa Consol Batch Convert; chạy E2E luồng 2 | Sửa AR/AP; chạy AR/AP trên Job của T2, T3 | Smoke LCL |
| T2 07/12 | Triage 09:00 và 15:00; báo cáo 17:00 | Module P1 Sales | Module P1 Freight Job, Service Job | Module P1 Consol, Allocation | Module P1 Invoice, Incidental, COB | Smoke 2 luồng xanh; gắn CI; trang report |
| T3 08/12 sáng | Tổng hợp, Go/No-Go 14:00 | Retest + regression đoạn Sales | Retest + regression luồng 1 | Retest + regression luồng 2 | Retest + regression AR/AP | Chạy smoke trên bản build cuối |

## Quy trình viết và duyệt testcase

Mỗi testcase đi qua 4 bước và chỉ được chạy khi đã ở trạng thái Approved.

1. **Viết** theo cấu trúc /test-case-generation (Markdown). Các cột gồm: ID, Tiêu đề, Loại (Positive/Negative/Boundary/Workflow), Priority, Precondition, Steps, Test data, Expected result, Mã BR, Nguồn (Demo dd/mm hoặc TC cũ \<ID>). Mỗi bộ kèm phần Clarification Questions và Coverage Summary.
2. **Tự kiểm** theo checklist: mỗi bước có kết quả kiểm được trên UI; không có bước đòi đọc DB hay API; expected result theo tài liệu Bức tranh nghiệp vụ, không chép mã MSG từ BRD cũ.
3. **Peer review chéo**: T1 review T4, T2 review T3, và ngược lại. Ghi nhận xét trực tiếp vào file.
4. **Lead duyệt**: Trinh duyệt 100% E2E và lấy mẫu 20% module. Đạt thì chuyển Approved.

**Quy ước**

- ID: `E2E-FCL-xx`, `E2E-LCL-xx` cho luồng; `TC-<MODULE>-xxx` cho module (ví dụ `TC-ORD-012`).
- Priority: P1 = nằm trên đường đi của hai luồng hoặc kiểm một quy tắc BR đã thay đổi; P2 = validation, hiển thị; P3 = còn lại.
- Testcase cũ: giữ nguyên file gốc. Case tái sử dụng ghi lại ID cũ ở cột Nguồn. Case API/DB/hiệu năng chuyển sang danh sách riêng cho dev.
- Bản Excel 17 cột cho runner tự động sinh từ bản Markdown đã duyệt; không sửa tay hai nơi.

## Thực thi test và dữ liệu test

Tester chạy theo thứ tự: E2E P1 trước, module P1 sau, P2 khi còn thời gian.

1. **Trước ca**: kiểm tra bản build trên TEST (ghi số build vào file kết quả); chạy nhanh smoke đăng nhập và tạo Shipment. Smoke hỏng thì báo Lead ngay, không chạy tiếp.
2. **Chạy**: ghi kết quả mỗi case là một trong 4 giá trị: **Pass, Fail, Blocked, Not run**. Fail hoặc Blocked phải có Bug ID.
3. **Bằng chứng**: mỗi case Fail có ảnh chụp hoặc video. Mỗi case E2E Pass ghi lại số chứng từ đã tạo (Quotation, Order, Shipment, Job, Consol, Invoice).
4. **Cập nhật** file kết quả trước 12:00 và trước 17:00 hằng ngày để trang report lấy số.

**Dữ liệu test**

- Dùng chung bộ dữ liệu nền trong file "Test luồng": Partner khách SANME, hãng tàu ONE, cost Cái Mép → Southampton 20GP. T1 tạo sẵn vào sáng đầu tiên.
- Dữ liệu mỗi người tạo có tiền tố trong Remark hoặc tên: `QA-<ngày>-<T1..T4>`, để không dùng nhầm dữ liệu của người khác.
- Tài khoản: dùng tài khoản theo vai trò (Sales, Operator, Pricing, Kế toán). Mật khẩu chỉ nằm trong file `.env.test` trên máy từng người, không ghi vào testcase, bug hay chat.
- Không sửa master data dùng chung (carrier, location, charge code) khi chưa báo Lead.

## Quản lý lỗi

Mỗi lỗi có mã `QC-xx` (nối tiếp chuỗi đang dùng, ví dụ QC-18) và đi qua Lead trước khi tới dev.

| Mức độ | Định nghĩa | Ví dụ trong FMS | Thời hạn sửa mong muốn |
| --- | --- | --- | --- |
| Blocker | Chặn một trong hai luồng, không có cách làm vòng | Convert Booking không tạo được Shipment | Trong ngày |
| Critical | Sai tiền, sai dữ liệu hoặc mất dữ liệu | Quantity AR lấy từ Quotation thay vì Job; ghi đè dữ liệu người khác (QC-18) | Trước Go/No-Go |
| Major | Sai quy tắc BR nhưng có cách làm vòng | Booking không truyền Shipping type sang Shipment | Có kế hoạch sửa |
| Minor | Hiển thị, nhãn, chính tả | Nhãn "Get in" thay vì "Gate-in" | Sau release được |

**Mẫu bug** (theo file QC-18 hiện có): Tiêu đề = Module: hiện tượng; Ngày; Môi trường và số build; Vai trò đăng nhập; Mức độ; Testcase ID và mã BR; Các bước tái hiện; Kết quả thực tế; Kết quả mong đợi (trích BR); Số chứng từ liên quan; Ảnh hoặc video.

**Vòng đời**: New → Triaged (Lead xác nhận đúng lỗi, đặt mức độ) → Assigned (dev) → Fixed (ghi số build) → Retest → Closed hoặc Reopened. Lead có thể đổi thành Rejected (không phải lỗi, theo BR mới) hoặc Deferred (để sau release).

Lỗi do quy tắc chưa chốt thì không log bug. Ghi vào mục Câu hỏi còn mở của tài liệu nghiệp vụ và đánh dấu case là Blocked.

## Automation, CI và trang report

Automation đợt này chỉ phủ **smoke E2E hai luồng**, vì đây là phần lặp lại mỗi bản build. Module chi tiết chạy tay.

- **Framework**: dùng lại repo beelogistics-e2e (Playwright + TypeScript, Chromium, runner đọc Excel 17 cột). Không dựng lại từ đầu.
- **Phạm vi smoke**: `E2E-FCL-01` (Quotation → Order → Booking → Shipment → Freight Job → AR/AP Mark Billable) và `E2E-LCL-01` (Consol Batch → Convert → Consol → Job → Allocation AP). Mỗi bước kiểm số chứng từ và trạng thái.
- **Chạy tự động (CI)**: chạy mỗi đêm và mỗi khi có bản build mới lên TEST. Cần repo GitHub và runner truy cập được TEST (xem Rủi ro). Chưa có thì chạy theo lịch trên máy Lead.
- **Kết quả**: runner xuất file xlsx và bản nháp bug vào thư mục `results/<thời gian>`.

**Trang report tổng hợp** (một trang duy nhất, cập nhật 12:00 và 17:00 hằng ngày):

- Tiến độ: số case đã chạy / tổng, theo luồng, module và người.
- Chất lượng: Pass, Fail, Blocked, Not run; tỷ lệ Pass E2E so với ngưỡng 95%.
- Lỗi: số lỗi mở theo mức độ và module; lỗi Blocker/Critical liệt kê riêng.
- Automation: kết quả lần chạy smoke gần nhất theo bản build.
- Truy vết: mã BR nào đã có case Pass, mã nào chưa có case.
- Đèn Go/No-Go tính tự động từ các tiêu chí ở phần Tóm tắt.

## Nhịp báo cáo và rủi ro

**Nhịp hằng ngày**

- 09:00 – Standup 15 phút: hôm qua xong gì, hôm nay làm gì, đang bị chặn gì.
- 09:30 và 15:00 – Triage lỗi với dev: xác nhận mức độ, giao người sửa.
- 12:00 và 17:00 – Tester cập nhật file kết quả; trang report làm mới.
- 17:30 – Lead gửi tóm tắt ngày: tiến độ, lỗi chặn, đề xuất.

**Rủi ro**

| Rủi ro | Ảnh hưởng | Cách xử lý |
| --- | --- | --- |
| Chỉ còn 2,5 ngày làm việc | Không chạy hết module | Ưu tiên E2E P1; cắt P3 trước, rồi P2 |
| Quy tắc chưa chốt (Split/Merge, Reassign, auto-save) | Case Blocked, tranh cãi bug | Lead xin chốt trước 12:00 Thứ Bảy |
| Dev còn đang sửa binding và Service Job | Bản build đổi liên tục | Ghi số build mọi kết quả; regression vòng 2 trên bản cuối |
| CI không truy cập được TEST từ bên ngoài | Không chạy tự động được | Chạy theo lịch trên máy nội bộ |
| Dữ liệu test dùng chung bị sửa | Kết quả sai | Tiền tố QA theo người; không sửa master data |
| Testcase cũ còn expected result theo BRD cũ | Log bug sai | Chỉ chạy case đã Approved theo BR mới |

## Nhật ký quyết định

Mỗi quyết định về kế hoạch, phạm vi hoặc quy tắc nghiệp vụ được ghi một dòng ngay khi chốt: ngày, nội dung, người quyết định và nguồn. Mã BR tra trong tài liệu Bức tranh nghiệp vụ.

| Ngày | Quyết định | Người quyết định | Nguồn |
| --- | --- | --- | --- |
| 23/11/2026 | Cancel hoặc Reject Order (chưa có Shipment) thì Booking confirm bị Cancel; Cancel Booking confirm thì Order chuyển Rejected (BR-ORD-04) | Xuân Nguyễn | Chat 23/11, Trinh chuyển lại 04/12 |
| 23/11/2026 | Booking confirm không có Reject, chỉ Cancel; muốn đổi chuyến thì Revise (BR-BKG-05) | Xuân Nguyễn | Chat 23/11 |
| 23/11/2026 | Customer portal chỉ có Cancel Order; nội bộ chọn Cancel (khách hủy) hoặc Reject (không lấy được chỗ, không nhận hàng) (BR-ORD-06) | Xuân Nguyễn | Chat 23/11 |
| 23/11/2026 | Split: Cancel một BC con không ảnh hưởng BC còn lại và Order; Cancel/Reject Order thì hủy mọi BC con; BC active cuối cùng bị Cancel thì Order tự Rejected (BR-BKG-06) | Xuân Nguyễn | Chat 23/11 |
| 23/11/2026 | Merge: Cancel BC Merge thì mọi Order gốc chuyển Rejected (BR-BKG-07) | Xuân Nguyễn | Chat 23/11 |
| 04/12/2026 | Split/Merge nằm trong phạm vi release 08/12 | Trinh | Thread QA release |
| 04/12/2026 | Không còn chức năng Reassign Order; bỏ 28 TC Reassign (BR-ORD-07) | Trinh | Thread QA release |
| 04/12/2026 | Tạm gác test API/DB/hiệu năng (khoảng 280 case), không chạy đợt này | Trinh | Thread QA release |
| 04/12/2026 | Sau khi Merge, BC gốc không còn tồn tại; Cancel/Reject một Order gốc thì BC Merge bị Cancel và các Order gốc còn lại bị Reject | Trinh | Thread QA release và sơ đồ 04/12 |
| 04/12/2026 | Cancel Consol Batch (kể cả đã Split/Merge) chỉ hủy tại Batch, không hủy dây chuyền (BR-CSL-07) | Trinh | Thread QA release |
| 04/12/2026 | (Thay bởi quyết định 04/12 15:40) Receive Order tự tạo Booking confirm ở Confirmed; Order không có bước Confirm riêng (BR-BKG-01) | Trinh | Sơ đồ 04/12 |
| 04/12/2026 | Receive Order không tự tạo Booking confirm; Ops nhấn Create để tạo BC (BR-BKG-01, thay quyết định trước cùng ngày) | Trinh | Thread smoke E2E, 04/12 15:40 |
| 04/12/2026 | Lưới AR/AP không có Lock/Unlock; thay bằng Mark Billable (BR-ARAP-05) | Trinh | Thread smoke E2E, 04/12 15:40 |
| 04/12/2026 | Smoke E2E chỉ chạy trên máy Trinh; CI GitHub chỉ chạy typecheck. Bước Costing của smoke dùng tài khoản test1 | Trinh | Thẻ quyết định và thread smoke E2E, 04/12 |
| 04/12/2026 | Booking confirm tạo bằng Create ra ở Draft; nhấn Confirm thì Booking confirm và Order cùng chuyển Confirmed (BR-BKG-01) | Trinh | Thread smoke E2E, 04/12 15:58 |
| 04/12/2026 | Môi trường TEST vào được từ bên ngoài, nên CI chạy trên GitHub Actions | Trinh | Thread QA release |
| 04/12/2026 | CI dùng repo private mới trinhlam9727/beelogistics-e2e, chạy hằng đêm 02:00 và mỗi lần push; mật khẩu chỉ nằm trong GitHub Secrets | Trinh | Thẻ quyết định 04/12 |
| 04/12/2026 | Bộ testcase cũ chỉ dùng tham khảo; dùng Inquiry v2 và Quotation 2; viết lại Booking Confirm và Carrier Booking | Trinh, Claude đề xuất | Bản đánh giá testcase cũ |
| 04/12/2026 | Smoke E2E được tạo dữ liệu thật trên TEST mỗi lần chạy, dữ liệu gắn tiền tố AUTO\_SMOKE; dựng và chạy thử trên máy Trinh | Trinh | Thẻ quyết định 04/12 |
| 04/12/2026 | Tài liệu QA có bản Markdown trong thư mục project và repo (docs/qa-release-0812), cập nhật mỗi khi tài liệu đổi | Trinh | Thread QA release |
| 04/12/2026 | Kế hoạch: rà soát bug trên Jira board COR (raise đúng, đủ; fix đúng, đủ) và đối chiếu với 10 bug smoke; chỉ đọc Jira, mọi chuyển trạng thái, comment hay raise mới phải hỏi Trinh trước. Kết quả: tài liệu Rà soát bug Jira COR 04/12 | Trinh | Thread Kiểm tra lỗi trên Jira |
| 04/12/2026 | Không cập nhật Jira từ kết quả rà soát (không raise 8 bug smoke, không Reopen COR-270, COR-271, COR-185); team tự cập nhật Jira dựa trên báo cáo rà soát | Trinh | Thẻ quyết định 04/12, thread Kiểm tra lỗi trên Jira |
| 04/12/2026 | Kiểm chuyển trạng thái Task/Event, Job, Shipment, Consol chỉ trên dữ liệu smoke/AUTO\_; cho hủy Shipment smoke SHP\_2612\_0030 để kiểm Cancel. Trong automation, bước không đảo lại được (Close Consol, Cancel Shipment) chỉ chạy khi truyền mã dùng một lần. Kết quả: ma trận chuyển trạng thái, BUG-STS-01..08 | Trinh | Thẻ quyết định 04/12, thread Kiểm tra chuyển trạng thái |
| 04/12/2026 | Kiểm tính đúng chi phí theo 4 sample (C00001193, C00001224, C00001240, C00001266) trên TEST, dữ liệu tiền tố AUTO\_COST, chạy trên máy Trinh. Kỳ vọng phân bổ By CBM của smoke LCL sửa thành 1.198,30 / 2.056,70 USD (số cũ 1.204,23 / 2.050,77 không đúng tỷ lệ CBM), chờ Trinh duyệt qua PR #3. Kết quả: chi-phi-ket-qua-20261204.md, NEW-COST-01..09 | Trinh giao việc; Claude đề xuất sửa kỳ vọng | Thread Kiểm tra lại tính đúng của chi phí |
| 05/12/2026 | Kế hoạch 05–08/12: chia 5 vai A1 Smoke/Automation, A2 Jira retest, A3 Chuyển trạng thái, A4 Chi phí AR/AP, A5 Air + Split/Merge; mỗi vai = 1 member + 1 agent Claude; Claude điều phối, báo cáo 12:00/17:00, tổng hợp 17:30. Chi tiết ở tab Phân công team 05–08/12. Tên member chờ Trinh điền. | Trinh giao việc; Claude đề xuất phân vai | Thread Lập plan test và phân công team, 05/12 |
| 05/12/2026 | Chốt kỳ vọng phân bổ chi phí Consol By CBM cho smoke LCL C00001224: phần Job = tổng × CBM Job / tổng CBM (theo thể tích, không nhân số kiện). 3.255 USD trên 20,8 / 35,7 CBM (tổng 56,5) → FGL 1.198,30 / Danavi 2.056,70 USD, cộng lại đúng 3.255,00. Thay số cũ 1.204,23 / 2.050,77. W/M (dùng cho phí AR, không dùng để phân bổ) = max(CBM, KG/1.000) = 20,8 và 35,7. App hiện ra 1.246,02 / 2.008,98 vẫn là lỗi BUG-SMOKE-15 | Claude (Trinh ủy quyền 05/12) | Tin nhắn Trinh 05/12 11:38; PR #3; chi-phi-ky-vong.md |
| 05/12/2026 | Hủy Shipment không hủy Job; Job được tách khỏi Shipment, giữ trạng thái (giả định, cần BA xác nhận; BUG-STS-08 giữ) | Claude (Trinh ủy quyền 05/12) | Hộp thoại Cancel Shipment của app; BR-ORD-04 |
| 05/12/2026 | Event đặt COMPLETED bắt buộc có Event date; về NEW thì xóa ngày (giả định, cần BA xác nhận; BUG-STS-05 lên Trung bình) | Claude (Trinh ủy quyền 05/12) | Bức tranh nghiệp vụ: milestone xanh khi có actual |
| 05/12/2026 | Job Close/Reopen/Cancel nằm trong release 08/12; thiếu là lỗi BUG-STS-04 (cần BA/PO xác nhận phạm vi) | Claude (Trinh ủy quyền 05/12) | Bảng vòng đời Job, Bức tranh nghiệp vụ |
| 05/12/2026 | Consol chỉ Close từ LOCKED (Draft → Lock → Close); app Close từ DRAFT là lỗi BUG-STS-01 | Claude (Trinh ủy quyền 05/12) | BR-CSL-03 (demo 06/11) |
| 05/12/2026 | Không nhờ dev mở Inquiry Air và thêm sân bay USCMH. A5 tự mở đường Air: làm Cargo Acceptance cho Inquiry Air trước khi Accept (INQUIRY\_NOT\_READY là do thiếu bước này), dùng sân bay USIND có sẵn trên TEST thay USCMH cho sample C00001266; số kỳ vọng không đổi vì cước tính theo Chargeable weight. | Trinh yêu cầu đổi hướng; Claude đề xuất cách thay | Thread Lập plan test và phân công team, 05/12 11:37 |
| 05/12/2026 | Không có member riêng: cả 5 vai do agent Claude đảm nhận, Trinh là Lead. A2 = thread Kiểm tra lỗi đã raise và fix trên Jira; A3 = thread Kiểm tra chuyển trạng thái; A4 = thread Kiểm tra lại tính đúng của chi phí; A1 và A5 mở thread mới. 4 câu trạng thái, ghi đè 2 file status, kỳ vọng phân bổ PR 3 do Claude chốt theo ủy quyền. | Trinh | Project chat 05/12 11:38 và 12:20 |
| 05/12/2026 | COR-268: khi đổi Currency ở Order, các số tiền phải quy đổi theo tỷ giá và đổi cả đơn vị hiển thị. Được test bằng Order AUTO\_ (có lưu dữ liệu trên TEST). | Trinh | Tin nhắn 05/12, thread Kiểm tra lỗi trên Jira |
| 05/12/2026 | A1 chạy smoke FCL và LCL tuần tự (--workers=1): chạy song song thì LCL hỏng ở bước tạo Inquiry (thiếu Origin/Destination), chạy riêng thì qua. Kết quả retest smoke ghi ở docs/bugs/2026-12-05-smoke-e2e-retest.md vì thư mục results/ không vào Git. Retest 05/12: BUG-SMOKE-11 đã sửa, BUG-SMOKE-15 còn. | Claude (A1) | Thread A1 Smoke, lượt chạy 05/12 12:21–12:31 |
| 05/12/2026 | Order tạo từ báo giá thì ô Currency bị khoá (theo currency của báo giá): đúng thiết kế, không phải bug. | Trinh | Tin nhắn 05/12, thread Kiểm tra lỗi trên Jira |
| 05/12/2026 | Thêm rule Cargo Acceptance cho Air trên TEST: "AUTO\_A5 Air hàng nguy hiểm" (Service Air Freight, Validation, COMMODITY\_TYPE = DG → RISK\_REVIEW, Active 01–31/12/2026). Lý do: 4 rule cũ chỉ cho Sea nên Inquiry Air không có kết quả đánh giá, nút Accept khoá (INQUIRY\_NOT\_READY). Tắt được bằng Inactive sau đợt test. | Trinh (thẻ quyết định); Claude A5 đề xuất | Thread A5 Air và Split/Merge, 05/12 12:30 |
| 05/12/2026 | A5 test Split/Merge trên các BC AUTO\_SMOKE còn dư chưa có Shipment (ví dụ BC\_2612\_0029 → BC\_2612\_0042/0043) thay vì tạo chuỗi Order mới cho mỗi case, để kịp hạn. | Claude (A5) | Thread A5 Air và Split/Merge, 05/12 |
| 05/12/2026 | Sau Split Booking confirm, cả hai BC con về Draft và phải Confirm lại từng cái: đúng nghiệp vụ (không phải lỗi). | Trinh | Trả lời câu hỏi A5 qua project chat 05/12 13:01 |
| 05/12/2026 | Hủy BC cuối cùng còn hiệu lực của một Order đã Split thì Order về thẳng Draft, không qua Rejected: đúng nghiệp vụ. Thay cách hiểu cũ "tự Rejected" trong BR-BKG-06. | Trinh | Trả lời câu hỏi A5 qua project chat 05/12 13:01 |
| 05/12/2026 | Quotation Air Q-2612-0058 giữ đúng giá sample C00001266 (margin 1,5% dưới mức tối thiểu 15%); Trinh duyệt margin bằng tài khoản có quyền, A5 không nâng giá để né duyệt. | Trinh | Thẻ quyết định trong thread A5, 05/12 13:08 |
| 05/12/2026 | Merge: hủy 1 Order nguồn thì BC Merge Cancelled và Order nguồn còn lại về Draft (không Rejected), giống rule Split. Thay cho sơ đồ 04/12 (Order 003 Rejected). | Trinh | Thẻ quyết định thread A5, 05/12 13:31 (TC\_A5\_MRG\_003 trên TEST) |
| 05/12/2026 | Mở rộng phạm vi: test cả các module và chức năng ngoài hai luồng ưu tiên (trước đó Planning, Rate & Cost, Tariff, Reviewing, Commission, Communication & Log, Document-Config, LEAD nằm ngoài release). Vai A6 lập danh sách toàn bộ module trên TEST và plan phủ; module chưa có vai được chia thành vai A7 trở đi. | Trinh | Thread Lập plan test và phân công team, 05/12 13:42 |
| 05/12/2026 | Thêm vai A6: viết plan test toàn diện và rà soát toàn bộ FMS trên TEST. "PN" được hiểu là phần mềm FMS trên TEST (không chỉ Partner). Hạn việc 7a (danh sách module + plan phủ) dời lên 15:00 05/12. | Trinh giao việc và hạn; Claude A6 hiểu nghĩa PN | Thread A6, 05/12 13:36 và 13:44 |
| 05/12/2026 | Ưu tiên test theo menu thực tế 117 mục: P1 = 8 nhóm trên hai luồng (Booking, Freight, Billing AR/AP, Shipment, Service Job, Inquiry/Quotation, Partner, Approval); P2 smoke; P3 để sau release (Lead, Tariff, Commission, SOA, Payment\*, Case, OCR, Activity). Trinh duyệt 05/12 17:17. | Claude A6 đề xuất | Tab Plan test toàn diện (A6) |
| 05/12/2026 | Thêm 3 vai module P1 theo inventory A6: A7 Booking (Order, Booking confirm, Carrier Booking), A8 Freight/Shipment (Shipment, Freight Job, Service Job, Consol), A9 Sales/Partner/Approval. A6 giữ smoke P2 và ma trận phủ. P3 (Lead, Tariff, Commission, SOA, Payment, Case, OCR, Activity) không chạy đợt này. Invoicing/Receipt chờ Trinh chốt có trong release không. | Claude điều phối, theo đề xuất A6 | Tab Plan test toàn diện (A6), 05/12 13:47 |
| 05/12/2026 | Invoicing và Receipt nằm trong release 08/12, gộp vào vai A4 (chi phí AR/AP), hạn 17:00 07/12. | Trinh | Thẻ quyết định trong thread Lập plan test, 05/12 13:49 |
| 05/12/2026 | Bỏ lịch báo cáo cố định (12:00, 17:00, tổng hợp 17:30). Mỗi vai xong việc nào báo ngay việc đó; Claude cập nhật bảng theo dõi và báo Trinh liền. | Trinh | Project chat 05/12 13:51 |
| 05/12/2026 | Approval Management release 08/12 chỉ có 2 loại yêu cầu duyệt: margin Quotation và phí Incidental (không có Document unlock, Tariff) | Trinh | Thread A9, trả lời câu hỏi làm rõ 14:08 |
| 05/12/2026 | Sales Manager không tự duyệt Quotation của chính mình, yêu cầu chuyển lên cấp duyệt kế tiếp. Trinh chốt 05/12 16:03 (nguyên tắc tách quyền), kiểm bằng TC\_APR\_016 | Trinh (duyệt đề xuất của Claude) | Thread A9, 14:08 |
| 05/12/2026 | Khi case cần duyệt trên TEST, A9 gửi mã chứng từ và lý do cho Trinh để Trinh duyệt (không tự chọn người duyệt) | Trinh | Thread A9, 14:08 |
| 05/12/2026 | Approval Management test theo màn thật trên TEST: yêu cầu Tariff, Commission, Job Charges; duyệt margin Quotation test trên màn Quotation (màn Approval không có loại margin). Thay quyết định 14:08 chỉ gồm margin + Incidental. | Trinh (thẻ quyết định) | Thread A9, 16:10 |
| 05/12/2026 | A8 Consol: tự tạo dữ liệu riêng AUTO\_A8 (ORD\_2612\_0051/0052 → BATCH\_2612\_0015/0016 → CSL\_2612\_0021) thay vì dùng Batch/Consol của A1, A4, A5. Không tạo được Carrier Booking riêng (bắt buộc đính kèm file), nên mượn tạm CBN\_2611\_0024 (dữ liệu tháng 11) để thử gắn CB vào Consol rồi Detach trả lại. | Claude (A8) | Thread A8, 17:30 |
| 05/12/2026 | TC\_CSL\_001–003 ghi là không áp dụng, chờ BA: Consol Schedule trên TEST không có ETD/ETA (chỉ lịch lặp + transit time). TC\_CSL\_022/023 ghi Blocked vì Consol Batch không có Cancel (BUG-A8-11). Giả định, BA xác nhận. | Claude (A8) | Thread A8, 17:45; PR 9 |
| 05/12/2026 16:51 | Cargo Acceptance – Manual Reviewing Inquiry: rule có outcome RISK\_REVIEW phải mặc định hiển thị Risk Review (không phải Pass). Hành vi hiện tại trên TEST (mặc định Pass) ghi là BUG-AIR-02 Major; TC\_A5\_AIR\_003 = Fail. | Trinh | Trả lời câu hỏi của A5 trong project chat 05/12 |
| 05/12/2026 16:52 | Cancel Consol Batch thuộc release 08/12. TEST chưa có chức năng này → BUG-CSL-01 Major; TC\_A5\_CSL\_001/002 = Fail (trước là Blocked). | Trinh | Trả lời câu hỏi của A5 và vai Freight trong project chat 05/12 |
| 05/12/2026 | Cancel Consol Batch thuộc release 08/12 (BUG-A8-11 giữ High). Job không cần cờ "hàng chỉ định" (TC\_JOB\_002 không áp dụng). Shipment không cần cargo summary (Trinh ghi "không?", BUG-A8-05 rút lại, BA xác nhận lại). | Trinh | Project chat 16:52; PR 9 |
| 05/12 | Quotation: Send to Customer và Mark as Sent không tạo version mới; chỉ Request Adjustment tạo version. TC\_QUO\_010/011 chuyển Pass | Trinh | Thread A9, 05/12 16:52 |
| 05/12 | Quotation: Requote cũng tạo version mới (bổ sung case) | Trinh | Thread A9, 05/12 16:53 |
| 05/12 | Quotation: phản hồi "Recheck" đã bỏ khỏi thiết kế; chỉ còn Accept / Request Adjustment / Reject. TC\_QUO\_014 không áp dụng | Trinh | Thread A9, 05/12 16:53 |
| 05/12/2026 | Document Management (Document Workspace, Pending Document Approval, Unlock Request Approval, Transfer Ownership) thuộc release 08/12, nâng từ P2 lên P1, vai A10 test chức năng (thread Test module Document). Phân mức P1/P2/P3 trong plan A6 được duyệt. | Trinh | Thread A6, 05/12 17:17 |
| 05/12/2026 | Document Workspace và các màn duyệt tài liệu thuộc release 08/12; phân mức P1/P2/P3 của A6 được duyệt. Thêm vai A10 Document (\~40 case P1 từ bộ Document cũ, hạn 17:00 07/12); Document bỏ khỏi smoke P2 của A6. | Trinh (phạm vi, P1/P2/P3); Claude đề xuất vai A10 | Thread Viết plan test toàn diện FMS (A6), 05/12 17:17 |
| 05/12 | Quotation: Requote chỉ có khi khách báo Reject và user ghi nhận trên quotation đã gửi; Requote tạo version mới (TC\_QUO\_015). TEST hiện đóng LOST, không có Requote → BUG-QUO-07 | Trinh | Thread A9, 05/12 17:18 |
| 05/12/2026 | A7: chỉnh kỳ vọng TC\_ORD\_006/007/008/010, TC\_BKG\_010/011/012 theo quy tắc Trinh đã chốt (bảng trong ket-qua-A7-booking.md) | Claude (A7), theo quy tắc Trinh đã chốt | Sơ đồ Order 04/12; Trinh 04/12 15:40; Trinh 05/12 13:31; PR 8 |
| 05/12/2026 | A7: TC\_BKG\_007..014 không chạy lại, dẫn kết quả A5 | Claude (A7) | Tab Phân công team 05–08/12; PR 8 |
| 05/12/2026 | A7: TC\_ORD\_002/004/005, 015/016 ghi Blocked vì chỉ có test1, không có user Operator thứ 2 và tài khoản Customer portal | Claude (A7) | Thực tế TEST; PR 8 |
| 05/12/2026 | A7: không tự gắn file giả bằng script vào Carrier Booking; Trinh gắn file thật, CBK\_001/004 Pass (CBN\_2612\_0004) | Claude (A7); Trinh gắn file 17:16 | Chế độ auto chặn; PR 8 |
| 05/12/2026 | Lỗi xảy ra lúc TEST sập 13:52–15:20 không ghi bug | Trinh | Trinh 05/12 13:38; PR 8 |
| 07/12/2026 | Tariff: điều tra lỗi Tariff Draft không Active trên TEST bằng dữ liệu AUTO\_ riêng (AUTO\_TRF\_ACT01 giữ Draft làm bằng chứng; AUTO\_TRF\_ACT02 Submit → Activate được, sau đó Deactivate để không lọt vào Suggest Rate). Ghi BUG-TRF-01..03 vào log bug, luồng duyệt Tariff đưa sang câu hỏi BA. | Claude (theo yêu cầu Trinh) | Thread "Kiểm tra module Tariff" |
| 07/12/2026 | Quotation và Inquiry chuyển WON khi Shipment đầu tiên được tạo từ Order của Quotation (không phải khi tạo Order như spec A04 §6.10 cũ). Testcase TC\_QB\_078–080 cần sửa theo mốc này. | Trinh | Thread "Đề xuất mapping stage Inquiry và Quotation" |
| 07/12/2026 | Đề xuất bảng mapping Inquiry stage/status theo sự kiện Quotation (dùng mã có sẵn trong master, thêm stage Closed), quy tắc nhiều Quotation một Inquiry. Trạng thái: đề xuất, chờ BA trả lời BA-01..07. Ghi BUG-IQ-01..05 (Inquiry kẹt Reviewing/PRICING, Quotation không WON khi có Shipment). Dữ liệu tạo thử: Q-2612-0068 từ INQ-2612-0021. | Claude (theo yêu cầu Trinh) | Doc "FMS – Mapping stage Inquiry ↔ Quotation (07/12)" |
| 07/12/2026 | Inquiry có 3 lớp Inquiry status / Stage / Status chi tiết theo file inquiry status.xlsx; không có stage Closed (WON dưới Negotiation, LOST dưới Quoting hoặc Negotiation); PRICING là Inquiry status hợp lệ với stage Pricing Preparation; Cancel Inquiry trong phạm vi (từ NEW/REVIEWING/PRICING/QUOTING), Lost chỉ từ QUOTED hoặc NEGOTIATING, Delete chỉ NEW. Doc mapping cập nhật theo đó: BUG-IQ-01 viết lại, thêm BUG-IQ-06 (master thiếu CANCELLED/FAIL), đóng BA-02/03/07, mở BA-08..10. | Trinh | File inquiry status.xlsx của Trinh; doc "FMS – Mapping stage Inquiry ↔ Quotation (07/12)" |
| 07/12/2026 | Kế hoạch xử lý 41 góp ý điều chỉnh (Tariff 8, Lead 9, Partner 14, Inquiry 10), chỉ dựa trên các mục Trinh note, không map bug log (Trinh 07/12 12:08): làm trước mục chặn luồng và sai logic, sau đó thông báo/UX. P0 (4 mục: Tariff Draft không Active/không lưu được, Inquiry–Quotation không đổi trạng thái/WON) vào M0 trước release 08/12 hoặc hotfix ≤ 11/12; P1 (12) sprint 1 sau release; P2 (14) sprint 2; P3 (11) backlog. Ngày sprint là giả định, chưa có năng lực dev; thông báo lỗi khi thiếu thông tin làm 1 lần ở component chung. Đề xuất do Claude lập, chờ Trinh/PM duyệt. | Trinh yêu cầu (đề xuất Claude) | Thread "Ưu tiên và lên lịch các góp ý điều chỉnh"; file fms-qa/feedback-priority/uu-tien-gop-y-FMS-0712.xlsx |
| 07/12/2026 | Test Receipt/VAT Invoice/Payment Proposal/Voucher (63 TC, chú trọng mix currency) chỉ chạy trên form, không lưu/Issue/Post/Sync; bước không đảo ngược chờ Trinh duyệt. Payment Voucher và Payment Proposal Search đang 'Coming soon' trên TEST nên ghi Blocked, chờ Trinh chốt có trong release 08/12 không (Q-PAY-01). | Claude (đề xuất, chờ Trinh) | Thread 'Viết và chạy testcase Receipt, Voucher, VAT Invoice, Payment Proposal'; fms-qa/billing-0712/ |
| 07/12/2026 | Phiếu thu ngoại tệ lấy tỷ giá Selling của ngày Value date (theo mô tả). App đang đúng; TC\_RCP\_015 Pass, Q-RCV-01 đóng. | Trinh | Thread 'Viết và chạy testcase Receipt, Voucher, VAT Invoice, Payment Proposal', tin nhắn 18:09 |
| 07/12/2026 | Khách trả VND cho hóa đơn USD (và ngược lại): quy đổi theo tỷ giá Selling của ngày Value date. Cách xử lý phần chênh với tỷ giá hóa đơn chưa chốt. | Trinh | Thread 'Viết và chạy testcase Receipt, Voucher, VAT Invoice, Payment Proposal', tin nhắn 18:10 |
| 07/12/2026 | Seller mặc định trên VAT invoice là Vạn Hải: chấp nhận trên TEST (đối tác có thể vừa là khách hàng vừa là nhà cung cấp). TC\_VAT\_007 Pass; trên PROD cần kiểm Seller là pháp nhân phát hành của chi nhánh. | Trinh | Thread 'Viết và chạy testcase Receipt, Voucher, VAT Invoice, Payment Proposal', tin nhắn 18:10 |
| 07/12/2026 | Ngày hóa đơn VAT không được trước ngày AR invoice. App có chặn nhưng không báo lý do → BUG-VAT-03 (Thấp). | Trinh | Thread 'Viết và chạy testcase Receipt, Voucher, VAT Invoice, Payment Proposal', tin nhắn 18:11 |
| 07/12/2026 | Payment Voucher (Search + Create) và Payment Proposal Search chưa có chức năng → ngoài release 08/12. Create payment request từ SOA vẫn test. | Trinh | Thread 'Viết và chạy testcase Receipt, Voucher, VAT Invoice, Payment Proposal', tin nhắn 18:11 |
| 07/12/2026 | Receipt: FMS hiện không phát sinh bút toán và không Post GL. BUG-RCV-04 loại khỏi log bug; TC\_RECEIPT\_019 (gộp 056) chuyển Ngoài phạm vi. Cho phép lưu và Issue & Post phiếu thu AUTO trên TEST khi chạy lại TC\_RECEIPT (chỉ Receipt, không VAT). | Trinh | Project chat 21:09–21:10 và thẻ quyết định trong thread Receipt |
| 07/12/2026 | Plan dựng automation test FMS (đề xuất, chờ Trinh duyệt): dữ liệu điều khiển tối đa (kịch bản 1 dòng/sample, luồng JSON, ma trận trạng thái và quyền, smoke tự dò menu 117 màn), code chỉ cho hành động nghiệp vụ và bộ tính kỳ vọng; 5 giai đoạn 08/12/2026–09/01/2027 (GĐ0 release, GĐ1 nền động, GĐ2 luồng P1, GĐ3 Billing, GĐ4 chạy đêm + dashboard); \~21–27 ngày công automation; chạy trên máy Trinh, GitHub chỉ typecheck + test đơn vị; API test vẫn hoãn. | Claude đề xuất theo yêu cầu của Trinh ("lên plan dựng automation test", "động hết sức có thể") | Doc "Kế hoạch dựng Automation Test FMS" (07/12) |
| 07/12/2026 | Plan dựng automation được duyệt; chi tiết hóa 29 việc GĐ0–GĐ4 (23,5 ngày công) và quy trình 9 bước lên testcase: TC viết và Trinh duyệt trước khi tự động hoá; bộ có sẵn (Receipt, VAT, Document) được rà và gắn \[Auto\], không viết bộ song song. | Trinh ("ok, vậy lên tiếp chi tiết cho các giai đoạn", "plan step by step để lên testcase luôn") | Doc "Kế hoạch dựng Automation Test FMS", tab Chi tiết giai đoạn |
| 07/12/2026 | Automation GĐ1: chưa có tài khoản automation riêng thì dùng tạm sale01, test1, operator01. Plan automation được commit vào repo docs/automation-plan/ (PR 13). | Trinh ("oke, commit giúp tôi") | Thread "Lên plan dựng automation test FMS"; PR 13 |
| 07/12/2026 | Quotation: dòng ngoại tệ trong Costing và Pricing Prepare quy đổi theo Selling rate của master tại ngày lập, lưu cố định trên dòng (giống Receipt). Testcase mix currency lấy Selling rate làm kỳ vọng. | Trinh | Thread 'Xác định phạm vi test Quotation và mix currency', thẻ quyết định 23:19 |
| 07/12 | Gom đầu vào automation vào tab "Đầu vào automation" của doc kế hoạch và trả lời Trinh (luồng LCL, Billing, trạng thái). Đề xuất: Air chuẩn C00001266, làm tròn quy đổi từng dòng (VND đồng, USD 0,01), quét menu bằng test1 ở GĐ1. Chờ Trinh chốt: vị trí Carrier Booking trong luồng LCL, sample thêm, chênh lệch tỷ giá, 3 điểm BA. | Claude đề xuất, chờ Trinh | Thread kế hoạch automation, https://claude.ai/artifact/KvydfuUGRK6hbiuGU9rLXX |
| 07/12 | Cancel Shipment tách (detach) các Job ra, không hủy Job; Job đã tách có thể add vào Shipment khác. Chuyển từ giả định (05/12) thành quy tắc chốt; BUG-STS-08 vẫn giữ vì app đang để Job còn gắn. | Trinh | Thread kế hoạch automation, tin nhắn 07/12 23:25 |
| 07/12 | Event COMPLETED không bắt buộc Event date (BUG-STS-05 chuyển sang Đã loại). Job Close/Reopen/Cancel có trong release (BUG-STS-04 giữ, hết chờ BA). | Trinh | Thread kế hoạch automation, tin nhắn 07/12 23:26 |
| 07/12 | Chênh lệch tỷ giá khi thu chéo tiền: cho override tỷ giá Value date, mặc định khóa, chỉ Accountant sửa, bắt buộc lý do, chỉ ở Draft, chặn lệch quá ±2% so với Selling, ghi audit log. Oracle automation kiểm theo quy tắc này. | Trinh | Thread kế hoạch automation, 07/12 23:29 |
| 07/12/2026 | Receipt – sửa tay Value date rate (Q-RCV-02 chốt): mặc định khóa; chỉ Accountant sửa, bắt buộc lý do, chỉ ở Draft, chặn lệch quá ±2% so với Selling, ghi audit log. TC\_RECEIPT\_068 tách thành 068, 080–082. Xử lý chênh lệch tỷ giá (Q-RCV-03) vẫn chưa chốt. | Trinh | Thread kế hoạch automation, 07/12 23:28 |
| 08/12 | Đưa testcase đã Pass vào automation theo đợt: Đợt A (140 TC chỉ đọc, \~5,5 ngày) làm song song GĐ3–GĐ4, giữ mốc 09/01; 473 TC còn lại làm sau 09/01. Bảng kê 630 TC: docs/automation-plan/04-tc-da-pass-dua-vao-automation.xlsx. | Trinh | Thẻ quyết định 08/12 00:14, thread kế hoạch automation |
| 08/12/2026 | Dựng giao diện QA Workbench theo hướng mở rộng server.ts (Excel/JSON trong git là nguồn chính, không dùng Xray hay Zephyr): tạo và sửa TC keyword, Test suite, Test plan, nút Run, trang kết quả. Làm trước 09/01, chia 3 phần (Suite/Plan, form TC, Run/kết quả); server chỉ mở ở 127.0.0.1 | Trinh | Thread kế hoạch automation, 08/12 00:17 |
| 08/12/2026 | QA Workbench phần 2 (form TC keyword ghi Excel) và phần 3 (nút Run theo suite/plan, trang kết quả từ results.json) làm ngay, không chờ lịch 10–17/12; giao trong PR 18, đã merge. Chưa nghiệm thu trên máy Trinh và chưa chạy với TEST. | Trinh ("làm luôn") | Thread kế hoạch automation, 08/12; PR 18 |
| 08/12/2026 | Nút Run của Workbench không tự bật ALLOW\_IRREVERSIBLE; bước không đảo ngược chỉ chạy khi người chạy tự đặt biến trên máy. Mỗi lần chỉ một lượt chạy. | Claude đề xuất theo quy tắc sẵn có của Trinh | PR 18; docs/automation-plan/05-qa-workbench.md |
| 08/12/2026 | Đề xuất cập nhật kế hoạch Workbench và Đợt A (chờ Trinh duyệt): thứ tự 10 việc, thêm W.4 nghiệm thu Workbench trên máy Trinh, W.5 sửa 12 điểm lệch nhất quán K1–K12, việc 0.4 chặn bước không đảo ngược; còn 6 quyết định chờ Trinh chốt (nguồn chính file Tariff/P2, dọn file trùng Partner Search, một file Excel một suite, ghi module/suiteId/planId vào results.json, chặn Issue AR Invoice, phạm vi ghi đè Excel). | Claude đề xuất, chờ Trinh duyệt | Doc Kế hoạch dựng Automation Test FMS, tab "Đề xuất cập nhật 08/12" |
| 08/12/2026 | QA Workbench đi theo hướng lấy người dùng nghiệp vụ (không có kiến thức IT) làm trọng tâm: testcase, test suite, test plan phân theo Module › Submodule theo cách chia của Trinh (ví dụ Inquiry và Quotation tách riêng); chọn module thì chỉ hiện nhãn/màn hình của module đó; cấu trúc testcase giữ bộ 16 cột chuẩn của Trinh (TestcaseID, Function, Coverage Category, Case, Summary, Role, Severity, Priority, Requirement Ref, Precondition, Test Steps, Input Data, Expected Results, Status, Note, BugID). Cột STT: Claude đề xuất giữ làm cột số thứ tự tự sinh, chờ Trinh xác nhận. | Trinh | Thread kế hoạch automation, 08/12 01:13–01:16 |
| 08/12/2026 | Chốt kế hoạch điều chỉnh Workbench cho người dùng nghiệp vụ (file 07): mỗi submodule một file Excel, module không có submodule thì một file; giữ cột STT tự đánh số; 12 module, 30 file Excel (Partner, Shipment, Service Job, Approval, Dashboard không có submodule; Billing 5 submodule); thứ tự Partner → Quotation, Inquiry → Billing Receipt, Invoice → Booking, Shipment, Freight → còn lại; thí điểm từ 21/12 với một QA chưa làm automation (tên chờ Trinh chọn); giữ mốc 09/01, lùi sau 09/01: Tariff (3.5), dashboard (4.3) chỉ giữ bản hiện có, Đợt A chỉ làm Quotation và Inquiry (120 TC), 20 TC còn lại để QA mới viết qua Workbench. | Trinh ("Ok" theo đề xuất của Claude) | Thread kế hoạch automation, 08/12 01:19–01:26; docs/automation-plan/07-dieu-chinh-workbench-nguoi-dung-nghiep-vu.md |
| 08/12/2026 | Nghiệm thu GĐ0 (0.1–0.3): automation smoke chạy đúng; E2E-FCL-01 và E2E-LCL-01 đỏ ở bước 4 Costing do lỗi app BUG-QUO-05 (lưới Buying Rate tự xóa giá trị đang nhập, Cao), đưa vào Go/No-Go như lỗi chặn luồng chính. Lỗi Cargo 368 ở bước 3 là lỗi script, sửa ở PR 25. | Claude đề xuất; bằng chứng Trinh kiểm trên TEST | Thread kế hoạch automation, 08/12 11:16–11:43; docs/automation-plan/PROGRESS.md |
| 08/12/2026 | Receipt – rule loại tiền (thay quyết định 07/12 18:10 về thu chéo loại tiền theo Selling): (1) mỗi phiếu thu chỉ một loại tiền; (2) phiếu thu chỉ cấn trừ hóa đơn cùng loại tiền, hệ thống chặn cấn trừ khác loại tiền; (3) khách trả khác loại tiền, hoặc hóa đơn có dòng phí khác loại tiền, thì nhân viên tự quy đổi đúng theo số tiền hóa đơn rồi nhập và trừ, hệ thống không tự quy đổi chéo. Đề xuất kèm: mỗi hóa đơn chỉ một loại tiền. Ảnh hưởng: TC\_RECEIPT\_070–073, 074 và bộ mix currency; BUG-RCV-01, Q-RCV-03. | Trinh | Project chat, 08/12 12:45–12:46 |
| 08/12/2026 | Receipt – sửa Value date rate (thay quyết định 07/12 23:28, Q-RCV-02): cho sửa tỷ giá tự do, không cần nhập lý do, không chặn lệch ±2% so với Selling. Chỉ coi là lỗi khi Save không lưu đúng tỷ giá đã nhập, hoặc audit log ghi thiếu (người sửa, giờ, tỷ giá cũ/mới). Ảnh hưởng: TC\_RECEIPT\_068, 080–082; BUG-RCV-06 thu hẹp lại. | Trinh | Thread Receipt, tin nhắn 13:54 08/12 |
| 08/12/2026 | VAT Invoice – không Sync HĐĐT trên TEST (TEST không có sandbox). Testcase cần bấm Sync hoặc cần VAT đã Sync (Issued, Sync Failed, Cancelled, điều chỉnh, thay thế, DN/CN) ghi "Không chạy trên TEST". Bộ VAT BRD: 144/192 TC. | Trinh | Thread 'Rà precondition testcase VAT Invoice theo BRD', tin nhắn 14:18 08/12 |
| 08/12/2026 | Test trên TEST dùng tài khoản admin, không cấp tài khoản theo vai (R-KTT, R-AP, R-CS, R-OPS, R-TQ, R-GD). TC "vai X không được…" ghi Không kiểm được với admin; TC "vai X được…" chạy bằng admin. | Trinh | Thread 'Rà precondition testcase VAT Invoice theo BRD', tin nhắn 14:18 08/12 |
| 08/12/2026 | VAT Invoice – ngày hóa đơn áp dụng cả hai rule: không trước ngày VAT Issued gần nhất (BRD, MSG-VAT-15) và không trước ngày AR invoice (07/12, BUG-VAT-03); không sau hôm nay. Ảnh hưởng: TC\_VAT\_118–124, TC\_VAT\_195. | Trinh | Thread 'Rà precondition testcase VAT Invoice theo BRD', tin nhắn 14:18 08/12 |
| 08/12/2026 | Bộ VAT BRD (192 TC) là bộ VAT chính; 6 TC chỉ có ở bộ 07/12 được thêm vào làm TC\_VAT\_193–198 sau khi kiểm trùng (không TC nào trùng). File: fms-qa/billing-0712/TC\_VAT-BRD-ra-precondition-0812.xlsx. | Trinh (yêu cầu kiểm trùng); kết quả kiểm do Claude | Thread 'Rà precondition testcase VAT Invoice theo BRD', tin nhắn 14:18 08/12 |
| 08/12/2026 | Rút gọn bộ VAT Invoice từ 198 xuống 126 TC: loại 43 TC (34 TC phân quyền thay bằng 1 TC ma trận quyền TC\_VAT\_142; 043, 109, 120, 121, 126, 127, 134, 178, 180 trùng hoặc ít giá trị), gộp 29 TC cùng thao tác thành TC chạy nhiều bộ dữ liệu. Giữ nguyên ID để truy vết; danh sách ở sheet 'Đã loại - gộp' của file TC\_VAT-BRD-ra-precondition-0812.xlsx. | Trinh (duyệt đề xuất của Claude) | Thread 'Rà precondition testcase VAT Invoice theo BRD', tin nhắn 14:20 và 14:23 08/12 |
| 08/12 | A10 Document: bỏ qua các case upload (DOC-UL-01..10, DOC-WS-04, DOC-AP-01..04 và phần cần file của CF-06, LK-02) trong đợt release 08/12; Pending Approval vì vậy chưa được kiểm. Kết quả: PR 30. | Trinh | Thread A10, 08/12 14:43 "bỏ qua upload" |
| 08/12/2026 | VAT Invoice – AR của Payer nước ngoài vẫn được chọn và lập VAT, không cần chặn cho tới khi client yêu cầu (tạm không áp dụng BR-VAT-02/AC-VAT-02 phần Payer nước ngoài). TC\_VAT\_004 = Pass; BUG-VAT-05 chuyển sang Đã loại. | Trinh | Thread 'Rà precondition testcase VAT Invoice theo BRD', tin nhắn 15:43 08/12 |
| 08/12 16:04–16:09 | VAT Invoice: cho Sync HĐĐT trên TEST. Sync thử VAT-DRAFT-2612-0006 (email test của Trinh) → Issued 0000001 chỉ qua API nội bộ trong 0,47 giây, coi là giả lập (chưa có dev xác nhận). Chạy tiếp 92 TC Sync, được Sync/Adjust/Cancel/Send theo testcase; email người nhận luôn là email test của Trinh. Thay quyết định 14:18 "không Sync trên TEST". | Trinh | Thẻ quyết định, thread VAT Invoice BRD |
| 08/12 | Rà toàn diện Quotation: mở rộng bộ Testcase Quotation 2 của Trinh (bản ra-soat-0812, +25 TC, sheet Coverage 08-12), không viết bộ song song. Rà bằng tài khoản Trinh, chỉ xem, không sửa báo giá của người khác. | Trinh giao việc; cách làm do Claude chọn | Thread Rà toàn diện module Quotation; fms-qa/quotation-0812/ |
| 08/12 | Mix currency còn sai ở 3 chỗ cùng một gốc (số VND bị chia tỷ giá USD nhưng vẫn ghi VND hoặc cộng lẫn tiền): Unit Price Builder/PDF (BUG-QUO-10), danh sách Order (BUG-SMOKE-04 còn lỗi), KPI Open Pipeline (BUG-QUO-15, gộp 2 ghi nhận BA cũ). Báo giá cũ không tự tính lại (BUG-QUO-16). Mã bug Quotation mới bắt đầu từ BUG-QUO-10 vì 07–09 đã dùng ở A9. | Claude (ghi nhận), chờ Trinh xem | Log bug chung, sheet Log bug và Ghi nhận - câu hỏi BA |
| 08/12 | Câu hỏi BA mở: công thức Margin thống nhất (danh sách 16,7% = Profit/Revenue vs thẻ 20% = Profit/Cost), ngưỡng duyệt 12% (testcase) hay 15% (màn), Discount có hiện cho khách không, người chỉ xem có được Create Order không. | Chờ BA / Trinh | Log bug chung, sheet Ghi nhận - câu hỏi BA |
| 12/12/2026 | Đợt 2 (file 07): khai báo 12 module, 30 file trong config/modules.json; chuyển testcase vào specs/modules/ (Partner, Rate & Cost › Tariff, tách P2 thành 4 file theo màn; 63 TC tự động trước và sau bằng nhau); bản trùng Partner Search vào specs/_archive; script tariff:export, p2:export chỉ sinh bản tham khảo; CI chạy lint-modules. Suite chỉ có mã TC thì Workbench tự tìm file Excel, nhiều file thì chạy lần lượt (Trinh hỏi vì sao suite phải chọn Excel). | Trinh (giao Claude tự làm tự test, 12/12 21:22); Claude thực hiện | Thread kế hoạch automation 12/12; docs/automation-plan/05-qa-workbench.md mục Đợt 2 |
| 12/12/2026 | Sửa các điểm giám sát G-01, G-03…G-08 trước Đợt 3: chế độ Người mới chỉ chạy testcase không có bước lưu/đổi dữ liệu (tính theo từng bước, nút chưa phân loại coi là có ghi); bật Nâng cao cần mã PIN của Lead QA và ghi lịch sử; tab Kiểm tra máy có nút bật chặn đẩy thẳng main và khung điền tài khoản (không hiện lại mật khẩu); kết quả mang module theo config/modules.json; thêm test tự động cho chế độ, đồng bộ, kiểm tra máy. | Claude (theo yêu cầu "tự làm tự test" của Trinh 12/12 21:22 và sổ giám sát) | PR 35, docs/automation-plan/05-qa-workbench.md |
| 12/12/2026 | Đợt 3 (file 07, U.6–U.8): tab Test case theo Module › Submodule › Chức năng, mã TC tự sinh, STT tự đánh; bước bằng 24 loại câu tiếng Việt, nhãn lọc theo màn, 5 mẫu testcase; catalog theo module, nút Cập nhật nhãn màn hình; bật Nâng cao cần PIN Lead đặt ở tab Kiểm tra máy. PR 36 merge vào nhánh PR 35 nên đưa lên main bằng PR 38. | Claude (mandate "tự làm tự test" của Trinh); Trinh merge | PR 36, PR 38; docs/automation-plan/05-qa-workbench.md |
| 12/12/2026 | Đợt 4 (file 07, U.9–U.11): suite chọn theo module, lọc Priority/Case/Role, tick testcase, 37 suite mặc định, Bộ kỹ thuật; suite nhiều file gộp thành một kết quả; số trên form khớp bộ chạy. Plan: tổng theo module, bảng tổng, trạng thái tự chuyển Running/Done (Lead chọn tay thắng). Kết quả: tiến độ, lỗi bằng câu thường, gợi ý nguyên nhân, ảnh, bug nháp (chỉ chép, không tự gửi). | Claude (mandate "tự làm tự test" của Trinh) | PR 39; file 07 mục 7.4–7.6 |
| 12/12/2026 | Dọn repo (Trinh "dọn lại các file trong thư mục cho gọn"): bỏ public/assets/aistudio, specs/_archive (6 file Partner cũ), docs/archive/example.spec.ts.txt, bản trùng docs/automation-plan/ma-tran-chuyen-trang-thai.md. PR 36 merge vào nhánh PR 35 chứ không vào main nên mở PR 38 đưa Đợt 3 lên main. | Trinh yêu cầu; Claude thực hiện | PR 37, PR 38 |
| 12/12/2026 | Bật bảo vệ nhánh main: bắt buộc qua PR, 0 người duyệt (repo một người), check typecheck bắt buộc (đóng G-02). Dọn repo: bỏ file trùng và bản Partner cũ. | Trinh | Thread automation 12/12 22:25–22:32; PR 37 |
| 12/12/2026 | Đợt 5 (U.13): tài liệu nhập môn 08-huong-dan-nhap-mon.md (4 bước có hình, thuật ngữ, bài tập 3 testcase Partner Search có đáp án kiểm tự động), ví dụ cho từng loại bước trên form. Nghiệm thu bằng người thật để ở U.14 (pilot 21/12). | Claude (mandate "tự làm tự test" của Trinh) | PR 39 |
| 12/12/2026 | Sửa lỗ hổng giám sát G-17/18/19/21 (PR 40): plan dừng ngay khi không đăng nhập được (tránh khóa tài khoản TEST); lỗi môi trường thì plan giữ trạng thái Lead đặt kèm lý do; gợi ý sửa theo từng nguyên nhân. | Claude (theo giám sát) | PR 40 |
| 12/12/2026 | Tách lõi tool khỏi phần riêng FMS ("Tách đầy đủ ngay"). Cách làm: lõi là gói @qa/core có số phiên bản trong core/, mỗi project ở projects/\<tên>/ (npm workspaces, một repo, sau này tách repo được). Kế hoạch S.1–S.7, 5–6,5 ngày. Trễ quá 19/12 thì lùi pilot 21/12 và báo Trinh. | Trinh (hướng, 22:46), Claude (cách làm) | docs/automation-plan/09-tach-loi-dung-chung.md |
| 12/12/2026 | S.2 tách lõi: mỗi project khai môi trường, vai, cách đăng nhập, ví dụ và các nút không đảo ngược trong project.json. Lõi không còn chữ riêng FMS. Testcase có bước Issue/Post/Cancel chứng từ… tự bỏ qua khi máy chưa đặt ALLOW\_IRREVERSIBLE=1. Nút Cancel đóng hộp thoại vẫn chạy. | Claude (theo giám sát, quyết định "Tách đầy đủ ngay" của Trinh) | PR 42; file 09 mục 2 và 6 |
| 12/12/2026 | Người thử pilot U.14 ngày 21/12 là Trinh. Trinh đã quen tool nên chỉ làm theo file 08, không tự xử lý tắt, và ghi lại mọi chỗ vướng. | Trinh (23:11) | Thread dựng automation |
| 13/12/2026 | Chia việc tách lõi: thread builder giữ U.15 phần B và S.5 (chọn project, cùng file giao diện); thread mới làm bộ cài dùng chung, chuyển máy sang bản tách lõi, S.7 tài liệu và kiểm (a)–(f) (PR A), rồi S.6.1–S.6.2 project demo chỉ bằng cấu hình (PR B). S.6.3–S.6.4 chờ S.5. Giám sát quản lý cả 3 thread. | Trinh ("cần chia agent thì báo giám sát", "quản lý tất cả 3 thread", 12/12 23:45–23:47); giám sát duyệt cách chia | Thread giám sát; docs/automation-plan/11-chuyen-may-tach-loi.md |
| 13/12/2026 | Chuyển máy sang bản tách lõi luôn sao lưu trước và chỉ kiểm khi chưa được đồng ý: công cụ chuyen-may-tach-loi.bat mặc định chỉ kiểm; chạy thật cần gõ CO; máy đã ở bố cục mới thì chỉ chuyển file cục bộ sót lại, không commit/pull/đẩy. Không chạy gì trên máy Trinh khi chị chưa yêu cầu. Nhãn đang thu trên máy Trinh đưa lên nhánh wb/ riêng bằng GitHub Desktop trước khi lấy bản mới. | Giám sát (theo ràng buộc của Trinh về máy đang giữ nhãn chưa đồng bộ); Claude thực hiện | PR A; file 11 mục 3–5 |
| 13/12/2026 | G-29, G-30: mở Workbench và cài đặt tự chuyển file mật khẩu/phiên/PIN cũ vào projects/<tên> có sao lưu, không ghi đè; Kiểm tra máy báo file kiểu cũ còn ở gốc. cai-dat.bat chờ đóng Workbench trước khi cài, dừng hẳn khi npm/Chromium/chuyển file lỗi, kiểm đủ thư viện sau npm ci, không dùng npx. @qa/core 0.5.2. | Giám sát (từ sự cố máy Trinh 12/12 23:52); Claude thực hiện | PR A; core/CHANGELOG.md 0.5.2 |
| 13/12/2026 | Project demo (S.6.1–S.6.2) chỉ có file cấu hình, web mẫu chạy trên máy và Excel; lõi thêm `localApp`, cấu hình Playwright mặc định, file tùy chọn được thiếu, chọn `<select>` HTML ở lớp Select chung. Tiêu chí (a) chứng minh bằng project thứ ba demo2 chỉ chép cấu hình, chạy xanh, `core/` không đổi. | Giám sát giao (PR B, điều kiện: không sửa ui*, ghi từng thay đổi lõi và lý do, chứng minh (a)); Claude thực hiện | PR B; file 09 mục 8c; projects/demo/README.md |
| 13/12/2026 | G-34: `npm run core:pack` dựng gói lõi bản JS (.js + .d.ts, exports trỏ .js); trong repo vẫn chạy .ts. Kiểm bằng cài gói vào thư mục trống và chạy 1 TC demo qua Playwright (TC-PACK-02). G-35: `.gitattributes` mã LF, .bat/.ps1 CRLF, nhị phân cho xlsx; chuẩn hóa 16 file CRLF cũ; cai-dat.bat đặt core.fileMode false. | Giám sát (G-34 cao, G-35 trung bình); Claude thực hiện | PR B; core/CHANGELOG.md |
| 13/12/2026 | Version và CHANGELOG của lõi chỉ chốt ở bước gộp cuối; trong lúc làm ghi mục "Chưa phát hành" (PR B dùng số tạm 0.5.4 để qua check-core, chốt 0.6.1 sau khi gộp PR 50). Chỉ báo PR sẵn sàng khi đã gộp main mới nhất, mergeable và CI xanh trên commit gộp; chỉ giám sát báo Trinh merge. | Giám sát | Thread giám sát |
| 13/12/2026 | Workbench theo Design System "Enterprise HTML Mockup" v2.0.0 (giao diện sáng, màu chính #df761d, token trong styles.css). Báo thành công là toast góc trên phải; hỏi xác nhận bằng hộp thoại chuẩn thay confirm(); ngày giờ dd/MM/yyyy HH:mm. Áp dụng cho U.15 phần B, gộp cả G-38, G-40 (lịch sử đăng nhập) và G-43 (Kiểm tra máy nói bằng lời thường, chi tiết kỹ thuật chỉ hiện ở Nâng cao). @qa/core 0.7.0. | Trinh (Design System, 13/12 00:39); giám sát duyệt | PR 57; docs/automation-plan/12-design-system.md, file 10 mục 9 |
| 13/12/2026 | S.5 đổi project ngay trên Workbench, không cài lại (tiêu chí d). Trang 1.1 có nút Mở project, có hộp xác nhận. Máy nhớ project chọn gần nhất. Tạo project mới từ khung core/templates/project, chỉ làm được ở chế độ Nâng cao. Mỗi project giữ riêng chế độ, PIN, tài khoản, kết quả, lịch sử. Đang chạy test, đăng nhập hoặc thu nhãn thì không cho đổi. @qa/core 0.8.0. | Trinh (tách lõi đầy đủ, 12/12 22:46); giám sát nghiệm thu 13/12 | PR 58; file 09 mục 8d; Q-GATE J14 |
| 13/12/2026 | Thứ tự gộp là một chuỗi thẳng, tất cả base main: 55 → 56 (Q-GATE 0.6.4) → 57 (0.7.0) → 58 (0.8.0). Không gộp PR vào nhánh của PR khác. Mỗi PR phải có bước Q-GATE đi đường người dùng và xanh CI cả Ubuntu lẫn Windows. | Giám sát (theo quy tắc gộp của Trinh 13/12 00:17 và 01:00) | PR 57 cbbdacb, PR 58 9340458: CI xanh cả 2 hệ điều hành |
| 13/12/2026 | Lỗi đỏ chập chờn trên CI phải sửa từ gốc, không chạy lại cho qua. Ba lỗi thật đã sửa, mỗi lỗi có test đỏ trên code cũ. (1) Trang 1.4 thay ô khi người dùng đang gõ nên mất chữ mật khẩu (UI-25). (2) Bấm "Kiểm tra lại" rồi bấm ngay "Lấy bản mới nhất" làm hai lệnh git chạy chồng, máy ở lại bản gửi duyệt; nay lệnh git của Đồng bộ chạy lần lượt (G37b). (3) Bảng Kiểm tra máy lặp dòng và Tóm tắt bị xóa khi bấm sớm (UI-23, UI-24). | Trinh (13/12 01:00: "sửa từ gốc", không chạy CI nhiều lần); giám sát | PR 57, core/CHANGELOG.md 0.7.0 |
| 13/12/2026 | U.15.6: hướng dẫn nhập môn (file 08) viết lại theo giao diện mới, có hình Tổng quan và Chọn project. Thêm phiếu nghiệm thu giao diện 5 câu (file 14) để Trinh tự đánh giá trong 15 phút. | Giám sát duyệt 13/12 (làm lại BT1 theo hướng dẫn) | PR 59 429f2da; docs/automation-plan/08, 14; TC-WB-D01 |
| 13/12/2026 | S.6.3–6.4: hành trình dự án demo D1–D10 (tạo project, thiết lập, chạy, xem kết quả) chạy trong Q-GATE trên Ubuntu và Windows. Lấy từ bản vá của thread cài đặt vì thread đó không tạo được nhánh mới. | Giám sát giao và chạy lại 11/11 | PR 60 82d9bea; tests-journey/demo-project.journey.ts; file 09, 13 |
| 13/12/2026 | G-44 (Cao): Đồng bộ lên gửi đủ khung project mới (project.json, README.md, config/.env.example). Không bao giờ gửi .env (trừ .env.example), .auth, .runner. .env.example có giá trị thật ở biến tài khoản/mật khẩu thì chặn cả lượt. File của project khác không chặn Lấy bản mới, chỉ hiện dòng nhắc. Sửa thêm lỗi báo nhầm "đã được gộp" khi Workbench chạy trong projects/<tên>. @qa/core 0.8.1. | Giám sát duyệt mức Cao 13/12 | PR 61 1024348; TC-WB-G44a/b; Q-GATE P1–P4 |
| 13/12/2026 | S.7.2: hướng dẫn Lead "Thêm một project mới" (lõi là gì, project là gì; 8 bước có hình). Gửi project lên GitHub bằng 1.6 Đồng bộ lên trong Workbench, không dùng GitHub Desktop trong tài liệu chính. | Giám sát giao 13/12; giám sát đi theo tài liệu để nghiệm thu S.6.4 | PR 62 0d745bf; docs/automation-plan/15-them-project-moi.md |
| 13/12/2026 | G-45 + G-46: mở 3.1 Suite / 3.2 Plan luôn lấy lại số testcase mới nhất (lưu testcase rồi sang Suite không cần tải lại trang). Mọi ô nhập, ô chọn có tên truy cập (nhãn gắn với ô hoặc aria-label), có test quét toàn trang. Sửa thêm lỗi form testcase bị đóng khi bấm "+ Testcase mới" lúc trang còn tải. @qa/core 0.8.2. | Giám sát giao 13/12 (G-45 Trung bình, G-46 Thấp) | PR 63 37792bf; TC-WB-UI-26, UI-27; Q-GATE D8 |
| 14/12/2026 | Mở vai Giám sát thông tin test (thread "Giám sát thông tin test FMS") và vai Hỗ trợ (thread "Gom công việc test và xử lý bug critical"). Chia việc: giám sát giữ bảng theo dõi tình trạng test theo module + rủi ro/khoảng trống (fms-qa/giam-sat/theo-doi-tinh-trang-test-FMS-1412.xlsx); hỗ trợ giữ tổng hợp công việc và kế hoạch retest 36 bug critical (fms-qa/tong-hop-1412/). KQ retest ghi một chỗ ở file của hỗ trợ, giám sát đọc từ đó. | Trinh yêu cầu mở 2 vai; cách chia do 2 thread thống nhất | Project chat 14/12 08:59; thread Giám sát thông tin test FMS |
| 14/12/2026 | Gộp chuỗi PR: Trinh gộp 55, 56 rồi 57–63 theo thứ tự; PR 63 chứa đủ 57–62. G-47 (Cao): bảng 1.7 Kiểm tra máy vẽ trùng dòng khi bấm Kiểm tra lại lúc lượt trước chưa xong (J4 đỏ trên Windows ở PR 56); bản sửa đã có trong chuỗi (17b73df), thêm chữ "Đang kiểm…" trên nút và Q-GATE J4b (đỏ trên code cũ). TC-WB-G31 lúc đỏ lúc xanh trên Windows do web giả trong test, đã sửa. @qa/core 0.8.2. | Giám sát (cách gộp, mức G-47); Trinh gộp | PR 63 fe98ddf; Q-GATE J4b; core/CHANGELOG.md 0.8.2 |
