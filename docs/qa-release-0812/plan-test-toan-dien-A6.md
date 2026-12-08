# Plan test toàn diện FMS và rà soát toàn bộ app (vai A6)

05/12/2026 · Trinh (Lead) · bản gốc: tab "Plan test toàn diện (A6)" trong Claude Doc [FMS – Quy trình QA/QC và kế hoạch test release 08/12](https://claude.ai/artifact/A6vqAbgQB49e16zacLCNGe). File này là bản xuất md, kèm phụ lục danh sách menu đầy đủ.

Plan này phủ toàn bộ menu FMS trên TEST (14 nhóm, 117 mục menu ngoài Dashboard, kiểm 13:40 05/12), chia ba mức: P1 là 8 nhóm nằm trên hai luồng FCL/Air và LCL, phải test xong trước Go/No-Go 14:00 08/12; P2 là màn hỗ trợ, chỉ chạy smoke; P3 để sau release. Đến 05/12, lớp E2E và các mảng rủi ro cao đã có kết quả nhưng còn lỗi nặng ở chi phí, chuyển trạng thái và Split/Merge; các màn P2 hầu như chưa test lại từ đợt khám phá 02/12.

Việc A6 tới 08/12: rà lại menu thực tế (xong 13:40 05/12), chạy smoke một lượt các màn P2 khi TEST ổn định, và giữ ma trận phủ làm nguồn chung cho báo cáo Go/No-Go.

## Phạm vi và nguồn

"Rà soát trên PN" được hiểu là đi qua toàn bộ phần mềm FMS trên TEST `https://oxenone-admin.alfinac.com/`, không chỉ module Partner.

- **Chỉ đọc trên TEST**, trừ khi cần tạo dữ liệu mới có tiền tố `AUTO_A6`. Không sửa master data dùng chung, không cập nhật Jira.
- **Thứ tự tin cậy khi các nguồn lệch nhau**: nhật ký quyết định > hành vi thực tế đã được Trinh xác nhận > biên bản demo 29/10–12/11 > Confluence > testcase cũ.
- **Nguồn**: menu thực tế của test1 (APP_ADMIN) 05/12; đợt khám phá 02/12 (`docs/exploratory/`); Bức tranh nghiệp vụ (BR-xx); testcase mới 130 case P1 (89 FCL/Air, 41 LCL) trong `testcases/`; bộ cũ 27 file khoảng 6.000 case (tham khảo); kết quả A1–A5.
- **Ngoài phạm vi đợt này**: API, DB, hiệu năng (khoảng 280 case cũ), theo quyết định 04/12.

## Inventory chức năng theo menu

So với đợt khám phá 02/12: Service Job tách thành nhóm riêng; Booking confirmation có Split và Merge; Consol Batch có Split / Merge Batch; Billing có thêm Invoicing và Receipts & Payments; Document Management đổi thành Document Workspace và 3 màn duyệt; BL/AWB và Purchase Order không còn trên menu. Mục có dấu * là app tự đánh dấu.

| # | Nhóm menu | Mục menu thực tế | Ưu tiên | Loại test chính | Testcase có sẵn |
| --- | --- | --- | --- | --- | --- |
| 1 | Booking Management | Order: Search, Create, View, Amend. Booking Confirmation: Search, Create, Split, Merge, Edit, View. Carrier Booking: Search, Create, Edit, View | P1 | E2E, chuyển trạng thái, hủy dây chuyền BR-ORD-04, BR-BKG-05..07 | TC_ORD 16, TC_BKG 14, TC_CBK 6, testcase A5 Split/Merge |
| 2 | Freight Management | Consol, Consol Schedule, LCL Consol Batch (có Split / Merge Batch), Freight Job | P1 | E2E, W/M, phân bổ Consol, chuyển trạng thái | TC_JOB 15, TC_CSL 23, TC_ALC 2; TC cũ Freight Jobs 293, Master Consol 239 |
| 3 | Billing & Accounting | Accounts: AR, AP, Summary, SOA. Invoicing: AR Invoice, AP Invoice. Receipts & Payments: Receipt, Payment Proposal*, Payment Voucher* | P1 AR, AP, Summary, Invoicing, Receipt (Trinh chốt 05/12, vai A4); P3 SOA, Payment* | Tính toán theo sample DN, Mark Billable | TC_ARAP 19; 4 sample của A4 |
| 4 | Shipment | Search, Create, Edit, View (Task, Event, milestone, Documents) | P1 | E2E, chuyển trạng thái, truy vết BR-ORD-05 | TC_SHP 5; ma trận A3 |
| 5 | Service Job | Search, Create, Edit, View | P1 phần tự sinh và AR/AP; P2 còn lại | E2E nhiều service, Owner, AR/AP | TC_SVC 2; TC cũ Service Jobs 107 |
| 6 | Sales & Quotation | Lead; Inquiry (Search, Create, Edit, View, Reviewing, Manual Reviewing); Quotation (Search, Create, Edit, View) | P1 Inquiry, Quotation; P3 Lead | E2E, Costing/Pricing, margin, version, Accept | TC_INQ 1, TC_QUO 14; TC cũ Inquiry v2 276, Quotation 2 553 |
| 7 | Partner Management | Search, Create, Edit, View | P1 tạo khách, kiểm trùng; P2 còn lại | Validation, BR-PAR-01..05 | TC_PAR 3; TC cũ Partner 129 |
| 8 | Approval Management | Task Approval Management | P1 | Duyệt margin, Incidental | Chưa có |
| 9 | Rate & Cost Management | Tariff; Rate & Cost (Cost Search, Manage Cost); Commission | P2 Rate & Cost; P3 Tariff, Commission | Smoke, tra giá dùng trong Quotation | TC cũ Rate & Cost, Tariff, Commission |
| 10 | Document Management | Document Workspace, Pending Document Approval, Unlock Request Approval, Transfer Ownership | P1 (Trinh chốt 05/12: thuộc release), vai A10 | Chức năng: upload, luồng duyệt, mở khóa, chuyển quyền sở hữu, phân quyền duyệt | TC cũ Document 202 |
| 11 | System Administration | User Portal; Staff, Role, Approval Role, User Approver, Action Permission; Sales Config (Lead Score, Cargo Acceptance); Document Config; OCR; Transaction Log | P2 phân quyền, người duyệt, Cargo Acceptance; P3 còn lại | Phân quyền, cấu hình ảnh hưởng luồng | TC cũ Document-Config |
| 12 | Dashboard | Quick actions, 5 thẻ số, Exceptions, My Work Queue, Notes, Recent Shipments | P2 | Smoke, đối chiếu số thẻ | Chưa có |
| 13 | Activity | Search Interaction, Create Interaction | P3 | Smoke | TC cũ Communication & Log |
| 14 | Case Management | Case Search, View Case Detail*, Case Assignment* | P3 | Smoke | Chưa có |

## Cách xếp ưu tiên rủi ro

Chấm theo hai trục: tác động nếu lỗi (tiền, dữ liệu, chặn luồng) và khả năng lỗi (mới đổi sau demo, đã có bug, nhiều liên kết). Hai trục cao thì P1.

| Mức | Điều kiện | Cách test tới 08/12 | Tiêu chí xong |
| --- | --- | --- | --- |
| P1 | Trên luồng FCL/Air hoặc LCL, tính tiền, BR đổi sau demo, hoặc đã có bug P1 | Đủ testcase P1, E2E, retest trên build cuối | 100% case chạy, Pass ≥ 95% |
| P2 | Màn hỗ trợ (master data, cấu hình, phân quyền, upload) hoặc có lỗi đợt 02/12 | Smoke một lượt: mở, tìm, xem, một thao tác chính | Mỗi màn có Pass/Fail |
| P3 | Không trên luồng release, dev còn làm, hoặc đã ghi ngoài phạm vi | Không chạy đợt này | Có trong backlog test |

## Loại test

| Loại | Áp dụng cho | Ai chạy |
| --- | --- | --- |
| E2E nghiệp vụ | FCL, Air (nhập, xuất), LCL từ Inquiry đến AR/AP | A1, A5 |
| Chức năng và validation | Mọi màn P1, View/Edit/Save/Cancel (BR-JOB-06) | Theo vai module |
| Chuyển trạng thái, hủy dây chuyền | Order, BC, Shipment, Job, Consol, Consol Batch, Task/Event | A3, A5 |
| Tính toán tiền | W/M, phân bổ Consol, 1:6000, tỷ giá, margin, tổng AR/AP | A4 |
| Truy vết dữ liệu | Quotation → Order → BC → Shipment → Job (Parties, Contact, ETD/ETA, Currency) | A1, A6 |
| Phân quyền | Sales, Pricing, Operation, Manager, APP_ADMIN | A6 |
| Smoke màn hình | Màn P2 | A6 |
| Retest, regression | Bug Jira, smoke, A3–A5 | A2 và vai gốc |

Không làm đợt này: API, DB, hiệu năng, bảo mật chuyên sâu, đa trình duyệt, Customer portal.

## Tiêu chí vào, ra, tạm dừng

- **Vào**: TEST mở và đăng nhập được, số build ghi vào kết quả; smoke FCL tạo được Shipment; testcase P1 có trong repo (quy tắc chưa chốt → Blocked, không log bug).
- **Ra (đề xuất Go)**: 100% E2E P1 đã chạy, Pass ≥ 95%; không còn Blocker/Critical; Major ≤ 5 có cách làm vòng được PO chấp nhận; module P1 chạy ≥ 90%, mỗi màn P2 có kết quả smoke; số Job/AR/AP 4 sample khớp DN hoặc có mã bug được Lead chấp nhận; smoke hai luồng xanh ít nhất một lần trên build cuối.
- **Tạm dừng**: TEST sập hoặc 503 quá 30 phút; smoke FCL không tạo được Shipment; build đổi giữa lượt chạy.

## Ma trận phủ (cập nhật 12:40 08/12)

Tổng hợp từ tracker và kết quả các vai A1–A10 đến 12:40 08/12. Mảng nào chưa có kết quả mới thì giữ nguyên như bản 05/12.

| # | Mảng | Phủ | Vai | Kết quả |
| --- | --- | --- | --- | --- |
| 1 | E2E FCL | Đã test có lỗi | A1 | Smoke 05/12 đạt. Lượt GĐ0 08/12 11:16 đỏ ở bước Costing (BUG-QUO-05 Cao, Q-2612-0079) |
| 2 | E2E LCL | Đã test có lỗi | A1 | BUG-SMOKE-15 phân bổ By CBM; 08/12 cũng đỏ ở Costing (BUG-QUO-05) |
| 3 | E2E Air xuất C00001266 | Đã test có lỗi | A5 | Chạy hết chuỗi đến AR/AP. AP khớp; AR lệch (BUG-AIR-01 gộp vào NEW-COST-01); BUG-AIR-02 rule RISK_REVIEW |
| 4 | E2E Air nhập C00001240 | Chưa test | A4, A5 | Chưa có lượt chạy |
| 5 | Chi phí 4 sample DN | Đã test có lỗi | A4 | NEW-COST-01..09, BUG-FIN-01/02; BUG-SMOKE-03/08 đã fix (retest 08/12) |
| 6 | Chuyển trạng thái | Đã test có lỗi | A3 | Automation 12 test: 2 đạt, 8 đỏ đúng BUG-STS-01..07, 2 skip |
| 7 | Split/Merge Booking confirm | Đã test có lỗi | A5 | 23/23 case: 17 đạt, 6 lỗi; BUG-SPL-01, BUG-SPL-02 (Major) |
| 8 | Consol Batch Split/Merge, Cancel | Đã test có lỗi | A5, A8 | Batch không có Cancel (BUG-CSL-01, gộp BUG-A8-11) |
| 9 | Cancel/Reject Order ↔ BC | Đã test đạt | A5 | Hủy dây chuyền sau Split/Merge đúng luật Trinh chốt 05/12 |
| 10 | Jira retest | Đang test | A2 | COR-282 đạt, COR-285 đạt một phần; còn COR-256, 262, 263, 264; 9 bug chờ quyền ghi |
| 11 | Inquiry, Quotation | Đã test có lỗi | A9, Quotation | A9 18/18 case P1 (14 đạt). Mix currency 08/12 đạt. Còn BUG-QUO-05 Cao (lưới Costing mất dữ liệu), BUG-QUO-07 |
| 12 | Order, Booking confirm | Đã test có lỗi | A7 | 36 case: 18 đạt, 5 lỗi, 5 Blocked (thiếu Operator thứ hai, tài khoản Customer portal), 8 dẫn A5 |
| 13 | Carrier Booking | Đã test có lỗi | A7 | BUG-A7-04..06 |
| 14 | Shipment, Freight Job, Service Job | Đã test có lỗi | A8 | 45 TC đều có kết quả; 15 lỗi; SHP_004/005 lỗi (BUG-A8-14/15) |
| 15 | Consol, Schedule, Batch | Đã test có lỗi | A8 | CSL_019/020/021 Blocked (BUG-A8-16 Cao: không có Arrival notice, in B/L, AWB); CSL_001–003 chờ BA |
| 16 | AR/AP, Invoice, Receipt, VAT | Đã test có lỗi | A4 | Receipt 65 TC: 49 đạt, 12 lỗi, 3 chưa chạy. VAT 16 TC: 9 đạt, 3 lỗi. Invoice đạt; SOA không cập nhật số (BUG-FIN-10) |
| 17 | Partner | Đã test có lỗi | A9 | Tạo khách, kiểm trùng đã chạy; lỗi 02/12 còn |
| 18 | Approval Management | Đã test có lỗi | A9 | BUG-APR-01, BUG-APR-06 Cao (phí phát sinh không có task duyệt); TC_APR_025 chờ sale01 |
| 19 | Document Management | Đang test | A10 | 43 case P1; đã chạy 8 đạt; BUG-DOC-01..09 (06, 07 Cao); chờ file thật và user thứ hai |
| 20 | Phân quyền theo vai | Ngoài phạm vi | A6 | Để sau release: TEST không có tài khoản theo vai, Trinh 08/12 14:18 "admin là đủ". Chạy bằng admin; case âm theo vai không test được |
| 21 | Màn P2 và Dashboard | Đã test có lỗi | A6 | 11 màn mở được, 4 lỗi nhẹ. Dashboard 08/12: 3/5 thẻ đếm cả bản ghi đã đóng hoặc hủy (BUG-DSH-01..03) |
| 22 | Màn P3 | Ngoài phạm vi | – | Để sau release; Tariff đã test thêm 07/12 (BUG-TRF-01..03) |

## Lịch

| Thời điểm | Việc | Vai |
| --- | --- | --- |
| T7 05/12 trước 15:00 | Inventory menu, plan phủ, gửi danh sách module chưa có vai cho điều phối | A6 |
| T7 05/12 16:00 | Điều phối chia module chưa có vai thành A7+ | Claude điều phối |
| CN 06/12 | Testcase module P1 còn trống: Order, BC, Carrier Booking, Shipment, Freight Job, Service Job | A6 hoặc A7+ |
| T2 07/12 trước 12:00 | Smoke màn P2 | A6 |
| T2 07/12 17:00 | Kết quả lượt chính; cập nhật ma trận phủ | A1–A6 |
| T2 07/12 18:00 | Code freeze (chưa có dev xác nhận) | Dev |
| T3 08/12 08:00–12:00 | Smoke, retest P1, regression trên build cuối | A1–A6 |
| T3 08/12 12:00 / 14:00 | Đề xuất / quyết Go/No-Go | Claude / Trinh |
| Tuần 09–18/12 | P3, API/DB tách riêng, mở rộng automation sang module P1 | Team |

## Rủi ro và câu hỏi mở

- TEST chập chờn 13:38–13:50 05/12 (503, "Your account has not been configured", lỗi 500 ở Inquiry Search): case lỗi do server đánh Blocked, không log bug.
- Chưa có build release và giờ code freeze chưa được dev xác nhận.
- Khoảng 70 case module P1 chưa có người chạy.
- Tài khoản test thiếu quyền (sale01, operator01), thiếu mật khẩu operator02.
- Đã chốt 05/12: Invoicing và Receipt trong release, giao A4. Vai mới: A7 Booking, A8 Freight/Shipment, A9 Sales/Partner/Approval; A6 giữ smoke P2 và ma trận phủ. Trinh chốt 05/12 17:17: Document Management thuộc release (P1, vai A10); phân mức P1/P2/P3 được duyệt. Câu hỏi còn: Sau Merge Consol Batch, batch gốc còn tồn tại không?

## Kết quả smoke P2 (05/12 17:25, test1, chỉ đọc)

11 màn P2 mở được, không lỗi 500, 403 hay Network Error; 3 lỗi nhẹ và 1 nghi lỗi, không chặn luồng. Lỗi 500 ở Inquiry Search lúc 13:40 không lặp lại.

| Màn | Kết quả | Ghi chú |
| --- | --- | --- |
| Dashboard | Lỗi (08/12) | Thẻ 05/12: Inquiry 59, Quotation 155, Shipment 92, Booking 123, Revenue 5,94T VND. Đối chiếu 08/12 ở mục dưới |
| Cost Search | Pass | Customs 1, Freight 3, Trucking 2, Warehousing 1 |
| Manage Cost | Pass | |
| Staff Search | Pass | 18 user |
| Role Search | Minor | 16 role; tên role viết sai `ACCOUTING` / `Accouting` |
| Approval Role Assignment | Minor | Tiêu đề, nhãn tiếng Việt trong giao diện English |
| User Approver Assignment | Minor | Nhãn tiếng Việt (Gán, Gỡ, Lưu) |
| Role Action Permission | Minor | Nhãn tiếng Việt; route sai chính tả `manage-role-based-scree-permissions` |
| User Action Permission | Pass | |
| Cargo Acceptance Rule Config | Pass | 5 rule, có rule AUTO_A5 cho Air |
| Transaction Log | Nghi lỗi | Chỉ 1 bản ghi dù hôm nay có nhiều thao tác |


## Đối chiếu số thẻ Dashboard (08/12 12:15, test1, chỉ đọc)

Bộ lọc mặc định của Dashboard là 01–08/12. Số trên thẻ được so với tổng và trạng thái ở màn danh sách tương ứng.

| Thẻ | Số trên thẻ | Màn đích | Kết luận |
| --- | --- | --- | --- |
| ACTIVE INQUIRY | 68 | Inquiry Search: Sea 64 + Air 4 = 68 (60 PRICING, 8 NEW) | Khớp |
| ACTIVE QUOTATION | 169 | Quotation: NEW 18, PRICING 41, QUOTATION 1, NEGOTIATION 92, CLOSED 17; ô Open Quotations của chính màn này là 152 | Lệch: thẻ cộng cả 17 quotation đã đóng (BUG-DSH-01) |
| ACTIVE SHIPMENTS | 95 | Shipment: CREATED 92, CLOSED 3 | Lệch: thẻ "Running" cộng cả 3 shipment CLOSED (BUG-DSH-02) |
| ACTIONABLE BOOKING | 122 | Order: 122 (Confirmed 70, Ready 26, Draft 14, Cancelled 4, Submitted 4, Received 4). Booking confirm: 103 (Confirmed 72, Cancelled 17, Draft 14) | Lệch: thẻ "awaiting confirmation" bằng tổng mọi Order, kể cả Confirmed và Cancelled (BUG-DSH-03) |
| TOTAL REVENUE | 5,95T VND | Revenue (AR): Total revenue 5.945.172.074.482 VND | Khớp với màn AR. Nghi lỗi trong chính màn AR: Total revenue gấp khoảng 18 lần Actual 321,6 tỷ (BUG-DSH-04) |

Ghi nhận thêm trên màn Quotation: cột NEGOTIATION 92 nhưng ô Awaiting Customer chỉ 4; Open Pipeline 1.747.166.675.821.145 VND là số không hợp lý (có thể do quotation cũ lưu tổng sai, xem BUG-SMOKE-03). Chi tiết lỗi: `docs/bugs/2026-12-08-A6-dashboard.md`.

Phân quyền theo vai để sau release (Trinh 08/12 14:18: không cấp tài khoản theo vai, admin là đủ). A6 không còn việc mở.

## Phụ lục: 118 mục menu thực tế (test1, 13:40 05/12)

| Nhóm | Mục | Route |
| --- | --- | --- |
| Dashboard | Dashboard | `/dashboard` |
| Activity | Search Interaction | `/communication` |
| Activity | Create Interaction | `/communication/create` |
| Partner Management | Partner Search | `/partner-management` |
| Partner Management | Create Partner | `/partner-management/create` |
| Partner Management | Edit Partner | `/partner-management/edit` |
| Partner Management | View Partner Detail | `/partner-management/partner-detail` |
| Sales & Quotation > Lead | Lead Search | `/lead-management` |
| Sales & Quotation > Lead | Create Lead | `/lead-management/create` |
| Sales & Quotation > Lead | Edit Lead | `/lead-management/lead-detail/edit` |
| Sales & Quotation > Lead | View Lead Detail | `/lead-management/lead-detail` |
| Sales & Quotation > Inquiry | Inquiry Search | `/sale-management/inquiry` |
| Sales & Quotation > Inquiry | Create Inquiry | `/sale-management/inquiry/create` |
| Sales & Quotation > Inquiry | Edit Inquiry | `/sale-management/inquiry/edit` |
| Sales & Quotation > Inquiry | Inquiry Reviewing Search | `/sale-management/reviewing-inquiry` |
| Sales & Quotation > Inquiry | Manual Reviewing | `/sale-management/reviewing-inquiry/manual` |
| Sales & Quotation > Inquiry | View Inquiry Detail | `/sale-management/inquiry/inquiry-detail` |
| Sales & Quotation > Quotation | Quotation Search | `/sale-management/quotation` |
| Sales & Quotation > Quotation | Create Quotation | `/quotation/create` |
| Sales & Quotation > Quotation | Edit Quotation | `/quotation/edit` |
| Sales & Quotation > Quotation | View Quotation Detail | `/quotation/view` |
| Rate & Cost Management > Tariff | Tariff Search | `/rate-cost-management/tariff-management` |
| Rate & Cost Management > Tariff | Create Tariff | `/rate-cost-management/tariff-management/create-tariff` |
| Rate & Cost Management > Tariff | Edit Tariff | `/rate-cost-management/tariff-management/edit-tariff` |
| Rate & Cost Management > Tariff | View Tariff Detail | `/rate-cost-management/tariff-management/view-tariff-detail` |
| Rate & Cost Management > Rate & Cost | Cost Search | `/rate-cost-management/rate-management` |
| Rate & Cost Management > Rate & Cost | Manage Cost | `/rate-cost-management/editor` |
| Rate & Cost Management > Commission | Commission Search | `/rate-cost-management/commission` |
| Rate & Cost Management > Commission | Create Commission | `/rate-cost-management/commission/create-commission` |
| Rate & Cost Management > Commission | Edit Commission | `/rate-cost-management/commission/edit` |
| Rate & Cost Management > Commission | View Commission Detail | `/rate-cost-management/commission/view-detail` |
| Booking Management > Order | Order Search | `/booking/order-management` |
| Booking Management > Order | Create Order | `/booking/order-management/create` |
| Booking Management > Order | View Order Detail | `/booking/order-management/order-detail` |
| Booking Management > Order | Amend Order | `/booking/order-management/order-detail/edit` |
| Booking Management > Booking Confirmation | Booking Confirmation Search | `/booking/booking-confirmation` |
| Booking Management > Booking Confirmation | Create Booking Confirmation | `/booking/booking-confirmation/create` |
| Booking Management > Booking Confirmation | Split Booking Confirmation | `/booking/booking-confirmation/split` |
| Booking Management > Booking Confirmation | Merge Booking Confirmation | `/booking/booking-confirmation/merge` |
| Booking Management > Booking Confirmation | Edit Booking Confirmation | `/booking/booking-confirmation/edit` |
| Booking Management > Booking Confirmation | View Booking Confirmation Detail | `/booking/booking-confirmation/view` |
| Booking Management > Carrier Booking | Carrier Booking Search | `/booking/carrier-booking` |
| Booking Management > Carrier Booking | Create Carrier Booking | `/booking/carrier-booking/create` |
| Booking Management > Carrier Booking | Edit Carrier Booking | `/booking/carrier-booking/edit` |
| Booking Management > Carrier Booking | View Carrier Booking Detail | `/booking/carrier-booking/detail` |
| Shipment | Shipment Search | `/shipment-management/shipments` |
| Shipment | Create Shipment | `/shipment-management/create-shipment` |
| Shipment | Edit Shipment | `/shipment-management/shipments/edit` |
| Shipment | View Shipment Detail | `/shipment-management/shipments/detail` |
| Freight Management > Consol | Consol Search | `/freight/consol` |
| Freight Management > Consol | Create Consol | `/freight/consol/create` |
| Freight Management > Consol | Edit Consol | `/freight/consol/edit` |
| Freight Management > Consol | View Consol Detail | `/freight/consol/view` |
| Freight Management > Consol Schedule | Consol Schedule Search | `/freight/consol-schedule` |
| Freight Management > Consol Schedule | Create Consol Schedule | `/freight/consol-schedule/create` |
| Freight Management > Consol Schedule | Edit Consol Schedule | `/freight/consol-schedule/edit` |
| Freight Management > LCL Consol Batch | Consol Batch Search | `/freight/consol-batch` |
| Freight Management > LCL Consol Batch | Create Consol Batch | `/freight/consol-batch/create` |
| Freight Management > LCL Consol Batch | Edit Consol Batch | `/freight/consol-batch/edit` |
| Freight Management > LCL Consol Batch | View Consol Batch Detail | `/freight/consol-batch/view` |
| Freight Management > LCL Consol Batch | Split / Merge Batch | `/freight/consol-batch/split-merge` |
| Freight Management > Freight Job | Freight Job Search | `/freight/freight-job` |
| Freight Management > Freight Job | Create Freight Job | `/freight/freight-job/create` |
| Freight Management > Freight Job | Edit Freight Job | `/freight/freight-job/edit` |
| Freight Management > Freight Job | View Freight Job Detail | `/freight/freight-job/view` |
| Service Job | Service Job Search | `/freight/service-job` |
| Service Job | Create Service Job | `/freight/service-job/create` |
| Service Job | Edit Service Job | `/freight/service-job/edit` |
| Service Job | View Service Job Detail | `/freight/service-job/view` |
| Document Management | Document Workspace | `/document/doc-management` |
| Document Management | Pending Document Approval | `/document/pending-approve-management` |
| Document Management | Unlock Request Approval | `/document/unlock-request` |
| Document Management | Transfer Ownership | `/document/transfer-ownership` |
| Billing & Accounting > Accounts | Account Receivable (AR) | `/accounting/ar-revenue` |
| Billing & Accounting > Accounts | Account Payable (AP) | `/accounting/ap-expense` |
| Billing & Accounting > Accounts | Summary | `/accounting/commercial-summary` |
| Billing & Accounting > Accounts | SOA Search | `/accounting/soa` |
| Billing & Accounting > Accounts | Create SOA | `/accounting/soa/create` |
| Billing & Accounting > Invoicing | AR Invoice Search | `/accounting/ar-invoice` |
| Billing & Accounting > Invoicing | Create AR Invoice | `/accounting/ar-invoice/create` |
| Billing & Accounting > Invoicing | AP Invoice Search | `/accounting/ap-invoice` |
| Billing & Accounting > Invoicing | Create AP Invoice | `/accounting/ap-invoice/create` |
| Billing & Accounting > Receipts & Payments | Receipt Search | `/accounting/payment-receipt` |
| Billing & Accounting > Receipts & Payments | Create Receipt | `/accounting/payment-receipt/create` |
| Billing & Accounting > Receipts & Payments | Payment Proposal Search * | `/accounting/payment-request` |
| Billing & Accounting > Receipts & Payments | Create Payment Proposal * | `/accounting/payment-request/create` |
| Billing & Accounting > Receipts & Payments | Payment Voucher Search * | `/accounting/payment-voucher` |
| Billing & Accounting > Receipts & Payments | Create Payment Voucher * | `/accounting/payment-voucher/create` |
| Case Management | Case Search | `/request-hub/case-management` |
| Case Management | View Case Detail * | `/request-hub/case-management/detail` |
| Case Management | Case Assignment * | `/request-hub/case-management/assignment` |
| System Administration > User Portal Management | Registration Management | `/account-management/registration` |
| System Administration > User Portal Management | User Portal Search | `/account-management/users` |
| System Administration > User Portal Management | Create User Portal | `/account-management/users/create` |
| System Administration > User Portal Management | Profile Search | `/account-management/profile` |
| System Administration > User Portal Management | Create Profile | `/account-management/profile/create` |
| System Administration > User Portal Management | Account Transaction | `/account-management/transaction` |
| System Administration > Staff / Role & Permission | Staff Search | `/account-management-bee/staff-management` |
| System Administration > Staff / Role & Permission | Create User | `/account-management-bee/staff-management/create` |
| System Administration > Staff / Role & Permission | Edit User | `/account-management-bee/staff-management/edit` |
| System Administration > Staff / Role & Permission | Role Search | `/account-management-bee/role-management` |
| System Administration > Staff / Role & Permission | Create Role | `/account-management-bee/role-management/create` |
| System Administration > Staff / Role & Permission | Approval Role Assignment | `/account-management-bee/approval-role-assignment` |
| System Administration > Staff / Role & Permission | User Approver Assignment | `/account-management-bee/user-approver-assignment` |
| System Administration > Staff / Role & Permission | User Action Permission | `/account-management-bee/manage-user-based-screen-permissions` |
| System Administration > Staff / Role & Permission | Role Action Permission | `/account-management-bee/manage-role-based-scree-permissions` |
| System Administration > Sales Config | Lead Score Config | `/score-config` |
| System Administration > Sales Config | Cargo Acceptance Rule Config | `/sale-management/cargo-acceptance` |
| System Administration > Document Config | Document Type Search | `/document/document-type-config` |
| System Administration > Document Config | Create Document Type | `/document/document-type-config/create` |
| System Administration > Document Config | Document Global Config | `/document/document-global-settings` |
| System Administration > OCR | OCR Processing | `/ocr-management/info-handle-ocr` |
| System Administration > OCR | Group Email Management | `/ocr-management/group-email-management` |
| System Administration > OCR | Mail Template Management | `/ocr-management/mail-template-management` |
| System Administration > OCR | OCR Configuration Management | `/ocr-management/ocr-configuration-management` |
| System Administration > OCR | OCR Document Management | `/ocr-management/document-management` |
| System Administration | Transaction Log | `/transaction-log` |
| Approval Management | Approval Management | `/task-management` |
