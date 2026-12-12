# A9: lỗi Sales (Quotation), Partner, Approval Management (05/12)

| Mục | Nội dung |
|---|---|
| Ngày | 2026-12-05, 16:05–16:25 (giờ VN) |
| Môi trường | TEST `https://oxenone-admin.alfinac.com/`, tài khoản test1 (ADMIN) |
| Người test | Claude (vai A9) |
| Dữ liệu | Partner `SAINEWSGN` (Saigon Newport AUTO A9), Quotation `Q-2612-0062` (SEA FCL VNSGN → GBSOU, 2x20GP, remark AUTO_A9_QUO 20261205) |
| Phiếu chạy | `docs/qa-release-0812/testcases/TC-A9-Sales-Partner-Approval.md` |

TEST sập 13:57–15:50 (524, 503). Các lỗi dưới đây ghi lúc TEST đã chạy ổn, không phải lỗi môi trường.

## Approval Management (`/task-management`)

### BUG-APR-01 (High): Task Detail không có nút Approve/Reject

- Bước: mở Approval Management, chọn yêu cầu Pending Approval, bấm View Detail.
- Thực tế: Task `4644b1be-8891-4213-9952-6ec01e1ee1a0` (Tao tariff, Pending, operator01) và `08967bd6-e727-4374-a4d5-8308409c59c3` (Cap nhat thong tin Job Charges, Pending, test1) không có nút nào trong vùng chính.
- Mong đợi: người duyệt Approve/Reject được ngay trên Task Detail.
- Ảnh hưởng: 7 yêu cầu Pending không xử lý được từ màn này.

### BUG-APR-02 (Medium): Task Detail loại Tariff hiện JSON thô

- Thực tế: `/task-management/task-detail/4644b1be-…` hiển thị khối JSON (`ignoreWarning`, `tariff.tariffCode`, `conditions[].rules`…).
- Mong đợi: form đọc được (mã, tên, hiệu lực, điều kiện).

### BUG-APR-03 (Medium): Task Detail loại Job Charges hiện thông báo của Shipment

- Thực tế: `/task-management/task-detail/08967bd6-…` chỉ có "No revenue information yet. Please save the Shipment before entering selling charges."
- Cập nhật 08/12: màn này giờ hiện JSON thô (job_charge_id 96, JOB_2610_0005, LSS 5.000 USD, debtor P_2610_0013), không còn thông báo Shipment, vẫn không có nút duyệt. Lỗi chuyển thành giống BUG-APR-02.
- Mong đợi: hiện dòng phí cần duyệt, số Job/Shipment, người yêu cầu.

### BUG-APR-04 (Low): Phân trang và ngày hiển thị sai

- Footer luôn ghi "Showing 0 to 0 of 0 results" dù lưới có 10/24 dòng; nút trang sau bị khóa.
- Request Date hiện chuỗi ISO `2026-11-30T17:00:00.000+00:00` (giờ UTC, lệch 1 ngày so với giờ VN).

### Ghi nhận (không phải lỗi, đã báo Lead)

- Yêu cầu duyệt margin Quotation không xuất hiện trong Approval Management; duyệt ngay trên màn Quotation. Lead chọn test Approval theo màn thật (05/12 16:10).

## Quotation

### BUG-APR-05 (Low): Thông báo kiểm tra Create Tariff không nhất quán

- Bước: Create Tariff, Tariff Type Standard, có 1 rate line, không Condition, không Commodity → Submit; sau đó thêm Commodity "Hàng thường" → Submit.
- Thực tế: lần 1 báo "With Standard tariff type, at least one condition or commodity is required"; lần 2 (đã có Commodity) báo "At least one condition required".
- Mong đợi: một quy tắc duy nhất, thông báo đúng quy tắc.
- Ghi chú: sau khi thêm Condition POL = VNSGN, Submit tạo task "Tao tariff" Pending b46e0240-6893-42b8-8d82-f3bff40280c1, nhưng không duyệt được vì BUG-APR-01 → Tariff kẹt Pending.

### BUG-APR-06 (Medium): Phí Incidental chờ duyệt không có trong Approval Management

- Ngày: 08/12/2026, TC_APR_024. Người tạo test1, người duyệt trinhlt.
- Bước: Billing > Accounts > Revenue (AR) > SHP_2612_0040 > Add Incidental / Collect on behalf > Job AIR-2612-0008, Incidental Cost, HANDLING, "AUTO_A9_APR024 phi phat sinh", Debtor SAINEWSGN, 1 x 100.000 VND, thuế 8% > Save.
- Thực tế:
  1. Thông báo "Incidental charge created and sent for approval", phí #947 Pending approval, test1 chỉ còn View detail và Clone.
  2. Approval Management (cả test1 lẫn trinhlt) không có task cho phí này.
  3. trinhlt nhận thông báo ở chuông: "Phí phát sinh cần duyệt 1779 ... HANDLING #947 (Shipment SHP_2612_0040)". View details mở /shipment-management/shipments/detail/SHP_2612_0040?fin=AR&tab=incidental&charge=947&approve=947 nhưng màn mở ở tab Service Jobs, kèm cảnh báo "You are not responsible for this Shipment ... view only".
  4. Phải tự cuộn xuống, bấm Commercial AR, rồi tab Incidental charges mới thấy "Approval Mode: You can only approve or reject the incidental charge #947" với nút Approve/Reject.
- Mong đợi: yêu cầu duyệt có trong Approval Management cùng các loại khác; link thông báo mở thẳng tab Incidental với dòng phí cần duyệt; không hiện cảnh báo view only cho người duyệt.
- Ghi chú UX: form tạo ghi sẵn "Approved by: trinhlt" trước khi duyệt; người gửi không rút lại được yêu cầu.

### BUG-APR-07 (High): Link thông báo duyệt phí mở sai chỗ, người duyệt bị báo "view only"

- Ngày: 08/12/2026, trinhlt, phí #947 (SHP_2612_0040). Trinh xác nhận đây là vấn đề chính của luồng duyệt.
- Bước: đăng nhập người duyệt > chuông > "Phí phát sinh cần duyệt 1779" > View details.
- Thực tế: URL có ?fin=AR&tab=incidental&charge=947&approve=947 nhưng màn mở tab Service Jobs ở đầu trang, kèm cảnh báo "You are not responsible for this Shipment ... view only". Phải tự cuộn xuống, bấm Commercial AR > Incidental charges mới thấy dòng phí và nút Approve/Reject. Duyệt xong vẫn hiện "Approval Mode" và hai nút, nhưng bấm Approve/Reject lần nữa không có tác dụng (Trinh kiểm 08/12), nên không duyệt trùng được, chỉ gây rối mắt.
- Mong đợi: link mở thẳng tab Commercial AR > Incidental charges, cuộn tới và tô sáng dòng phí #947, nút Approve/Reject sẵn sàng; không hiện cảnh báo view only cho người được giao duyệt; sau khi duyệt ẩn Approval Mode.
- Vì sao High: đây là đường duy nhất để duyệt phí Incidental (xem BUG-APR-06), người duyệt mới dễ hiểu là không có quyền và bỏ qua.

### BUG-QUO-01 (High): Suggest Rate thêm dòng cost thiếu Charge Code, Unit, sai số lượng

- Bước: Q-2612-0062 có 2 dòng Equipment 1x20GP. Tab Costing → Suggest Rate → HUTIMEX Corporation (COST_2612_0014, Ocean Freight 20GP 800 USD) → Add to Buying Rate.
- Thực tế: dòng mới Charge Code trống, Unit trống, Qty = 1, Amount 800 USD.
- Mong đợi: Charge Code từ biểu giá, Unit 20GP, Qty = 2 theo Equipment → 1.600 USD.
- Ảnh hưởng: cost thiếu một nửa, margin bị thổi phồng.

### BUG-QUO-02 (High): Xóa được dòng giá bán kế thừa từ Costing

- Bước: Quotation ở PRICING_PREPARE, tab Pricing Prepare, dòng Seafreight kế thừa (Cost Rate 990). Bấm icon xóa → Confirm.
- Thực tế: dòng bị xóa và tự lưu ngay (Saved 16:18), tải lại vẫn mất; dòng thêm lại không còn Cost Rate. Sau đó Calculate hiện Selling 0 nhưng Profit +1.980 USD, Margin -100%.
- Mong đợi (BR-QUO-02): dòng kế thừa không xóa được; Profit khi Selling 0 phải là −1.980.

### BUG-QUO-03 (Medium): Thêm Commission rồi Calculate không tính lại Margin

- Bước: Deduction Adjustment → Add → Employee sale01, Fixed, 100 USD → Calculate (2 lần).
- Thực tế: Total Commission 100 nhưng thẻ Deduction Adj 0, Commission Summary 0, Margin giữ 34,3%. Chỉ khi sửa một giá bán rồi Calculate thì mới trừ (Net 179,20, Margin 9,1%).
- Mong đợi: Calculate luôn tính commission hiện có.
- Ảnh hưởng: có thể chốt giá với margin sai, lọt qua bước duyệt.

### BUG-QUO-04 (Low): Popup Record customer response không reset

- Bước: Q-2612-0062 v1 ghi Request Adjustment (Reason Code PRICE_HIGH, Note). Sau khi đi lại luồng v2, Mark as Sent → Record Customer Response.
- Thực tế: popup mở sẵn Request Adjustment, Reason Code và Note cũ.
- Mong đợi: popup mở trống, mặc định Accept như lần đầu.
- Ảnh hưởng: dễ ghi nhầm phản hồi khách.

### BUG-QUO-08 (Low): Pricing Prepare không tải dữ liệu ngay sau Send to Pricing

- Bước: Q-2612-0066, Costing 1 dòng 1.000 USD → Validate Costing → Send to Pricing → Confirm.
- Thực tế: tab Pricing Prepare hiện Total Buying Cost 0,00 và bảng Selling trống; tải lại trang thì có 1.000 USD và dòng Seafreight kế thừa.
- Mong đợi: hiện ngay dữ liệu kế thừa, không cần tải lại.

### BUG-QUO-09 (Low): Calculate báo dữ liệu bị người khác cập nhật sau Edit Pricing

- Bước: Q-2612-0066 ở QUOTING → Edit Pricing → Confirm (về PRICING_PREPARE) → Calculate ngay.
- Thực tế: báo lỗi "Dữ liệu đã được người khác cập nhật. Vui lòng tải lại trang."; tải lại thì làm tiếp được.
- Mong đợi: màn tự lấy bản mới sau thao tác của chính người dùng.

### BUG-QUO-07 (High): Khách Reject không cho Requote, báo giá đóng LOST

- Quy tắc (Trinh 05/12): khi khách báo Reject, user ghi nhận trên quotation đã gửi thì mới có Requote, Requote tạo version mới.
- Bước: Q-2612-0066 (QUOTING → Mark as Sent → NEGOTIATION) → Record Customer Response = Reject, Reason Code PRICE_HIGH, Note → Confirm.
- Thực tế: chuyển thẳng CLOSED/LOST, Read-only; không có nút Requote hay Rework Pricing (cả tab Quotation Builder); Versions chỉ có Version 1.
- Mong đợi: sau khi ghi nhận khách Reject có nút Requote, bấm tạo Version 2 để làm lại giá.
- Ghi chú: code app có nút "Rework Pricing" (API builder/rework) nhưng chỉ hiện khi backend trả can_rework = Y; chưa thấy ở trạng thái nào.

### Cần BA xác nhận

- Profit tính trên giá bán đã gồm VAT (OTHC 120 USD x2, tax 8% → 259,20 tính vào Profit).
- Đã chốt (Trinh 05/12): version Quotation chỉ tạo khi Request Adjustment; Send to Customer và Mark as Sent không tạo version. Không phải lỗi.
- Lý do Reject margin chỉ lưu trong Audit Trail, không hiện cho Sales trên màn Quotation.
- Đã chốt (Trinh 05/12): Recheck bỏ khỏi thiết kế; phản hồi khách chỉ có Accept / Request Adjustment / Reject.
- Dòng giá bán mới mặc định tiền tệ VND, Unit "Per Bill of Lading" dù Quotation dùng USD.

## Partner

### BUG-PAR-01 (Medium): Kiểm trùng tên Partner khớp theo từ chung

- Bước: Create Partner, nhập tên rồi rời ô.
- Thực tế: "SANME Company Limited" → popup khớp DANASGN (DA NA VI SERVICE AND TRADING COMPANY LIMITED) 91%, PACINTHPH 77%, SHASAFSHA 72%. "Saigon Newport AUTO A9" → khớp HANHOASGN (Tân Sơn Nhất TCS) 71%. Tiêu đề popup "Duplicate Lead Detected" trên màn Partner.
- Mong đợi (BR-PAR-01): chỉ cảnh báo khi tên thật sự gần giống; bỏ các từ chung (Company, Limited, Co., Ltd.) khi so; tiêu đề ghi Partner.

## Commission (08/12)

### BUG-COM-01 (Medium): Create Commission lỗi vẫn sinh task duyệt

- Bước: Create Commission AUTO_A9_COM01 (Inactive, Air, Customer SAINEWSGN, 1 dòng Employee sale01 Fixed 10 USD Per Shipment Monthly), để Valid From/To mặc định 08/12 → Create Commission.
- Thực tế: báo "Valid From and Valid To have passed", Commission không được tạo; nhưng Approval Management có task "Tao Commission" e0276ada-23b8-4121-8914-d03a3b49ebe0 (Approved, AUTO_APPROVED, valid_to 2026-12-08). Sửa Valid To 31/12 rồi tạo lại → task thứ hai f8e30b3a-8c67-4c71-be6f-d09be70fcb64.
- Mong đợi: lưu lỗi thì không sinh task duyệt.

### BUG-COM-02 (Low): Ngày mặc định bị coi là quá hạn, thiếu dấu bắt buộc

- Thực tế: Valid From/To mặc định là hôm nay nhưng bị báo "have passed". Partner Role, Partner ID, Payment Frequency báo "This field is required" nhưng nhãn không có dấu *.
- Mong đợi: ngày hôm nay hợp lệ; trường bắt buộc có dấu *.
