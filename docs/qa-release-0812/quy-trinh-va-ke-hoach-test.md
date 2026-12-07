# FMS – Quy trình QA/QC và kế hoạch test release 08/12

Dec 4, 2026 · @Trinh

## Tóm tắt

Mục tiêu: đưa ra khuyến nghị **Go/No-Go lúc 14:00 thứ Ba 08/12/2026**, dựa trên kết quả chạy hai luồng ưu tiên (FCL/Air và LCL) trên môi trường TEST. Chuẩn nghiệp vụ là tài liệu "FMS – Bức tranh nghiệp vụ", với các mã quy tắc BR.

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
| 04/12/2026 | Kiểm chuyển trạng thái Task/Event, Job, Shipment, Consol trên TEST chỉ với dữ liệu smoke/AUTO_; cho hủy Shipment smoke SHP_2612_0030 để kiểm Cancel. Bước không đảo lại được (Close Consol, Cancel Shipment) trong automation chỉ chạy khi truyền mã dùng một lần. Kết quả: ma-tran-chuyen-trang-thai.md, BUG-STS-01..08 | Trinh | Thẻ quyết định 04/12, thread Kiểm tra chuyển trạng thái |
| 05/12/2026 | Hủy Shipment không hủy Job; Job được tách khỏi Shipment, giữ trạng thái (giả định, cần BA xác nhận; BUG-STS-08 giữ) | Claude (Trinh ủy quyền 05/12) | Hộp thoại Cancel Shipment của app; BR-ORD-04 |
| 05/12/2026 | Event đặt COMPLETED bắt buộc có Event date; về NEW thì xóa ngày (giả định, cần BA xác nhận; BUG-STS-05 lên Trung bình) | Claude (Trinh ủy quyền 05/12) | Bức tranh nghiệp vụ: milestone xanh khi có actual |
| 05/12/2026 | Job Close/Reopen/Cancel nằm trong release 08/12; thiếu là lỗi BUG-STS-04 (cần BA/PO xác nhận phạm vi) | Claude (Trinh ủy quyền 05/12) | Bảng vòng đời Job, Bức tranh nghiệp vụ |
| 05/12/2026 | Consol chỉ Close từ LOCKED (Draft → Lock → Close); app Close từ DRAFT là lỗi BUG-STS-01 | Claude (Trinh ủy quyền 05/12) | BR-CSL-03 (demo 06/11) |
