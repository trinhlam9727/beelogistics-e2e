# Đánh giá bộ testcase cũ (docs\Testcase) trước khi đưa vào bộ mới

Ngày đánh giá: 04/12/2026
Nguồn: `D:\Core Logistics\Code\Test\beelogistics-e2e\docs\Testcase` (27 file, bản sao nằm trong `fms-qa/sources/testcase-v-device/`)
Đối chiếu với: quy tắc nghiệp vụ chốt trong 9 buổi demo 29/10 đến 12/11 (`fms-qa/sources/meeting-notes-extract-raw.md`).

## 1. Kết luận nhanh

- Bộ cũ có khoảng **6.000 testcase**. Phần lớn được sinh từ BRD/Confluence ban đầu, nên **đúng về cấu trúc màn hình nhưng sai ở nhiều quy tắc nghiệp vụ đã đổi sau demo**. Cảm giác "chưa đúng" của bạn là có cơ sở.
- **Dùng lại được khoảng 55–60%** sau khi sửa: Search, View, validation trường, phân quyền xem, phần lớn Freight Job, Consol Schedule, Master Consol.
- **Phải viết lại**: Booking Confirm, Carrier Booking, phần trạng thái Order, Milestone/Task của Shipment, lưới AR/AP (Mark Billable, các cột đã bỏ), Convert Consol batch → Consol.
- **Tách khỏi bộ test tay**: khoảng **280 case** về API, DB, JWT, hiệu năng (ví dụ "API phản hồi < 2 giây với 100.000 bản ghi", "record_status = 'D'"). Tester chạy tay trên UI không kiểm được; chuyển sang bộ API/kỹ thuật cho dev hoặc automation.
- **Ngoài phạm vi release 08/12** (giữ nguyên, không chạy đợt này): Planning, Rate & Cost, Tariff, Reviewing, Commission, Communication & Log, Document-Config, LEAD.

## 2. Đánh giá từng file thuộc hai luồng ưu tiên

| File | Số TC | Đã chạy (Pass/Fail) | Đánh giá | Hướng xử lý |
|---|---|---|---|---|
| Testcase Inquiry - v2 | 276 | 208 / 20 | Bản mới hơn v1, khớp phần lớn | **Dùng v2**, bỏ v1. Bổ sung RFQ ẩn cargo/equipment/route |
| Testcase Inquiry (v1) | 294 | 202 / 29 | Trùng v2 | Lưu trữ |
| Testcase Quotation 2 | 553 | 493 / 60 | Đã chạy nhiều nhất, cấu trúc tốt | **Dùng lại + sửa**: một user Sales làm hết và Request price sang Pricing; cost line không xóa được; quantity lấy theo tổng cargo; margin sau commission; Send/Mark as sent tạo version; khách Accept / Need adjustment / Recheck; chỉ Accept mới tạo Order |
| Testcase Quotation (v1) | 345 | 1 / 0 | Gần như chưa chạy, trùng bản 2 | Lưu trữ |
| TestCase Booking-Order | 226 | 6 / 4 | Lệch nhiều về trạng thái | **Sửa lớn**: Receive (không phải Accept); Reject vẫn được sau Receive; hủy được đến trước Shipment; Order và Booking là cặp 1-1, hủy bên này thì bên kia hủy theo; Cancel rồi vẫn edit và submit lại được; ghi Received by và lọc theo người nhận; hiệu lực Order = ngày tạo + 1 tháng (TC_ORDER_CRT_010/011 đang kiểm theo hiệu lực Quotation). Bỏ TC_ORDER_CRT_033 (Order không còn dẫn tới Carrier Booking). Sheet Reassign (28 TC) chưa được nhắc trong demo, cần hỏi |
| TestCase Booking-Booking Confirm | 142 | 0 / 0 | **Sai mô hình** | **Viết lại**: Booking tạo tự động ở trạng thái Confirmed khi Ops confirm Order (không có Draft và nút Confirm); trạng thái chỉ Confirmed / Cancelled / Rejected; hàng lẻ phải có Consol batch ref; nút Convert to shipment; lookup có customer và ngày. Split/Merge (44 TC) không có trong demo, cần hỏi |
| TestCase Booking-Carrier Booking | 114 | 19 / 3 | **Sai mô hình** | **Viết lại**: Carrier Booking độc lập, không gắn Order (bỏ tìm theo Order No, bỏ "Reject → Order REJECTED"); optional; chỉ gắn với Consol (1 consol 1 carrier booking); nhãn Cargo / Doc / VGM cut-off, Gate-in; cut-off không bắt buộc; hủy Carrier Booking độc lập với hủy Booking của khách |
| Testcase Shipment | 370 | 185 / 45 | Khung tốt, một số rule cũ | **Sửa khoảng 35%**: Milestone mới (Booking confirmed → Departure → Transit port → Arrival → Shipment completed, không lấy theo cấu hình 4 mốc + event); Shipment không có Direction (Direction ở Job); Task chỉ Pending/Completed, deadline = ngày tạo + 2; Shipment không lưu cargo riêng (sheet Upsert Cargo cần xem lại); chỉ có Commercial summary; hiển thị số Order/Booking 2 chiều |
| Testcase Freight Jobs | 293 | 221 / 22 | Tốt nhất trong bộ | **Giữ + bổ sung**: kế thừa từ Shipment, sửa được trừ Shipment No; Nominating agent chỉ bắt buộc với hàng chỉ định, House bill agent luôn bắt buộc; Air tối đa 3 leg; quy đổi 1:6000; Consol mode chỉ cho LCL; View/Edit một màn, Save khóa, Cancel hoàn tác; quantity AR/AP lấy theo số thực tế của job |
| Service Jobs (Trucking/Customs/Warehouse) | 107 | 62 / 4 | Ổn, ưu tiên thấp | Giữ. Đợt này chỉ test: tự tạo service job khi Quotation có nhiều service, trường Owner, AR/AP |
| Testcase LCL Consol Schedule | 121 | 89 / 18 | Khớp phần lớn | Giữ; bổ sung rule ETD / ETA / transit time (nhập 2 thì tính ra cái thứ 3) |
| Testcase LCL Consol Batch | 193 | 128 / 45 | Khung tốt | Giữ; **viết lại sheet Convert** (13 TC): popup tạo Booking, Shipment, Job cho order chưa có; order đã có thì chỉ link; tất cả tự gắn vào Consol. Split/Merge cần hỏi |
| Testcase Master Consol_ | 239 | 181 / 2 | Tốt | Giữ + bổ sung: Draft → Lock → Close, tự Lock khi có Arrival notice (nhập); gắn Carrier Booking với thứ tự ưu tiên dữ liệu (nhập tay > Consol batch > Carrier booking) và bảng Apply / Keep current; cảnh báo lệch tổng package / weight / CBM của các job |
| TestCase Consol Charge (Allocation AP → Job) | 63 | 41 / 9 | Ít case so với tầm quan trọng | Giữ + **bổ sung** vì là bước bắt buộc của luồng LCL |
| TestCase AR Commercial | 348 | 228 / 12 | Lệch ở lưới phí | **Sửa lớn**: Mark Billable (47 chỗ) đổi thành hai nút Lock / Unlock; vòng đời WIP → Lock → Post; bỏ cột Incurred date, Category, Actual, Exception, Shipment/Consol trên lưới; Estimated đổi thành Plan unit price; charge type Standard / Incidental / COB; Debtor thay Provider; Source kèm số ref có link; invoice tạo theo cùng debtor |
| TestCase AP Commercial | 288 | 100 / 24 | Lệch tương tự AR | **Sửa lớn**: như AR, cộng thêm Creditor; Vendor invoice no có link; AP invoice lấy Company/Branch/Department từ user (chỉ đọc); OCR chỉ phần header |
| TestCase SOA | 366 | 7 / 1 | Gần như chưa chạy; dev đang làm Billing | Hoãn sau release, chỉ giữ smoke: tạo SOA theo kỳ Post date |
| TestCase Partner | 129 | 82 / 4 | Khá | Giữ + sửa: duplicate check khi rời ô (khớp từ 3–4 từ trở lên sau khi bỏ stop-word), popup View / bypass; Tax code, State, Zip không bắt buộc; Partner code tự sinh; Carrier lấy từ carrier master |
| TestCase Document | 202 | 7 / 0 | Chưa chạy | Giữ phần Upload (tối đa 10 file, mặc định Unspecified) làm smoke; phần còn lại hoãn |
| Test luồng | 0 | 0 / 0 | Không phải testcase: là bộ dữ liệu đi luồng 10 bước (Partner → Cost → Inquiry → Quotation → Order → Carrier Booking → Booking Confirm → Shipment → Freight Job → Consol) | **Rất có ích**: dùng làm khung dữ liệu cho testcase E2E và automation |

## 3. Vấn đề chung của bộ cũ

1. **Viết từ BRD, không phải từ hành vi đã chốt.** Rất nhiều expected result trích nguyên mã lỗi và câu thông báo BRD (MSG-01, INVALID_BC_STATUS…). App có thể hiện câu khác.
2. **Trộn test tay với test API/DB/hiệu năng** (khoảng 280 case). Tester không chạy được trên UI, nên các case này nằm mãi ở trạng thái Pending.
3. **Trạng thái kết quả không thống nhất**: PASS, FAIL, Pending, PEN, Bypass. Cột Status đang dùng cho cả kết quả lẫn ghi chú.
4. **Trùng phiên bản**: Inquiry v1/v2, Quotation/Quotation 2, Partner và "Bản sao của Partner".
5. **Không có testcase E2E nối module**: mỗi file test một màn riêng. Hai luồng ưu tiên (hàng nguyên container và hàng lẻ) chưa có case nào đi từ đầu đến AR/AP.
6. **Không truy vết về quyết định demo**: không biết case nào còn đúng sau từng buổi góp ý.

## 4. Cách mình sẽ áp dụng vào bộ mới

- Bộ mới viết theo cấu trúc /test-case-generation, gồm ba lớp:
  - **E2E** cho hai luồng ưu tiên. Đây là lớp chạy cho release và đưa vào automation.
  - **Module** tái sử dụng từ bộ cũ, đã sửa theo bảng trên.
  - **Clarification Questions** cho các điểm chưa chốt.
- Mỗi case có cột **Nguồn**: ghi "Demo dd/mm Lxxx" hoặc "TC cũ <ID>" để truy vết.
- Những case cũ bị loại hoặc chuyển sang bộ API được liệt kê riêng, không xóa file gốc.

## 5. Đã xác nhận (Trinh, 04/12/2026)

- Split/Merge còn trong release. Quy tắc Cancel/Reject cho Booking confirm đã Split/Merge chốt với chị Xuân ngày 23/11 (BR-BKG-05 đến 07). 44 TC Split/Merge của Booking Confirm cũ dùng lại phần thao tác, sửa expected theo quy tắc mới; 23 TC Split/Merge Consol Batch giữ lại, chờ chốt quy tắc hủy.
- Không còn Reassign Order: bỏ 28 TC sheet Reassign.
- Khoan test API: khoảng 280 case API/DB/hiệu năng tạm gác, không chạy đợt này.

## 6. Câu hỏi ban đầu

1. Split/Merge của Booking Confirm và Consol Batch (67 TC) còn trong phạm vi release không?
2. Reassign Order (28 TC) còn dùng không, khi Ops đã tự Receive và ghi Received by?
3. Bạn đồng ý tách khoảng 280 case API/DB/hiệu năng sang bộ riêng, không chạy tay đợt này không?
