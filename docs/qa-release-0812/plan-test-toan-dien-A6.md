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

## Ma trận phủ hiện tại (13:30 05/12)

| # | Mảng | Phủ | Vai | Kết quả |
| --- | --- | --- | --- | --- |
| 1 | E2E FCL | Đã test đạt | A1 | Smoke 05/12 12:31 đạt; theo dõi BUG-14 Parties |
| 2 | E2E LCL | Đã test có lỗi | A1 | BUG-SMOKE-15 phân bổ By CBM theo KG |
| 3 | E2E Air xuất C00001266 | Đã test có lỗi | A5 | AP khớp; AR lệch BUG-AIR-01 |
| 4 | E2E Air nhập C00001240 | Chưa test | A4, A5 | |
| 5 | Chi phí 4 sample DN | Đã test có lỗi | A4 | 7 lỗi cũ, NEW-COST-01..09 |
| 6 | Chuyển trạng thái (28) | Đã test có lỗi | A3 | 13/28 lỗi, BUG-STS-01..08 |
| 7 | Split/Merge Booking confirm | Đã test có lỗi | A5 | BUG-SPL-01, Merge thiếu ETD/ETA, Cancel BC lỗi Freight Service |
| 8 | Split/Merge Consol Batch | Chưa test | A5 | |
| 9 | Cancel/Reject Order ↔ BC | Đang test | A5 | |
| 10 | Jira retest | Đang test | A2 | 12 đạt; đề xuất reopen 4; 9 chờ quyền ghi |
| 11 | Inquiry, Quotation (module) | Đã test có lỗi | A6 | Khám phá 02/12: 7 lỗi, 29 nghi lỗi |
| 12 | Order, BC (module) | Chưa test | A6 | 30 case |
| 13 | Carrier Booking | Chưa test | A6 | 6 case |
| 14 | Shipment, Freight Job, Service Job (module) | Chưa test | A6 | 22 case |
| 15 | Consol, Schedule, Batch (module) | Đang test | A1, A3 | 23 case TC_CSL chưa chạy riêng |
| 16 | AR/AP invoice, Debit note, Receipt | Chưa test | A4 | Trong release 08/12 (Trinh chốt 05/12) |
| 17 | Partner | Đã test có lỗi | A6 | 02/12: 6 lỗi; QC-18 |
| 18 | Approval Management | Chưa test | A6 | |
| 19 | Phân quyền theo vai | Đã test có lỗi | A6 | Thiếu mật khẩu operator02 |
| 20 | Màn P2 | Đã test có lỗi | A6 | Smoke 05/12 17:25: 11 màn mở được; 3 lỗi nhẹ, 1 nghi lỗi |
| 21 | Màn P3 | Ngoài phạm vi | – | Để sau release |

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
| Dashboard | Pass | Thẻ: Inquiry 59, Quotation 155, Shipment 92, Booking 123, Revenue 5,94T VND; chưa đối chiếu với màn đích |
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

Còn lại: đối chiếu số thẻ Dashboard, phân quyền theo vai (cần tài khoản đúng quyền).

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
