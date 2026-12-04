# FMS – Bức tranh nghiệp vụ cho đợt test release 08/12

Dec 4, 2026 · @Trinh

## Mục đích và nguồn

Tài liệu này là chuẩn nghiệp vụ duy nhất để team viết lại testcase cho release 08/12/2026. Chỗ nào khác với Confluence thì theo tài liệu này.

- **Phạm vi test**: hai luồng ưu tiên. Luồng 1 là hàng nguyên container và hàng Air: Inquiry → Quotation → Order → Booking → Shipment → Freight/Service Job → AR/AP. Luồng 2 là hàng lẻ LCL: Carrier Booking, Consol Schedule, Consol Batch, Booking, Shipment/Consol → Job → Consol Allocation AP → AR/AP.
- **Nguồn, theo thứ tự ưu tiên**: (1) quyết định trong 9 buổi demo từ 29/10 đến 12/11, có trích dòng trong `fms-qa/sources/meeting-notes-extract-raw.md`; (2) hành vi thực tế trên môi trường TEST; (3) Confluence CORE LOGISTIC, chỉ dùng khi hai nguồn trên không nói gì; (4) testcase cũ, chỉ để tham khảo cấu trúc màn hình.
- **Ngoài phạm vi đợt này**: Planning, Rate & Cost, Tariff, Reviewing, Commission, Dashboard. SOA chỉ chạy smoke.

## Bản đồ đối tượng nghiệp vụ

Shipment là gốc của mọi lô có vận chuyển. Job (Freight hoặc Service) giữ dữ liệu thực tế: hàng hóa, routing, AR/AP. Consol gom nhiều Job theo hãng tàu hoặc hãng bay.

| Đối tượng | Ai làm | Tạo từ | Liên kết | Ghi chú quan trọng |
| --- | --- | --- | --- | --- |
| Partner | Sales | Thủ công | Customer, Agent, Carrier (từ carrier master) | Kiểm tra trùng khi rời ô; mã tự sinh |
| Inquiry | Sales | Thủ công | → Quotation | Loại RFQ ẩn cargo, equipment, route |
| Quotation | Sales (Request price sang Pricing) | Inquiry hoặc tạo mới | → Order (chỉ khi khách Accept) | Có version mỗi lần Send/Mark as sent |
| Order | Sales tạo, Ops Receive | Quotation đã Accept | 1-1 với Booking | Hiệu lực từ ngày tạo đến +1 tháng |
| Booking (Booking confirm) | Ops | Ops nhấn Create sau khi Receive Order (BC ở DRAFT), nhấn Confirm thì thành CONFIRMED; LCL cần Consol batch ref | → Shipment | Chứa tất cả service đã confirm |
| Carrier Booking | Ops | Thủ công (sau này OCR) | Chỉ gắn với Consol, không gắn Order | Optional |
| Shipment | Ops | Booking (Convert), hoặc tạo trực tiếp | Cha của các Job | Không có Direction; không lưu cargo riêng; AR/AP = tổng các Job |
| Freight Job | Ops/Document | Tự sinh từ Shipment, hoặc tạo từ Consol, hoặc tạo riêng rồi gắn | Shipment, Consol | Có Direction; cargo, routing, AR/AP thực tế |
| Service Job (Trucking/Customs/Warehouse) | Ops theo phòng | Tự sinh theo service của Booking, hoặc tạo riêng | Shipment (nếu có vận chuyển) | Trường Owner để tính KPI; module riêng |
| Consol Schedule | Ops | Thủ công | Consol batch | ETD, ETA, transit time: có 2 thì tính ra cái thứ 3 |
| Consol Batch (LCL) | Ops | Thủ công, gắn Order | → Consol (Convert) | Optional; schedule optional |
| Consol | Ops/Document | Convert từ batch, tạo từ Job, hoặc tạo trực tiếp | Nhiều Job, 1 Carrier Booking | Draft → Lock → Close |
| AR/AP (dòng phí) | Ops nhập, Kế toán xử lý | Kế thừa từ Order/Quotation hoặc nhập trên lưới | Job; Consol allocation AP xuống Job | WIP → Lock → Post |
| Invoice / Debit note | Kế toán, Ops | Chọn các phí cùng Debtor | Job, Shipment, hoặc gom theo tháng | Khách confirm rồi mới thành hóa đơn VAT |

## Luồng 1 – Hàng nguyên container (FCL) và hàng Air

FCL và Air đi cùng một luồng. Order và Booking chỉ có **một main service** (Sea hoặc Air) cộng các service bổ sung (Trucking, Customs, Warehouse), và chỉ quản lý chặng đầu.

1. **Inquiry** (Sales): nhận yêu cầu khách. Loại RFQ ẩn cargo, equipment, route.
2. **Quotation** (Sales, có thể Request price sang Pricing):
   1. Costing chuyển sang Pricing. Chỉ sửa margin và giá bán; cost line không xóa được nhưng thêm được dòng mới.
   2. Quantity lấy từ tổng cargo. Chỉ gross weight là bắt buộc. Margin hiển thị sau commission, duyệt khi thấp hơn mức tối thiểu.
   3. Send to customer hoặc Mark as sent sẽ tạo version. Khách trả lời Accept, Need adjustment hoặc Recheck.
3. **Order** (Sales tạo, chỉ từ Quotation đã Accept): Submit → mọi user role Operator nhận thông báo → một người bấm **Receive** (ghi Received by; sau đó nhấn Create để tạo Booking confirm) hoặc **Reject**. Order không có bước Confirm riêng (sơ đồ 04/12).
4. **Booking** (Ops nhấn Create sau khi Receive Order; BC tạo ra ở DRAFT, nhấn Confirm thì BC và Order cùng chuyển CONFIRMED): chứa đủ các service đã nhận làm, bố cục giống Quotation. Nút **Convert to shipment**.
5. **Shipment**: Convert tạo Shipment và **tự sinh đủ Freight Job và Service Job** tương ứng. Chỉ có Customs, Trucking hoặc Warehouse (không vận chuyển) thì không tạo Shipment, chỉ tạo Service Job.
6. **Freight Job**: kế thừa dữ liệu Shipment, Booking và phí từ Order. Sửa được mọi trường trừ Shipment No. Nhập AR/AP trên lưới.
7. **Consol (Master)** cho FCL/Air: tạo từ Job (Consol ăn dữ liệu Job) hoặc gắn Job vào Consol có sẵn (Job giữ dữ liệu của mình). Carrier Booking optional.
8. **AR/AP**: Mark Billable phí → tạo invoice (debit note) theo cùng Debtor → khách confirm → hóa đơn VAT.

**Biến thể cần test riêng**

- FCL nhập hàng chỉ định (nominated): không có Order/Booking. Tạo Shipment trước → Freight Job → tạo Consol từ Job.
- FCL nhập free-hand: đi đủ Order → Booking → Shipment → Job.
- Báo giá có thêm Customs và Trucking: Convert phải sinh thêm Service Job gắn vào Shipment. Khai quan đầu nước ngoài do đại lý làm thì phí nhập trong Freight Job.
- Shipment có 2 Freight Job (ví dụ hub Singapore nhập rồi xuất leg 2): AR/AP của hai Job độc lập.

## Luồng 2 – Hàng lẻ (LCL)

Hàng lẻ có nhiều cửa vào (Consol batch, Order hoặc Shipment). Consol batch và Carrier Booking đều optional. Quy tắc then chốt là **dữ liệu lấy từ nơi tạo ra nó** và **không ghi đè mù**.

1. **Consol Schedule**: lịch gom hàng; nhập 2 trong 3 giá trị ETD, ETA, transit time thì hệ thống tính giá trị thứ 3.
2. **Consol Batch**: gắn nhiều Order, chọn schedule (optional), giữ cargo summary.
3. **Booking**: với LCL bắt buộc có Consol batch ref; chỉ tự điền các trường còn trống.
4. **Convert Batch → Consol**: popup cho phép tạo luôn Booking → Shipment → Freight Job cho các Order chưa có. Order đã có Shipment/Job thì chỉ gắn (báo "đã tồn tại"). Tất cả tự link vào Consol.
5. **Carrier Booking** (hãng tàu với mình, khác Booking của khách): gắn vào Consol. Popup chỉ hiện Carrier Booking chưa gắn. Khi gắn, hệ thống hiện **bảng so sánh** routing từng leg, cut-off, Carrier name với **Apply all / Keep current** (và checkbox từng dòng, dev đang xác nhận).
6. **Thứ tự ưu tiên dữ liệu Consol**: nhập tay > Consol batch > Carrier Booking. Hai nguồn khác nhau thì cảnh báo.
7. **Shipment / Freight Job**: Job tạo từ Shipment ăn theo Shipment; Job tạo từ Consol ăn theo Consol. Gắn thêm sau đó không tự đổi dữ liệu, mà hiện popup hỏi có đồng bộ không. Lô đến sau khi đã có Consol thì gắn thẳng vào Consol.
8. **Đối chiếu hàng**: tổng package, weight, CBM của các Job so với cargo/equipment của Consol. Lệch thì **cảnh báo**, không chặn, mỗi lần cập nhật.
9. **Consol**: Draft → Lock → Close. Hàng nhập tự Lock khi phát hành Arrival notice. In SI/Manifest, đẩy vào kho chứng từ.
10. **Consol Allocation AP → Job**: phân bổ chi phí Consol xuống từng Job.
11. **AR/AP** của Job: quantity theo số thực tế của Job, quy đổi W/M (ví dụ phí CFS tính theo W/M, không theo shipment).

**Biến thể cần test riêng**: LCL đơn lẻ không qua batch (Shipment → Consol trực tiếp); gắn nhầm Carrier Booking rồi detach; lô thêm vào Consol đã có.

## Vòng đời trạng thái

Mỗi chuyển trạng thái dưới đây là một testcase bắt buộc, cả đường đi hợp lệ lẫn đường bị chặn.

| Đối tượng | Từ | Hành động (ai) | Đến | Quy tắc |
| --- | --- | --- | --- | --- |
| Order | Draft | Submit (Sales) | Submitted | Thông báo tới mọi role Operator |
| Order | Submitted | Receive (Ops) | Received | Ghi Received by; order đã nhận chỉ người nhận thấy |
| Order | Submitted, Received | Reject (Ops) | Rejected → về Draft | Sales sửa rồi Submit lại |
| Order | Received (READY) | Create Booking confirm (Ops) | READY, có BC ở DRAFT | Ops nhấn Create, Booking confirm được tạo ở DRAFT |
| Booking / Order | BC DRAFT, Order READY | Confirm BC (Ops) | BC CONFIRMED, Order CONFIRMED | Trinh xác nhận 04/12 |
| Order | Bất kỳ, trước khi có Shipment | Cancel (khách hủy) | Cancelled | Booking hủy theo; vẫn edit và Submit lại được |
| Booking | Confirmed | Cancel do mình (không lấy được chỗ) | Cancelled | Order chuyển Rejected |
| Booking | Confirmed | Revise (đổi chuyến, sửa thông tin) | Confirmed | Order giữ nguyên. Booking confirm không có Reject |
| Booking | Confirmed | Convert to shipment | (liên kết Shipment) | Sau đó chỉ detach khỏi Shipment, giữ số Shipment |
| Carrier Booking | Active | Cancel | Cancelled | Độc lập với Booking của khách; có thể dùng lại cho lô khác |
| Consol | Draft | Lock (hoặc tự Lock khi có Arrival notice, hàng nhập) | Locked | Dữ liệu khóa |
| Consol | Locked | Close | Closed |  |
| Dòng phí AR/AP | WIP | Mark Billable (Ops kiểm tra xong) | Locked | Không có Lock/Unlock (chốt 04/12) |
| Dòng phí AR/AP | Locked | Phát hành hóa đơn (AR) / nhập hóa đơn NCC (AP) | Posted | Post date mặc định ngày tạo; backdate theo setting |
| Phí Incidental | Chờ duyệt | Approve / Reject kèm lý do (1 người duyệt) | Approved / Rejected | Người duyệt chỉ xem |
| Job | Open | Close (thủ công, có confirm) | Closed | Read-only toàn bộ, phí tự Lock |
| Job | Closed | Reopen (action) | Trạng thái trước đó |  |
| Job | Open | Cancel | Cancelled | Giữ lịch sử |
| Task | Pending | Tick hoàn thành | Completed | Deadline mặc định ngày tạo + 2 |

**Milestone của Shipment** (không phải trạng thái, chỉ hiển thị): Booking confirmed → Departure (xám khi là ước tính, xanh khi có actual) → Arrived/Departed tại từng cảng chuyển tải (ghi tên cảng) → Arrival at destination → Shipment completed. Release và các việc tương tự là event, không phải milestone.

## Quy tắc nghiệp vụ theo module

Mỗi testcase mới ghi mã BR mà nó kiểm. Cột Nguồn là buổi demo đã chốt quy tắc.

| Mã | Module | Quy tắc | Nguồn |
| --- | --- | --- | --- |
| BR-PAR-01 | Partner | Kiểm tra trùng khi rời ô tên: khớp từ 3–4 từ trở lên sau khi bỏ danh sách stop-word cấu hình được; popup có View và bỏ qua | 29/10 |
| BR-PAR-02 | Partner | Tax code, State, Zip không bắt buộc | 29/10 |
| BR-PAR-03 | Partner | Partner code tự sinh: 3 chữ đầu của 2 từ đầu + mã thành phố 3 chữ; Short name mặc định = Partner code | 29/10 |
| BR-PAR-04 | Partner | Shipping line/Airline lấy tên từ carrier master, mã read-only | 29/10 |
| BR-PAR-05 | Partner | Lịch sử thay đổi xem được trên UI | 12/11 |
| BR-INQ-01 | Inquiry | RFQ ẩn cargo, equipment, route | 31/10 |
| BR-QUO-01 | Quotation | Một user Sales làm tất cả; Request price để chuyển Pricing | 31/10 |
| BR-QUO-02 | Quotation | Costing chuyển sang Pricing; chỉ sửa margin và giá bán; không xóa cost line, được thêm dòng | 31/10 |
| BR-QUO-03 | Quotation | Quantity lấy từ tổng cargo; chỉ gross weight bắt buộc; Cargo ready date là một ô chọn ngày | 31/10 |
| BR-QUO-04 | Quotation | Margin hiển thị sau commission; dưới mức tối thiểu thì cần duyệt | 03/11 |
| BR-QUO-05 | Quotation | Send to customer / Mark as sent tạo version mới | 03/11 |
| BR-QUO-06 | Quotation | Khách trả lời Accept / Need adjustment / Recheck; chỉ Accept mới tạo được Order | 03/11 |
| BR-QUO-07 | Quotation | Lưới có dòng trống để nhập và icon Clone | 03/11 |
| BR-ORD-01 | Order | Hiệu lực từ ngày tạo đến +1 tháng | 05/11 |
| BR-ORD-02 | Order | Receive ghi Received by; danh sách tự lọc theo người nhận | 12/11 |
| BR-ORD-03 | Order | Reject được cả trước và sau Receive; Rejected về Draft để Sales sửa; Reject Order chưa có Shipment thì Booking confirm bị Cancel theo | 12/11 |
| BR-ORD-04 | Order | Cancel hoặc Reject Order thì Booking confirm bị Cancel theo; Cancel Booking confirm thì Order chuyển Rejected; chỉ áp dụng trước khi có Shipment | 12/11 |
| BR-ORD-05 | Order | Order, Booking, Shipment hiển thị số của nhau (truy vết 2 chiều) | 09/11 |
| BR-ORD-06 | Order | Customer portal chỉ có Cancel. Nội bộ chọn Cancel khi khách hủy, Reject khi khách không hủy nhưng không lấy được chỗ hoặc không nhận hàng | 23/11 |
| BR-ORD-07 | Order | Không còn chức năng Reassign Order | Trinh 04/12 |
| BR-BKG-01 | Booking | Receive không tự sinh Booking confirm; sau khi Receive, Ops nhấn Create để tạo Booking confirm ở DRAFT, rồi nhấn Confirm thì BC và Order chuyển CONFIRMED (Trinh chốt 04/12) | 12/11 |
| BR-BKG-02 | Booking | Chứa tất cả service đã confirm; route lấy chặng đầu | 12/11 |
| BR-BKG-03 | Booking | LCL bắt buộc Consol batch ref; chỉ tự điền trường trống | 07/11 |
| BR-BKG-04 | Booking | Convert to shipment truyền Shipping type và service, tự sinh Job theo service | 09/11 |
| BR-BKG-05 | Booking | Booking confirm không có trạng thái hay thao tác Reject, chỉ Cancel. Muốn sửa (ví dụ đổi chuyến) thì Revise, không Cancel | 23/11 |
| BR-BKG-06 | Booking Split | Cancel một BC con không ảnh hưởng BC còn lại và Order. Cancel/Reject Order thì mọi BC con bị Cancel. BC active cuối cùng bị Cancel thì Order tự chuyển Rejected | 23/11 |
| BR-BKG-07 | Booking Merge | Sau khi Merge, BC gốc không còn tồn tại (Trinh 04/12). Cancel/Reject một Order gốc thì BC Merge bị Cancel và các Order gốc còn lại bị Reject. Cancel BC Merge thì mọi Order gốc chuyển Rejected | 23/11 |
| BR-CBK-01 | Carrier Booking | Không gắn Order; optional; chỉ gắn Consol (1 Consol 1 Carrier Booking) | 12/11 |
| BR-CBK-02 | Carrier Booking | Full return date ≤ ETD; COC/SOC | 06/11 |
| BR-CBK-03 | Carrier Booking | Cut-off không bắt buộc: Cargo cut-off, Doc/SI cut-off, VGM cut-off (FCL), Gate-in (FCL); ngày giờ gõ tay được | 12/11 |
| BR-SHP-01 | Shipment | Không có Direction; Direction nằm ở Job | 05/11 |
| BR-SHP-02 | Shipment | Không lưu cargo riêng; cargo hiển thị lấy từ Freight Job | 10/11 |
| BR-SHP-03 | Shipment | Chỉ có Commercial summary; AR/AP = tổng các Job con | 09/11, 12/11 |
| BR-SHP-04 | Shipment | Routing và milestone tổng hợp từ các Job; routing Shipment ≥ routing Job | 10/11 |
| BR-JOB-01 | Freight Job | Kế thừa dữ liệu từ nơi tạo ra (Shipment hoặc Consol); sửa được trừ Shipment No | 05/11, 12/11 |
| BR-JOB-02 | Freight Job | Nominating agent bắt buộc chỉ với hàng chỉ định; House bill agent luôn bắt buộc | 05/11 |
| BR-JOB-03 | Freight Job | Creditor (Carrier/Co-loader) là partner; Shipping line/Airline lấy từ carrier master | 05/11 |
| BR-JOB-04 | Freight Job | Air routing tối đa 3 leg, điểm đầu và cuối phải khớp; quy đổi 1:6000 | 05/11 |
| BR-JOB-05 | Freight Job | Consol mode và link batch chỉ hiện với LCL | 05/11 |
| BR-JOB-06 | Mọi màn | Một màn View/Edit: Save thì khóa, nút Edit mở lại, Cancel hoàn tác | 05/11, 09/11 |
| BR-JOB-07 | Freight Job | Gắn Job đã có dữ liệu vào Shipment/Consol thì hỏi có đồng bộ không | 10/11 |
| BR-JOB-08 | Mọi Job | Có vùng Service note ở header, luôn nhìn thấy | 12/11 |
| BR-JOB-09 | Job | Task chỉ Pending/Completed; thêm/xóa được; deadline = ngày tạo + 2; danh mục task theo service từ master data | 09/11 |
| BR-SVC-01 | Service Job | Trường Owner (Ops khác) để tính KPI; AR/AP như Freight Job | 12/11 |
| BR-SVC-02 | Customs Job | ETD bắt buộc với hàng xuất, ETA bắt buộc với hàng nhập; CDS number không bắt buộc; nhiều tờ khai một Job | 12/11 |
| BR-CSL-01 | Consol Schedule | ETD, ETA, transit time: nhập 2 thì tính giá trị thứ 3 | 06/11 |
| BR-CSL-02 | Consol Batch | Convert tạo Booking/Shipment/Job cho Order chưa có; Order đã có thì chỉ link | 09/11 |
| BR-CSL-03 | Consol | Draft → Lock → Close; hàng nhập tự Lock khi có Arrival notice | 06/11 |
| BR-CSL-04 | Consol | Ưu tiên dữ liệu: nhập tay > Consol batch > Carrier Booking; bảng so sánh Apply / Keep current | 12/11 |
| BR-CSL-05 | Consol | Tổng package/weight/CBM của Job lệch Consol thì cảnh báo, không chặn | 10/11 |
| BR-CSL-06 | Consol | B/L: PP/CC, Description of goods là text, "AS PER ATTACHED LIST"; AWB in 3 Original + 5 Copy | 06/11, 12/11 |
| BR-CSL-07 | Consol Batch | Split/Merge còn trong release. Cancel Consol Batch (kể cả đã Split hoặc Merge) chỉ hủy tại Batch đó, không hủy dây chuyền sang Order, Booking confirm hay Batch khác | Trinh 04/12 |
| BR-ARAP-01 | AR/AP | Nhập trên lưới, không popup; Charge description mặc định từ master, sửa được | 09/11, 10/11 |
| BR-ARAP-02 | AR/AP | Charge type: Standard / Incidental / Collect on behalf (COB) | 10/11 |
| BR-ARAP-03 | AR/AP | Quantity theo số thực tế của Job và quy đổi W/M; chưa có số thì 0; không lấy từ Quotation | 09/11 |
| BR-ARAP-04 | AR/AP | Currency không copy từ dòng trên; Unit quyết định quantity; tỷ giá Vietcombank sửa được | 07/11 |
| BR-ARAP-05 | AR/AP | Không có Lock/Unlock; thay bằng Mark Billable (Trinh chốt 04/12) | 10/11 |
| BR-ARAP-06 | AR/AP | Nhãn Debtor (AR) / Creditor (AP); cột Source có số ref và link | 10/11 |
| BR-ARAP-07 | AR/AP | Bỏ cột Incurred date, Category, Actual, Lock; ẩn Shipment/Consol/ID và Exception; Estimated đổi thành Plan unit price | 09/11, 10/11 |
| BR-ARAP-08 | AR/AP | Incidental chỉ cho khoản cần duyệt: 1 người duyệt, approve/reject có lý do | 07/11 |
| BR-ARAP-09 | AR/AP | COB luôn thu hồi; tab Disbursement chỉ hiện với phí COB | 07/11, 10/11 |
| BR-ARAP-10 | AR invoice | Tạo từ các phí cùng Debtor, theo Job, Shipment hoặc gom tháng; khách confirm rồi mới thành VAT | 09/11 |
| BR-ARAP-11 | AP invoice | Company/Branch/Department lấy từ user, read-only; Vendor invoice no có link | 10/11 |
| BR-ARAP-12 | AR/AP | Job thêm sau (không từ Order) không kế thừa phí Order cũ | 12/11 |
| BR-DOC-01 | Documents | Upload tối đa 10 file, mặc định loại Unspecified, sửa trên lưới, nhóm theo đối tượng liên kết | 07/11 |
| BR-UI-01 | Hiển thị | Lưới hiển thị "code – tên dài"; location hiển thị mã kèm tooltip; ẩn/hiện cột lưu theo user | 07/11, 10/11 |
| BR-MD-01 | Master data | HS code tra theo bảng Hải quan VN, không cho sửa tay; Vessel chọn từ master, thêm mới được | 10/11, 12/11 |

## Điểm thay đổi so với Confluence và testcase cũ

Năm thay đổi dưới đây làm sai nhiều testcase cũ nhất. Tester gặp expected result cũ mâu thuẫn thì theo cột "Hiện nay".

| Chủ đề | Trước đây (Confluence / TC cũ) | Hiện nay |
| --- | --- | --- |
| Booking confirm | Tạo thủ công từ Order READY, có Draft và nút Confirm, có Split/Merge | Ops nhấn Create sau khi Receive Order; BC ra ở Draft, nhấn Confirm thành Confirmed (Order cũng Confirmed); có Cancelled, không có Reject; có Split/Merge với quy tắc hủy dây chuyền (chốt 23/11) |
| Carrier Booking | Sinh theo Order, Reject thì Order Rejected | Độc lập, optional, chỉ gắn Consol |
| Order | Accept/Reject bởi OPS theo khu vực, có Reassign; hiệu lực theo Quotation | Receive tự nhận (Received by), Reject được sau Receive, hủy 1-1 với Booking; hiệu lực ngày tạo + 1 tháng |
| Shipment | Có Direction, cargo riêng, milestone theo cấu hình 4 mốc kèm event, Task nhiều trạng thái và Priority | Không Direction, cargo lấy từ Job, milestone cố định 4–5 mốc, Task chỉ Pending/Completed |
| Lưới AR/AP | Mark Billable, Incurred date, Category, Actual/Estimate, Exception, Provider | Mark Billable (không có Lock/Unlock), Plan unit price, Debtor/Creditor, Source có link; các cột cũ bị bỏ hoặc ẩn |

## Câu hỏi còn mở

- [ ] Đã chốt: Split/Merge còn trong release. BC gốc không còn sau Merge; Consol Batch chỉ hủy tại Batch. Order 003 bị Reject khi Order 002 làm BC Merge bị Cancel (sơ đồ 04/12). Còn mở: Consol Batch gốc có còn sau Merge không
- [ ] Đã chốt 04/12: không còn Reassign Order
- [ ] Apply từng dòng trong bảng so sánh Carrier Booking đã có trên bản release chưa?
- [ ] Auto-save khi chuyển tab: có hay bắt buộc bấm Save?
- [ ] Đã chốt 04/12 (Trinh, 15:40): Receive không tự tạo Booking confirm, Ops nhấn Create; không có nút Confirm Order
- [ ] Service Job (Trucking/Customs/Warehouse) có nằm trong bản release 08/12 không?
