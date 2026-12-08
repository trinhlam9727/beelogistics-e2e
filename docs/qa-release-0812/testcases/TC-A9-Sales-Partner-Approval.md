# A9: Sales (Inquiry, Quotation), Partner, Approval Management

Người chạy: Claude (vai A9). Môi trường: TEST https://oxenone-admin.alfinac.com/ (test1; sale01 cho vai Sales). Dữ liệu tiền tố AUTO_A9.
Hạn: 17:00 T2 07/12/2026. Nguồn case P1: TC-FCL-Air-E2E-va-module-P1.md (TC_INQ_001, TC_QUO_001..014, TC_PAR_001..003).
Kết quả: Pass / Fail (mã bug) / Blocked (lý do) / Chưa chạy.

## 1. Kết quả chạy case P1

| Mã | Tên ngắn | Kết quả | Bằng chứng / ghi chú |
|---|---|---|---|
| TC_INQ_001 | RFQ ẩn Cargo, Equipment, Route | Pass | Chọn RFQ: Cargo, Equipment ẩn; không có lưới Route (chỉ chọn service). 05/12 16:12 |
| TC_QUO_001 | Request price, Pricing nhận Quotation | Pass | Q-2612-0062 v2: Validate Costing → Send to Pricing (xác nhận cost 1,980 USD) → PRICING_PREPARE, selling line kế thừa |
| TC_QUO_002 | Costing sang Pricing, chỉ sửa margin/giá bán | Pass | Q-2612-0062: dòng Costing sang Pricing Prepare, Cost Rate 990 chỉ đọc, sửa Selling 1.200 → Margin 21.21% (markup trên cost) |
| TC_QUO_003 | Không xóa dòng cost kế thừa | Fail (BUG-QUO-02) | Dòng selling kế thừa Costing có icon xóa, Confirm xong bị xóa và tự lưu (Saved 16:18), mất liên kết Cost Rate |
| TC_QUO_004 | Thêm dòng phí mới trong Pricing | Pass | Thêm OTHC 120 USD/20GP, Save, tải lại vẫn còn (qty tự = 2) |
| TC_QUO_005 | Quantity phí tính từ tổng cargo | Pass (có lỗi kèm BUG-QUO-01) | Dòng nhập tay Per Unit 20GP: Qty tự = 2 theo 2 dòng Equipment 1x20GP. Dòng lấy từ Suggest Rate: Qty = 1, Unit trống, Charge Code trống |
| TC_QUO_006 | Cargo trống Gross weight bị chặn | Pass | Save báo 'This field is required.' ở Gross Weight, không tạo Quotation |
| TC_QUO_007 | Cargo chỉ có Gross weight lưu được | Pass | Nhập Gross Weight 18.000 (Commodity, Qty có), lưu được → Q-2612-0062 |
| TC_QUO_008 | Margin đã trừ commission | Pass (kèm BUG-QUO-03) | Commission Fixed 100 USD (sale01) được trừ: Net Profit 279,20 − 100 = 179,20, Margin 9.1%. Nhưng lần đầu thêm commission rồi Calculate 2 lần vẫn không trừ (Margin giữ 34.3%), chỉ trừ sau khi sửa một giá bán |
| TC_QUO_009 | Margin dưới tối thiểu phải duyệt | Pass | Selling 1.000/20GP → Margin 9.1% < Min 15%: hiện 'Approval required', Send to Quoting disabled, Submit for Approval mở. Submit có ghi chú → Pending, màn khóa chỉ đọc. Không sinh yêu cầu trong Approval Management |
| TC_QUO_010 | Send to customer không tạo version (Trinh chốt 05/12) | Pass | Popup Send to Customer có mẫu email + PDF Q-2612-0062_v1.pdf, To trống. Không gửi thật (tránh gửi email ra ngoài). App ghi rõ: version mới chỉ tạo khi Request Adjustment/Rework |
| TC_QUO_011 | Mark as sent không tạo version (Trinh chốt 05/12) | Pass | Mark as Sent → NEGOTIATION, vẫn Version 1. Panel Versions: "A new version is created on Request Adjustment or Rework" |
| TC_QUO_012 | Accept cho tạo Order | Pass | Record Customer Response = Accept → ACCEPTED, nút Create Order mở form Order điền sẵn Quotation Q-2612-0062, Grand total 2,659.20 USD, khách SAINEWSGN. Không lưu Order |
| TC_QUO_013 | Need adjustment không tạo Order | Pass | Request Adjustment (Reason Code + Note) → Version 2, về DRAFT, Editable, không có Create Order; Version 1 Archived |
| TC_QUO_014 | Recheck không tạo Order | Không áp dụng | Trinh chốt 05/12: Recheck đã bỏ khỏi thiết kế. App có Accept / Request Adjustment / Reject |
| TC_QUO_015 | Khách Reject → user ghi nhận → Requote tạo version mới (Trinh chốt 05/12) | Fail (BUG-QUO-07) | Q-2612-0066: NEGOTIATION → Record Customer Response = Reject (PRICE_HIGH) → đóng thẳng LOST, Read-only, không có nút Requote/Rework, vẫn Version 1. Edit Pricing ở QUOTING cũng không tạo version |
| TC_PAR_001 | Cảnh báo trùng tên Partner | Pass (có nghi lỗi BUG-PAR-01) | Rời ô tên hiện popup 'Duplicate Lead Detected' có link ID (View) và Continues. Nhưng so trùng theo từ chung: 'SANME Company Limited' khớp DANASGN 91%; 'Saigon Newport AUTO A9' khớp TCS 71%. Tiêu đề ghi Lead trên màn Partner |
| TC_PAR_002 | Partner code tự sinh | Pass | Tên 'Saigon Newport AUTO A9', City HCM → Partner Code SAINEWSGN |
| TC_PAR_003 | Lưu khi trống Tax code, State, Zip | Pass | Trống Tax code, State, Zip vẫn lưu (Create general info success). Lưu ý: Partner Roles bắt buộc |

## 2. Bộ case Approval (theo màn thật, Lead chọn 05/12 16:10, chờ Lead duyệt)

Phạm vi: Approval Management (`/task-management`) gồm yêu cầu Tariff, Commission, Job Charges; duyệt margin Quotation làm trên màn Quotation. Người duyệt trên TEST: khi cần, gửi mã chứng từ và lý do cho Trinh.

| Mã | Loại | Tiêu đề | Bước chính | Mong đợi | Ưu tiên | Kết quả |
|---|---|---|---|---|---|---|
| TC_APR_001 | Smoke | Mở Approval Management, lọc theo Status và ngày | Mở màn, lọc Pending Approval, lọc khoảng ngày | Lưới đúng bộ lọc, phân trang đúng tổng | P1 | Fail một phần (BUG-APR-04) |
| TC_APR_002 | Workflow | Quotation margin dưới 15% phải gửi duyệt | Selling để margin < 15%, Calculate | Hiện "Approval required", Send to Quoting khóa, Submit for Approval mở | P1 | Pass (Q-2612-0062, 9.1%) |
| TC_APR_003 | Boundary | Margin ≥ 15% không cần duyệt | Margin 34.3%, Calculate | Submit for Approval khóa, Send to Quoting mở | P1 | Pass (lần 2 trên v2: margin 29.3%, đi thẳng QUOTING không cần duyệt) |
| TC_APR_004 | Workflow | Approve margin Quotation | Người duyệt mở Quotation Pending, Approve | Approval Status Approved, Send to Quoting mở | P1 | Pass (Trinh duyệt Q-2612-0062 → Approved, QUOTING) |
| TC_APR_005 | Workflow | Reject margin có lý do, Sales sửa lại | Reject kèm lý do; Sales sửa giá, gửi lại | Rejected kèm lý do; mở lại Pricing Prepare | P1 | Pass (kèm nghi vấn) — Q-2612-0066: Trinh Reject → Approval Rejected, quay lại PRICING_PREPARE Editable; sửa giá 1.200 (margin 20%) → Send to Quoting được. Lý do Reject chỉ thấy trong Audit Trail (reason = "."), không hiện trên màn Quotation |
| TC_APR_008 | Business | Quotation Pending khóa sửa giá | Mở Quotation Pending | Read-only, Save khóa | P1 | Pass |
| TC_APR_016 | Permission | Người gửi không tự duyệt Quotation của mình | test1 gửi duyệt rồi mở lại | Approve/Reject khóa với người gửi | P1 | Pass (test1) |
| TC_APR_020 | Workflow | Tạo Tariff sinh yêu cầu duyệt | Tạo Tariff mới (AUTO_A9), Submit for Approval | Có dòng "Tao tariff" Pending trong Approval Management | P1 | Pass (AUTO_A9_TRF01 → task b46e0240-6893-42b8-8d82-f3bff40280c1 "Tao tariff" Pending; nhưng không duyệt được do BUG-APR-01) |
| TC_APR_021 | Workflow | Duyệt yêu cầu Tariff từ Task Detail | View Detail yêu cầu Tariff Pending, Approve | Tariff Approved/Published, task Approved | P1 | Fail (BUG-APR-01: không có nút) |
| TC_APR_022 | UI | Task Detail hiển thị nội dung đọc được | View Detail từng loại | Form có thông tin nghiệp vụ, không JSON | P1 | Fail (BUG-APR-02, 03) |
| TC_APR_023 | Workflow | Tạo/cập nhật Commission sinh yêu cầu duyệt | Tạo Commission AUTO_A9 | Có dòng "Tao Commission" (Pending hoặc AUTO_APPROVED theo cấu hình) | P2 | Pass kèm lỗi (BUG-COM-01, BUG-COM-02) — 08/12: tạo AUTO_A9_COM01 (Inactive) → task f8e30b3a… "Tao Commission" AUTO_APPROVED. Lần Create bị lỗi ngày trước đó vẫn sinh task e0276ada… |
| TC_APR_024 | Workflow | Sửa Job Charges sinh yêu cầu duyệt | Thêm/sửa phí Incidental trên Job | Có dòng "Cap nhat thong tin Job Charges" Pending | P1 | Pass một phần (BUG-APR-06, BUG-APR-07), 08/12: thêm phí Incidental HANDLING 100.000 VND + 8% (AUTO_A9_APR024) cho SHP_2612_0040 / AIR-2612-0008 ở Revenue (AR) → báo "Incidental charge created and sent for approval", dòng phí Pending approval, Edit/Delete bị khoá; Approval Management không có task mới (task Job Charges mới nhất là 02/11). Người duyệt trinhlt nhận thông báo ở chuông "Phí phát sinh cần duyệt 1779"; View details mở Shipment SHP_2612_0040 nhưng ở tab Service Jobs, phải tự cuộn xuống, mở Commercial AR > Incidental charges mới thấy "Approval Mode" với nút Approve/Reject cho phí #947. Trinh (trinhlt) duyệt 08/12 → phí Approved, Billable, AR Ready (Billable) của SHP_2612_0040 = 100.000 VND (đúng). Task cũ 08967bd6 giờ hiện JSON (không còn thông báo Shipment) |
| TC_APR_025 | Permission | Người không có quyền không duyệt được | Mở Approval Management và phí Incidental chờ duyệt | Không thấy nút duyệt hoặc 403 | P2 | Không kiểm được đúng nghĩa (08/12, Trinh: chạy bằng test1). test1 là APP_ADMIN nên không thử được người thiếu quyền (TEST không có tài khoản theo vai trò, Trinh chốt 08/12). Ghi nhận bằng test1: Task Detail không có nút Approve/Reject (BUG-APR-01), phí Incidental Pending chỉ có View detail/Clone (BUG-APR-06), nên không ai duyệt được từ giao diện. Chạy lại khi có tài khoản theo vai trò và đã sửa BUG-APR-01/06 |

## 2b. Khảo sát màn Approval Management thật (test1, 05/12 16:10)

- Màn `/task-management` "Task Approval Management": lọc Status (Pending Approval, Approved, Rejected, Cancelled), Request Date From/To; lưới Task ID (UUID), Description, Status, Request User, Request Date, Note; nút View Detail.
- Có 24 yêu cầu, chỉ gồm 4 loại: Tao tariff (6, 1 Pending), Tao Commission (5), Cap nhat Commission (2), Cap nhat thong tin Job Charges (11, 6 Pending). **Không có yêu cầu duyệt margin Quotation nào**, dù Q-2612-0058 vừa được duyệt margin hôm nay (A5): duyệt margin đang làm trên màn Quotation, không qua Approval Management.
- Phần lớn Approved với Note AUTO_APPROVED.
- Task Detail của Tariff hiện JSON thô (tariffCode, conditions...), không có nút Approve/Reject. Task Detail của Job Charges chỉ hiện "No revenue information yet. Please save the Shipment before entering selling charges.", cũng không có nút duyệt.

Ghi chú Quotation: Minimum Margin trên TEST = 15%. Profit tính trên giá bán đã gồm VAT (OTHC 8%) — cần BA xác nhận.

## 3. Bug ghi nhận

| Mã | Mức | Mô tả | Bằng chứng |
|---|---|---|---|
| BUG-APR-01 | High | Task Detail không có nút Approve/Reject; yêu cầu Pending Approval không xử lý được từ Approval Management (test1 APP_ADMIN) | Task 4644b1be… (Tao tariff, Pending), 08967bd6… (Job Charges, Pending) |
| BUG-APR-02 | Medium | Task Detail loại Tariff hiển thị JSON thô thay vì form đọc được | /task-management/task-detail/4644b1be-8891-4213-9952-6ec01e1ee1a0 |
| BUG-APR-03 | Medium | Task Detail loại Job Charges hiện thông báo của tab Revenue Shipment, không có thông tin phí cần duyệt | /task-management/task-detail/08967bd6-e727-4374-a4d5-8308409c59c3 |
| BUG-QUO-01 | High | Suggest Rate thêm dòng Buying Rate không có Charge Code, Unit; Qty = 1 dù Quotation 2x20GP → cost thiếu (800 thay vì 1.600 USD) | Q-2612-0062, rate COST_2612_0014 HUTVNSGN002 |
| BUG-QUO-02 | High | Xóa được dòng Selling Price kế thừa từ Costing, tự lưu ngay; sau đó Calculate hiển thị Profit +1.980 khi Selling 0 (Margin -100%) | Q-2612-0062 |
| BUG-QUO-03 | Medium | Thêm dòng Commission rồi bấm Calculate không cập nhật Margin/Commission Summary; chỉ tính lại khi sửa giá bán → có thể gửi giá với margin sai | Q-2612-0062 |
| BUG-PAR-01 | Medium | Kiểm trùng Partner khớp theo từ chung (Company Limited) cho kết quả sai; popup ghi 'Duplicate Lead' | Create Partner |
| BUG-APR-04 | Low | Phân trang ghi "Showing 0 to 0 of 0 results" khi lưới có 10/24 dòng; Request Date hiện chuỗi ISO thô 2026-11-30T17:00:00.000+00:00 (lệch ngày so với giờ VN) | Màn Approval Management |
| BUG-QUO-04 | Low | Popup Record customer response giữ lại giá trị lần trước (Request Adjustment, Reason Code, Note) khi mở lại → dễ ghi nhầm phản hồi | Q-2612-0062 v2 |
| BUG-APR-05 | Low | Create Tariff (Standard) báo lỗi không nhất quán: lần 1 "at least one condition or commodity is required", thêm Commodity rồi lại báo "At least one condition required" | AUTO_A9_TRF01 |
| BUG-APR-06 | Medium | Phí Incidental chờ duyệt không có task trong Approval Management, người duyệt chỉ biết qua chuông thông báo | SHP_2612_0040, phí #947 (08/12) |
| BUG-APR-07 | High | Link "View details" trong thông báo duyệt phí Incidental mở Shipment ở tab Service Jobs (không mở tab Incidental, không tới dòng phí) và hiện cảnh báo "view only" cho người duyệt | Thông báo "Phí phát sinh cần duyệt 1779", phí #947 |
| BUG-QUO-08 | Low | Sau Send to Pricing, tab Pricing Prepare hiện Total Buying Cost 0 và không có dòng Selling; phải tải lại trang mới thấy dòng kế thừa | Q-2612-0066 |
| BUG-QUO-09 | Low | Sau Edit Pricing, bấm Calculate báo "Dữ liệu đã được người khác cập nhật. Vui lòng tải lại trang" dù chỉ một người sửa | Q-2612-0066 |
| BUG-COM-01 | Medium | Create Commission báo lỗi "Valid From and Valid To have passed" (không tạo Commission) nhưng vẫn sinh task duyệt "Tao Commission" AUTO_APPROVED với dữ liệu lần lỗi | Task e0276ada-23b8-4121-8914-d03a3b49ebe0 |
| BUG-COM-02 | Low | Create Commission: ngày mặc định Valid From/To = hôm nay bị báo "have passed"; Partner Role, Partner ID, Payment Frequency bắt buộc nhưng không có dấu * | AUTO_A9_COM01 |

