# FMS – Rà soát bug Jira COR (04/12/2026)

Bản Markdown của Claude Doc https://claude.ai/artifact/CnKQUCvgNMJVAiqU3cnfxd · Người yêu cầu: Trinh

## Tóm tắt

Trong 5 bug retest được trên TEST lúc 14:30, chỉ 1 bug đạt (COR-241). Có 6 bug smoke hôm nay chưa có trên Jira (2 bug khác đã được Trinh xác nhận là đúng nghiệp vụ), và COR-185 đã Done nhưng lỗi vẫn còn.

- Board COR có 256 issue (không tính Epic), trong đó 120 Bug: 82 Done, 38 đang mở. Đã rà toàn bộ Bug đang mở, các Task kiểu bug đang chờ test, và 82 Bug đã Done.
- Chất lượng raise: 3 bug để trống mô tả, 12 bug chỉ có ảnh chụp (không có bước làm, kết quả mong đợi hay kết quả thực tế), và không bug nào điền Environment hay build. Có 8 "bug" thực chất là yêu cầu thay đổi (CR).
- Quy trình: dev tự chuyển COR-278 sang [SIT] Test Done chỉ 1 giờ sau khi nhận, không có bằng chứng test. 12 Bug đã Done mà không có comment xác minh nào.
- Chưa chuyển trạng thái hay comment gì trên Jira. Các đề xuất thay đổi đều chờ Trinh duyệt.

Phạm vi: Jira board 32 (project COR), đọc lúc 14:20 ngày 04/12. Retest dùng tài khoản test1 trên https://oxenone-admin.alfinac.com, không lưu dữ liệu mới.

## Bug đã fix, đang chờ test

COR-270 và COR-271 chưa đạt, nên chuyển về Reopen. COR-278 đang ở [SIT] Test Done nhưng chưa ai kiểm thật.

| Issue | Trạng thái Jira | Kết luận | Lý do và bằng chứng |
| --- | --- | --- | --- |
| COR-270 BC: chọn Main Service không hiện dòng nhập | Ready for Testing | Fix chưa đạt | Create Booking Confirmation, tick Sea và Air (có 1 dòng Equipment 20GP): lưới Routes vẫn "No results found" và không có nút Add Line. Trucking, Customs thì có Add Line. |
| COR-271 BC: Trucker và Broker lấy từ Partner theo Role | Ready for Testing | Fix chưa đạt | Ô Trucker mở popup "Search Carrier" liệt kê 2.207 Shipping line. Bộ lọc Partner Role không tự chọn Trucker/Customs broker. |
| COR-269 BC: chưa cho attach file | Ready for Testing | Đạt một phần | Dòng Trucking và Customs đã có ô File (Drag & Drop). Dòng Routes của Sea/Air không tạo được (do COR-270) nên chưa kiểm. Chưa thử upload thật. |
| COR-245 BC: Shipping type của Air mặc định AIR | Ready for Testing | Chưa retest được | Phụ thuộc COR-270 vì không tạo được dòng Air. Lần UAT 05:27 sáng nay FAIL. Bug để trống mô tả. |
| COR-277 Order: ràng buộc ETD/ETA khi submit | Ready for Testing | Chưa retest, raise chưa rõ | Form Create Order chưa đánh dấu * cho ETD/ETA. Chưa submit thử để tránh tạo dữ liệu. Mô tả ghi "Mã booking confirm" nhưng giá trị là mã Order, và không nói chặn ở Submit Order hay ở BC. |
| COR-278 Convert BC 5 service chỉ tạo Job Sea/Air | [SIT] Test Done | Chưa xác minh | Dev thanhtld chuyển Selected → [SIT] Test Done lúc 12:40, sau 1 giờ, không comment. Danh sách Service Job hôm nay chỉ có TRK-2612-0008, chưa thấy Shipment mới đủ Job. Cần tạo BC nhiều service rồi Convert. |
| COR-275 Quy tắc Service và Routing của BC | Ready for Testing | Kiểm cùng COR-278 | Nội dung khớp BR-BKG-02 và BR-BKG-04. |
| COR-241 Vehicle Type lấy từ Master Data | [SIT] Test Done | OK | TRK-2612-0008, tab Vehicle & Driver hiện tên từ master, ví dụ "Đầu kéo + rơ-moóc 40ft / 45ft". |
| COR-256 Search Rate hiển thị mã thay vì tên | [UAT] Reopen | Reopen đúng | Tester ghi 5 chỗ còn hiện mã (Customs, Trucking, Warehouse, Sea, Air). |
| COR-147 Phân dữ liệu theo người dùng | Ready for UAT | Cần UAT lại | Lần UAT 02/12 FAIL (Sale02 thấy Shipment của Sale01). Dev đẩy lại 03/12, chưa ai test lại. |
| COR-146 Chargeable greater, Rate greater, Tier | Ready for UAT | Fix chưa đủ phạm vi | Dev ghi "Đã bổ sung ở màn hình Quotation & Order". Yêu cầu gồm cả AR/AP. |
| COR-221 Dữ liệu theo City | [UAT]Testing | Gần xong | 7/8 màn PASS. Tariff chưa test được do COR-276. |
| COR-3, COR-57 | [UAT] Reopen | Treo | Reopen từ 17/11, chưa ai nhận lại. COR-3 để trống mô tả. |
| COR-59, COR-46, COR-17 | [UAT]Testing | Treo | Đang UAT từ 17/11 hoặc 02/12, chưa có kết quả. |

## Bug đã Done cần xem lại

COR-185 nên mở lại vì lỗi Grand Total vẫn còn trên TEST hôm nay.

| Issue | Kết luận | Lý do và bằng chứng |
| --- | --- | --- |
| COR-185 Search Order: cột Grand Total hiển thị sai | Fix chưa đạt | Order Management lúc 14:25: DANASGN-ORD_2612_0011 đến 0014 hiện "1.337,00 VND", AUTCUSSGN-ORD_2612_0010 hiện "1.025,00 VND" cho báo giá VND (báo giá 27.000.000 VND). Trùng BUG-SMOKE-04. Bug gốc chỉ có ảnh, xác minh chỉ ghi "Pass". |
| COR-72 Hardcode quy đổi giá tiền | Cần test hồi quy | Done 18/11 "đã update theo real time", nhưng BUG-SMOKE-03 và BUG-SMOKE-08 cho thấy số USD vẫn cộng thẳng vào VND ở Pricing. |
| COR-184 Merge BC trùng tuyến | Xác minh thiếu | Chỉ ghi "Merge theo hàng Sea FCL/Air: pass". Chưa test LCL, trong khi Merge còn trong release (BR-BKG-07). |
| COR-114 Cờ kiểm tra phân quyền Order, Quotation | Cần kiểm cấu hình | Các cờ mặc định false. BUG-SMOKE-01 (operator01, sale01 bị NO_PERMISSION) có thể do cờ đã bật trên TEST. |
| COR-232, 230, 227, 223, 217, 215, 214, 209, 180, 111, 100, 95 | Thiếu bằng chứng | 12 Bug Done không có comment xác minh nào. Trong đó COR-227 và COR-215 (bắt buộc trường Service Job), COR-95 (Validate Costing) đều Highest. |

Các Bug Done còn lại đều có comment xác minh của tester hoặc dev, đa số kèm ảnh hoặc video. COR-6 và COR-42 (Reject Order đã Receive về Draft) khớp BR-ORD-03.

## Chất lượng raise các bug đang mở

15 trên 38 Bug đang mở chưa đủ để dev tái hiện mà không phải hỏi lại người raise.

| Nhóm | Issue | Vấn đề | Cần bổ sung |
| --- | --- | --- | --- |
| Raise thiếu: mô tả trống | COR-274, COR-245, COR-3 | Chỉ có tiêu đề | Bước làm, kết quả mong đợi, kết quả thực tế, mã chứng từ |
| Raise thiếu: chỉ có ảnh | COR-276, 272, 266, 265, 264, 263, 262, 261, 260, 257, 249, 243 | Không có bước làm, không ghi mong đợi so với thực tế | Như trên. COR-264 cần ghi Calculation Code đúng phải là gì |
| Đặt sai loại (là CR, không phải Bug) | COR-248, 251, 271, 234, 246, 269, 277, 243 | Mô tả dạng "Mong muốn", "Cần đổi", "Thay đổi field type" | Chuyển sang Task hoặc Change Request để số liệu bug không bị đội lên |
| Mức ưu tiên | 14 trên 38 bug mở là Highest | Highest mất ý nghĩa, không có trường Severity riêng | Tách Severity (mức ảnh hưởng) với Priority (thứ tự xử lý) |
| Thiếu môi trường | Tất cả | Trường Environment trống, không ghi build/ngày deploy | Ghi TEST/UAT và build, để biết bug thuộc bản nào |
| Lỗi chính tả tiêu đề | COR-259 "Quoattion", COR-261 "cahrrge", COR-273 "t ạo" | Khó tìm kiếm | Sửa tiêu đề |

Raise tốt, có thể dùng làm mẫu: COR-258 (có bước 1, 2 và kết quả), COR-253, COR-254, COR-255, COR-250 (có Hiện trạng và mã chứng từ), COR-200 (có Mong muốn).

Đối chiếu nghiệp vụ: COR-275 khớp BR-BKG-02 và BR-BKG-04. COR-277 và COR-243 (khóa địa chỉ khi Term là PTP) chưa có quy tắc nào trong bức tranh nghiệp vụ, cần Trinh xác nhận.

## Đối chiếu 10 bug smoke hôm nay với Jira

6 bug smoke chưa có trên Jira, 2 bug không phải lỗi (05, 07: Trinh xác nhận lúc 15:40), 1 bug chỉ có một phần (BUG-SMOKE-06), 1 bug trùng với COR-185 đã Done nhưng lỗi còn. Nguồn: docs/bugs/2026-12-04-smoke-e2e.md.

| Bug smoke | Mức | Trên Jira | Đề xuất |
| --- | --- | --- | --- |
| BUG-SMOKE-01 Quyền trên TEST không khớp vai trò | Cao (cấu hình) | Chưa có (chỉ có COR-114 về cờ phân quyền) | Raise mới, hoặc xử lý như việc cấu hình tài khoản |
| BUG-SMOKE-02 Costing gửi Origin/Destination null | Trung bình | Chưa có | Raise mới |
| BUG-SMOKE-03 Total Buying Cost (VND) cộng thẳng số USD | Trung bình | Chưa có (liên quan COR-72 đã Done) | Raise mới, link COR-72 |
| BUG-SMOKE-04 Grand Total trên lưới Order sai đơn vị | Trung bình | COR-185, đã Done | Mở lại COR-185 hoặc raise mới link tới nó |
| BUG-SMOKE-05 Receive không tự tạo Booking confirm | Cao | Chưa có | Không raise: đúng nghiệp vụ, Ops nhấn Create Booking Confirm mới sinh BC (Trinh 04/12). BR-BKG-01 cần sửa |
| BUG-SMOKE-06 Convert to Shipment lỗi 500 khi thiếu ETD; ETD/ETA ở Create BC không lưu | Cao | Một phần: COR-277 chỉ nói ràng buộc ETD/ETA khi submit | Raise mới phần lỗi 500 và ETD/ETA không lưu |
| BUG-SMOKE-07 AR của Freight Job không có Lock/Unlock | Cao | Chưa có | Không raise: đúng nghiệp vụ, Lock/Unlock được thay bằng Billable (Trinh 04/12). BR-ARAP-05 cần sửa |
| BUG-SMOKE-08 selling_price cộng thẳng số USD khi Send to Quoting | Trung bình | Chưa có | Raise mới, chung gốc với 03 |
| BUG-SMOKE-09 Job từ Convert Batch nhân Gross Weight, CBM với số kiện | Cao | Chưa có | Raise mới theo BR-CSL-05 |
| BUG-SMOKE-10 Charge Code của Consol luôn rỗng | — | Không cần | Đã rút lại (lỗi do test, Trinh xác nhận 04/12) |

## Việc cần làm trên Jira (chờ Trinh duyệt)

1. Chuyển COR-270 và COR-271 về Reopen, kèm kết quả retest ở trên. Mở lại COR-185.
2. Raise 6 bug smoke còn thiếu, theo mẫu: tiền điều kiện, bước làm, mong đợi (kèm mã BR), thực tế, mã chứng từ, môi trường.
3. Chỉ tester được chuyển sang [SIT] Test Done, và phải có comment kết quả (như COR-221 đang làm). Tester test lại COR-278.
4. Người raise bổ sung bước làm, mong đợi, thực tế cho 15 bug ở phần trên.
5. Chuyển 8 mục CR sang Task. Tách Severity khỏi Priority.
6. Dọn các mục treo từ 17/11: COR-3, COR-57 (Reopen), COR-59, COR-46, COR-17 (UAT Testing).
7. Bổ sung comment xác minh cho 12 Bug Done chưa có, ưu tiên COR-227, COR-215, COR-95.
