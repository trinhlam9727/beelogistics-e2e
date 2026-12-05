# A7 – Module Booking: Order, Booking confirm, Carrier Booking

Vai A7 trong "Phân công team 05–08/12" và "Plan test toàn diện (A6)". Hạn chạy xong 17:00 thứ Hai 07/12/2026.
Môi trường: TEST https://oxenone-admin.alfinac.com/ (user test1, trình duyệt tích hợp của Claude trên máy Trinh). Dữ liệu tạo mới có tiền tố `AUTO_A7`.
Nguồn testcase: `testcases/TC-FCL-Air-E2E-va-module-P1.md` (TC_ORD_001..016, TC_BKG_001..014) và `testcases/TC-LCL-E2E-va-module-P1.md` (TC_CBK_001..006).

## Kỳ vọng đã chỉnh theo quyết định đã chốt

Testcase viết trước một số quyết định. Khi chạy, A7 dùng kỳ vọng mới dưới đây (nguồn: project memory, nhật ký quyết định).

| Case | Kỳ vọng cũ | Kỳ vọng dùng khi chạy | Quyết định |
|---|---|---|---|
| TC_ORD_006, 007, 010 | Order Rejected/Cancelled, Sales sửa rồi Submit lại | Order Rejected hoặc Cancelled quay về Draft để sửa, Submit lại được | Sơ đồ Order Trinh gửi 04/12 |
| TC_ORD_008 | Receive tự sinh BC ở Confirmed, không có Draft | Receive KHÔNG tự sinh BC. Ops nhấn Create → BC Draft → Confirm → BC và Order Confirmed | Trinh 04/12 15:40 |
| TC_BKG_010 | Cancel BC cuối cùng → Order Rejected | Order về thẳng Draft | Trinh 05/12 |
| TC_BKG_011, 012 | Order 003 = Rejected | Order 003 về Draft | Trinh 05/12 13:31 |
| TC_BKG_014 | BC C, BC D không còn | Giữ nguyên | Trinh 04/12 |

## Phân loại trước khi chạy

- TC_BKG_007..014 (Split/Merge): A5 đã phủ ngày 05/12 (BC_2612_0029 → 0042/0043; Merge 0047+0048 → 0049). A7 không chạy lại, chỉ dẫn kết quả A5.
- TC_ORD_002, 004, 005 cần ít nhất 2 user role Operator. Trình duyệt chỉ có test1 (APP_ADMIN). Nếu không có tài khoản Operator thì ghi Blocked.
- TC_ORD_015, 016 cần tài khoản Customer portal của khách. Nếu không có thì ghi Blocked.

## Kết quả

Trạng thái: Pass / Fail / Blocked / Not run / Covered A5.

| Case | Tiêu đề ngắn | Kết quả | Dữ liệu | Ghi chú, bug |
|---|---|---|---|---|
| TC_ORD_001 | Valid from = ngày tạo, Valid to = +1 tháng | Pass | ORD_2612_0049 (id 126) | Tạo 05/12: Valid 2026-12-05 → 2027-01-05 |
| TC_ORD_002 | Submit gửi thông báo mọi Operator | Blocked | Cần user Operator thứ 2, chỉ có test1 | |
| TC_ORD_003 | Receive ghi Received by | Pass (có câu hỏi) | ORD_2612_0049 | Received by = test1. Trạng thái sau Receive là **Ready**, không phải Received (Q-A7-01) |
| TC_ORD_004 | Order đã nhận ẩn với Operator khác | Blocked | Cần user Operator thứ 2 | |
| TC_ORD_005 | Order chưa nhận hiện với mọi Operator | Blocked | Cần user Operator thứ 2 | |
| TC_ORD_006 | Reject Order Submitted, sửa, Submit lại | Pass | ORD_2612_0049 | Reject (lý do bắt buộc, nhập tự do) → Draft; thông báo "Order bị reject" kèm lý do. Sửa ETD 17→19/12, Submit lại → Submitted |
| TC_ORD_007 | Reject Order đã Received | Pass | ORD_2612_0049 | Ready → Reject → Draft |
| TC_ORD_008 | Receive → Create BC Draft → Confirm | Pass | ORD_2612_0049, BC_2612_0056 (id 117) | Receive không sinh BC. Create BC (dữ liệu lấy từ Order, phải chọn Carrier) → DRAFT. Confirm → BC CONFIRMED, Order Confirmed |
| TC_ORD_009 | Cancel Order → BC Cancelled | Pass | ORD_2612_0049, BC_2612_0060 (id 121) | Hộp xác nhận báo "Linked Booking Confirm / Carrier Booking will be cancelled too", không có ô chọn lý do. Order → Cancelled (không về Draft như khi Reject), BC → CANCELLED |
| TC_ORD_010 | Order Cancelled sửa và Submit lại | Pass (có lỗi nhỏ) | ORD_2612_0049 | Trên danh sách, Order Cancelled chỉ còn View Detail (Edit mờ). Phải mở chi tiết → nút Edit → Submit to Create thì mới Submit lại được → Submitted. Xem BUG-A7-01 |
| TC_ORD_011 | Không Cancel Order khi đã có Shipment | Pass | ORD_2612_0049 sau Convert BC_2612_0065 → SHP_2612_0041: list chỉ còn View Detail, không có Cancel | |
| TC_ORD_012 | Reject Order có BC → BC Cancelled | Pass | ORD_2612_0049, BC_2612_0056 | BC → CANCELLED, Order → Draft, cột Booking Confirm của Order bị xóa liên kết |
| TC_ORD_013 | Không Reject Order khi đã có Shipment | Pass | Như ORD_011: không có Reject khi đã có Shipment | |
| TC_ORD_014 | Nội bộ thấy cả Cancel và Reject | Pass | ORD_2612_0049 (Confirmed) | test1 thấy cả Reject và Cancel |
| TC_ORD_015 | Customer portal chỉ có Cancel | Blocked | Cần tài khoản Customer portal | |
| TC_ORD_016 | Khách Cancel trên portal → BC Cancelled | Blocked | Cần tài khoản Customer portal | |
| TC_BKG_001 | Cancel BC → Order Rejected | Pass theo quy tắc 05/12 | BC_2612_0062 (id 123), ORD_2612_0049 | Change Status → Cancel BC, lý do bắt buộc. BC → CANCELLED. Order về **Draft** (không phải Rejected), đúng quy tắc Trinh 05/12 "hủy BC cuối cùng → Order về Draft". Xem Q-A7-02 |
| TC_BKG_002 | BC không có Reject | Fail nhẹ | BC_2612_0056 | Không có thao tác Reject (Change Status chỉ có Confirm BC, Cancel BC; More Action: Print BC, Print & Send). Nhưng bộ lọc Status trên danh sách BC vẫn có **Rejected** (cùng Draft, Confirmed, Cancel, Split, Merged). BUG-A7-02 |
| TC_BKG_003 | BC đủ service, route chặng đầu | Pass (ghi chú) | BC_2612_0040: Main Sea, Additional Warehousing 1 dòng + Customs 2 dòng, route VNSGN→GBSOU ETD/ETA 31/12. Cột Service Type trên list BC để trống (BUG-A7-03) | BUG-A7-03 |
| TC_BKG_004 | Convert truyền Shipping type, service | Pass | BC_2612_0065 → SHP_2612_0041, Job SEA-2612-0046 (SEA/FCL). Convert lại BC đã link bị chặn "Booking Confirm already linked" | |
| TC_BKG_005 | Popup chọn Booking có Customer, ETD/ETA | Pass (ghi chú) | Popup có cột BC No, Customer ID, POL, POD, ETD, ETA, Status, Linked Shipment; lọc theo FASGARBHA đúng. Popup vẫn cho Select BC đã link (được chặn khi lưu) | |
| TC_BKG_006 | Đổi chuyến bằng Revise | Pass (khác tên nút) | BC_2612_0062 | Không có nút Revise; BC CONFIRMED vẫn mở Edit BC → đổi Vessel 002W → 003E → Update. Lưu được, BC vẫn CONFIRMED, Order vẫn Confirmed |
| TC_BKG_007..014 | Split/Merge | Covered A5 | | Xem testcase A5 (PR 5) |
| TC_CBK_001 | Tạo Carrier Booking không cần Order | Pass (có câu hỏi) | CBN_2612_0004 (id 49), Ref AUTO_A7_CBK01 | Form không có trường Order No. ONE, FCL, 1x40HC, ETD 11/12, ETA 01/01/2027, Trinh gắn file → Save thành công, trạng thái Pending. Attach files bắt buộc | Q-A7-03 |
| TC_CBK_002 | Full return date sau ETD bị chặn | Fail | Không có trường Full return date trên form tạo/xem (cả trong dòng Equipment) | BUG-A7-04 |
| TC_CBK_003 | Full return date = ETD được lưu | Fail | Như CBK_002, thiếu trường | BUG-A7-04 |
| TC_CBK_004 | Lưu khi trống mọi cut-off | Pass | CBN_2612_0004 | Cargo/Doc/VGM Cutoff và Get in Date đều trống, lưu thành công | |
| TC_CBK_005 | Nhãn cut-off đúng thuật ngữ | Fail (nhẹ) | Nhãn: Cargo Cutoff, Doc Cutoff, VGM Cutoff, "Get in Date". Kỳ vọng Gate-in, không có "Get in". Không thấy CY/Port cut-off (đạt) | BUG-A7-05 |
| TC_CBK_006 | Hủy Carrier Booking không hủy Booking khách | Fail | Không có thao tác Cancel: list chỉ View/Edit/Delete, detail chỉ Edit; trạng thái chỉ Pending/Confirm/Rejected, không có Cancelled | BUG-A7-06 |

## Nhật ký quyết định A7

| Ngày | Ai | Quyết định | Nguồn |
|---|---|---|---|
| 05/12 | Claude (A7), theo quy tắc Trinh đã chốt | Chỉnh kỳ vọng TC_ORD_006/007/008/010, TC_BKG_010/011/012 theo bảng trên | Sơ đồ Order 04/12; Trinh 04/12 15:40; Trinh 05/12, 05/12 13:31 |
| 05/12 | Claude (A7) | TC_BKG_007..014 không chạy lại, dẫn kết quả A5 | Phân công team 05–08/12 |
| 05/12 | Claude (A7) | TC_ORD_002/004/005, 015/016 ghi Blocked vì chỉ có test1, không có user Operator thứ 2 và tài khoản Customer portal | Thực tế TEST |
| 05/12 | Claude (A7) | Không tự gắn file giả bằng script vào Carrier Booking (auto mode chặn); CBK_001/004 chờ Trinh gắn file | Auto mode |
| 05/12 | Claude (A7) | Lỗi lúc TEST sập 13:52–15:20 không ghi bug | Trinh 05/12 13:38 |

## Nhật ký chạy

- 05/12 13:50 (giờ VN): bắt đầu. api.alfinac.com không phản hồi từ trình duyệt máy Trinh (fetch quá 15 s, app báo "Network Error"). Lỗi môi trường, không ghi bug. Hẹn thử lại.
- 05/12 14:15: API đã phản hồi nhưng app báo "Your account has not been configured" và 403 trên mọi trang (Dashboard, Order) với test1. Cùng triệu chứng sự cố TEST 13:38–13:50. Lỗi môi trường, không ghi bug. Thử lại 14:35.
- 05/12 14:37: trang TEST trả HTTP 503 Service Temporarily Unavailable. Lỗi môi trường. Thử lại 15:20.
- 05/12 15:20: TEST vẫn 503 / tải không xong. Dừng thử tự động; chạy tiếp khi Trinh báo TEST lên lại.
- 05/12 chiều: Trinh báo TEST lên lại và đăng nhập lại test1. Chạy TC_ORD, TC_BKG_001..006 trên ORD_2612_0049 (nhiều vòng Submit → Receive → Create BC → Confirm → thao tác).
- 05/12 16:30: chạy TC_CBK. Form tạo Carrier Booking bắt buộc Attach files; auto mode chặn việc tự gắn file giả bằng script, nên CBK_001/004 chờ Trinh gắn file. Form tạo nháp còn mở trên tab của trình duyệt.
- 05/12 17:16: Trinh gắn file BKG ONEYSGNE66931900.pdf, Claude bấm Save → CBN_2612_0004 Pending. CBK_001, CBK_004 Pass.

## Tổng kết

- 36 case: 18 Pass (một số có ghi chú), 1 Fail nhẹ BC, 4 Fail Carrier Booking, 5 Blocked (thiếu tài khoản), 8 Covered A5.
- Bug và câu hỏi: `docs/bugs/2026-12-05-A7-booking.md`.

## Việc còn lại (dừng 05/12 17:25 theo Trinh, chạy tiếp 06/12)

- TC_ORD_002, 004, 005: cần user role Operator thứ 2 trên TEST. Có user thì chạy lại.
- TC_ORD_015, 016: cần tài khoản Customer portal của khách.
- Chờ BA trả lời Q-A7-01, Q-A7-02, Q-A7-03 (xem `docs/bugs/2026-12-05-A7-booking.md`).
- Retest BUG-A7-04, 05, 06 (Carrier Booking) khi dev sửa.
- Dữ liệu còn trên TEST: ORD_2612_0049 (có Shipment SHP_2612_0041), CBN_2612_0004 (Pending).
