# FMS – Rà soát bug Jira COR (04/12/2026)

Bản Markdown của Claude Doc https://claude.ai/artifact/CnKQUCvgNMJVAiqU3cnfxd · Người yêu cầu: Trinh

## Lần 10: các ticket dev sửa từ tối 10/12, Service Term ở Rate & Cost (11/12, 16:35–17:35, test1)

Test trên TEST (user test1), data tiền tố AUTO_. Không cập nhật Jira. Ảnh: fms-qa/evidence/retest-1112-lan10/.

Service Term (COR-403): dev đã bỏ Service Term khỏi màn tạo rate. Kiểm Search, Add, Edit và lấy rate ở Quotation với rate không có Service Term.

| Ticket | Kết quả | Ghi chú |
|---|---|---|
| COR-403 Add | PASS | Màn tạo rate FCL, LCL, AIR không còn Service Term. Tạo COST_2612_0022 (FCL VNSGN→NLRTM, Evergreen, 20GP 1.500 USD, note AUTO_COR403) lưu thành công |
| COR-403 Edit | PASS | Sửa giá thành 1.600, đổi Draft → Active: lưu được, tải lại vẫn giữ |
| COR-403 Search FCL | FAIL | Ô "Service Term *" vẫn bắt buộc (bỏ trống báo "Trường này là bắt buộc"). Chọn Port to port hoặc Door to door, tìm VNSGN→NLRTM ra 0 kết quả, nên rate không có Service Term không tìm thấy. Rate cũ VNSGN→GBSOU với Port to port vẫn ra 2 rate (0014, 0017) |
| COR-403 Search LCL, AIR | PASS | Còn ô Service Term nhưng không bắt buộc |
| COR-403 Quotation | FAIL | Q-2612-0095 (FCL VNSGN→NLRTM, 20GP, Term Of Service vẫn bắt buộc, mặc định Port to port): Suggest Rate báo "No matching suggestions". Search Rate (không có ô Service Term) tìm thấy COST_2612_0022, thêm vào ra 1.600 USD. Nhiều khả năng Suggest Rate lọc theo Service Term (chưa xác minh) |
| COR-401 | PASS (FCL) | Lọc Internal Adj Type (Markup Amount ra 1 rate) và Value (10 ra 4 rate) đúng. Facility (Warehousing) chưa kiểm |
| COR-404 | PASS | Charge Lines của rate cước không còn cột Charge Group |
| COR-405 | PASS | Danh sách Charge Code chỉ có phí cước biển (SEA_FREIGHT, BAF, THC…), không có Customs, Trucking, Air |
| COR-406 | FAIL | Gõ đơn vị mới ở Unit chỉ báo "No results found", không có lựa chọn thêm mới |
| COR-407 | Một phần | Tìm theo tên được ("bunker" ra BAF), có tooltip; nhưng sau khi chọn vẫn hiện "BAF - Bunker Adjust…", chưa chỉ mã. Costing Quotation cũng hiện "SEA_FREIGHT - Seafreight" |
| COR-408 | PASS | Ô khách hàng Quotation gõ "AUTO_CUS" ra 3 khách |
| COR-409 | Một phần | Costing tự điền Origin, Destination; Unit (loại cont) để trống |
| COR-410 | Một phần | Thêm dòng từ Search Rate lấy đúng Carrier EVERGREEN LINE; lưới Costing không có cột Creditor nên chưa kiểm được |
| COR-413 | PASS | Màn Carrier Booking không còn Common Carrier |
| COR-414 | PASS | Form tạo Carrier Booking vừa một màn hình |
| COR-415 | PASS | Gõ tay ngày dd/mm/yyyy ở CRD, ETD được giữ |
| COR-416 | Chưa kết luận | Màn tạo mới vẫn hiện status Pending; lưu bắt buộc đính kèm file nên chưa xem được status sau khi lưu |
| COR-417 | PASS | Consol (Edit) > Carrier Booking > Attach Existing Booking: lọc Carrier Booking Ref "1234567" ra CBN_2610_0009 |
| COR-402 | FAIL | Luồng mới: Q-2612-0095 (Accept) → Order AUTCUSSGN002-ORD_2612_0065 → BC_2612_0081 (Confirmed) → SHP_2612_0059. Sau khi tạo Shipment, Quotation vẫn ACCEPTED, không sang WON. Q-2612-0089 và Q-2612-0093 cũ cũng vẫn ACCEPTED |
| COR-289 | PASS | SHP_2612_0059 tạo CUS-2612-0028: Goods, Value & Tax có HS 32151900, mô tả AUTO_COR289 Garment, 1 CTN. WHS-2612-0017 tab Cargo: Cargo Details có HS 32151900, 1 kiện, 1.000 KG, 5 CBM. Ghi chú: Unit đổi CTN thành PKG; bảng Package/Item Details vẫn trống |
| COR-283 | Chưa làm được | Cần một BC LCL có file đính kèm ở dòng Route. Claude không đính kèm file được trong trình duyệt này; nhờ Trinh đính kèm một file bất kỳ vào BC LCL của mình rồi Claude kiểm tra tiếp |
| COR-392 | Chưa làm được | Cần một Freight Job và Consol có leg vận chuyển khác nhau. Data ví dụ trong ticket (SEA-2612-0055 / CSL_2612_0021) là của người khác nên không đụng; cần dựng Job và Consol AUTO mới hoặc Trinh chỉ data được phép dùng |
| COR-321, 272, 258 | Chưa test | Không nằm trong đợt này |

Phát hiện mới (chưa có ticket):

- Tạo Shipment từ BC_2612_0081: ô Customer để trống, ô tìm không thấy AUTCUSSGN002; chọn AUTCUSSGN thì báo "Mã BC thuộc khách hàng khác". Nguyên nhân: AUTCUSSGN002 chỉ có Partner Role "Other". Quotation, Order và BC vẫn nhận khách này, đến Shipment mới chặn. Claude đã thêm role Customer cho AUTCUSSGN002 (data AUTO của mình) thì Shipment tự điền khách và tạo được.
- Order tạo từ Quotation bắt buộc ETD ở Route ("Route line 1: ETD is required"), ngược với đề xuất Order không cần ETD/ETA đang chờ Trinh chốt.
- Tạo Quotation với khách AUTCUSSGN: lưu báo "Không tìm thấy khách hàng AUTCUSSGN trong Partner / Lead". Chọn AUTCUSSGN002 thì lưu được (Q-2612-0095).
- Màn tạo Carrier Booking: ô ngày hẹp, chỉ thấy "15/1…".

## Lần 9: retest tiếp Jira, tạo data mới cho 289/286/59 (10/12, 17:45–19:10, test1)

Test trên TEST (user test1), data tiền tố AUTO_. Không cập nhật Jira. Ảnh: fms-qa/evidence/retest-1012-lan9/.

| Ticket | Kết quả | Ghi chú |
|---|---|---|
| COR-378, 379, 396, 326/329 | PASS | Retest các FAIL của Lần 7 |
| COR-393, 395, 397, 398 | PASS | Add Container GW/Tare KG, mặc định SOC + Laden; Vessel Name và Voyage No tách 2 ô (ô ở Create Consol còn hẹp) |
| COR-352/362 | PASS | Phiếu thu VND chỉ hiện HĐ VND (ghi chú ẩn 1 HĐ USD); phiếu USD chỉ hiện INV-2612-0003 |
| COR-353 | PASS | USD 3.420,58 tỷ giá 26.160 (HĐ 26.280) khớp đủ, chênh lệch 0; không lưu, không post |
| COR-322 | FAIL | Ô City đã lọc (TOKYO ra 0 kết quả), nhưng popup kính lúp Location Picker vẫn ra TOKYO, HABUTOKYO với Country VN |
| COR-320 | FAIL | Chỉ trùng y hệt tên mới cảnh báo (popup ghi "Duplicate Lead Detected", score 100, vẫn cho Continue). "AUTO_CUSTOMER_01 CO., LTD" và "Công ty TNHH AUTO_CUSTOMER_01" lưu được (AUTCUSSGN002/003). Chưa test trùng MST |
| COR-300 | FAIL | Margin phải 18,09% (trước VAT), màn hình 18,02% |
| COR-400 | Chưa kết luận | Show matching rows không lọc VNSGN→GBSOU; xóa dòng mới thì COST_2612_0017 tự được tick (rủi ro xóa nhầm) |
| COR-289 | FAIL | Order AUTCUSSGN-ORD_2612_0056 → BC_2612_0074 → SHP_2612_0051. CUS-2612-0021 lấy được mô tả, SL 10, CTN nhưng HS Code trống; WHS-2612-0013 tab Cargo trống (0 dòng, 0 KG, 0 CBM) |
| COR-286 | PASS | Order AUTCUSSGN-ORD_2612_0057 (Sea LCL + Customs + Warehouse) → BATCH_2612_0020 → Convert: CSL_2612_0033, BC_2612_0075 (đủ cargo, route, dòng Customs và Warehouse), SHP_2612_0052 có 3 job; Consol chỉ có SEA-2612-0058 |
| COR-59 | PASS | Phí AMS 50 USD ở CSL_2612_0033 phân bổ sang SEA-2612-0058, Mark billable ở Job → Consol khóa Allocate, Unallocate báo lỗi "Can only unallocate when all job charges are in WIP status and unlocked" |
| COR-392 | Chưa test | Cần Job và Consol khác leg |

Phát hiện mới (chưa có ticket):

- Order lưu sai khách hàng: chọn AUTCUSSGN (AUTO_CUSTOMER_01, AUTO_ADDR_01), lưu xong thành AUTCUSSGN003 (Công ty TNHH AUTO_CUSTOMER_01, AUTO_ADDR_DUP2). Gặp ở cả ORD_2612_0056 và 0057, từ khi có partner trùng tên.
- BC tạo từ Order chỉ có dịch vụ cộng thêm vẫn bắt buộc ít nhất 1 route, trong khi màn Order ghi không cần route.
- Popup Attach Order của Consol Batch hiện cả Order Submitted, nhưng Convert báo "Order Status is invalid" cho tới khi Order được Receive (Ready).
- Consol CSL_2612_0033: KPI "Number of freight jobs" = 0 dù tab Freight Job có 1 job; popup Attach Order cột Last Updated Date hiện 1970-01-01.

## Lần 8: các ticket ở cột UAT Deployed và [UAT] Testing (10/12, 15:50–16:30, test1)

Yêu cầu: Trinh 10/12 15:48 "test các case nằm bên UAT Deploy và UAT Testing nữa". Jira có 26 ticket ở Ready for UAT / [UAT]Testing. Đã có kết quả từ trước nên không chạy lại: 272, 280, 283, 363, 380 (Lần 7); 252, 258, 259, 260, 268, 290, 294, 295 (đạt ở Lần 3–4, dev không đổi từ đó); 338 (Lần 5–6); 328 (Trinh tự test). Không test tính năng lớn 146, 147, 161, 162, 299. Ảnh: `fms-qa/evidence/retest-1012/`.

| Ticket | Nội dung | Kết quả | Ghi chú |
|---|---|---|---|
| COR-300 | Total Buying Cost / Price Visualize sai số (Quotation từ Inquiry) | FAIL | Q-2612-0087 (từ INQ-2612-0062): Buying Cost 59.214.000, Selling 69.886.000 là số SAU VAT 8% → Target Margin 18,02%. Theo luật Trinh (trước VAT): cost 58.894.000, selling 69.550.000 → 18,09%. Q-2612-0089 (1 dòng, cùng thuế 5%) ra 20% khớp |
| COR-296 | Phí đã Allocate vẫn bật nút Allocate | FAIL | CSL_2612_0020, Edit, Commercial (AP): chọn phí 74 SEAL (ALLOCATED) → nút Allocate vẫn bật (như lần 4, ticket không đổi từ 07/12) |
| COR-17 | Nhập ATA → Execution/Milestone Complete | Chưa test được | SEA-2612-0053: nhập ATA 10/12 rồi Save bị chặn "Điểm đi chặng 2 (VNSGN) phải trùng điểm đến chặng 1 (GBSOU)". Job tự tạo 2 leg đều VNSGN→GBSOU; Leg2 gắn Consol nên không xoá được. Không lưu |
| COR-221 | Dữ liệu City ở màn Trucking | Một phần (như lần 4) | Tariff: Service Trucking / LTL → Tariff Conditions → Add Row: ô Rule Field trống ("No results found"), không chọn được Origin/Destination để kiểm tra |
| COR-59 | Phí đã Billable ở Job không cho Allocate/Unallocate | Chưa test | Cần Mark Billable một phí ở Job (đổi dữ liệu) |
| COR-289 | Service Job lấy Cargo từ BC | Chưa test | Không có Service Job nào tạo từ BC sau 08/12; cần BC mới có dịch vụ Customs/Warehouse |
| COR-286 | Convert Consol Batch sang Consol | Chưa test | Cần Consol Batch mới gắn Order Truck/Customs/Warehouse |

## Lần 7: test lại các ticket dev chỉnh từ 09/12 (10/12, 12:00–12:45, test1)

Yêu cầu: Trinh 10/12 "test giúp tôi các lỗi đã chỉnh trên jira". Chọn 13 ticket ở Ready for Testing / Ready for UAT có thay đổi từ 09/12. Không cập nhật Jira. Ảnh: `fms-qa/evidence/retest-1012/`.

Tổng: 3 PASS, 8 FAIL, 1 một phần, 2 chưa test được (COR-380 retest PASS lúc 15:35).

| Ticket | Nội dung | Kết quả | Ghi chú |
|---|---|---|---|
| COR-322 | City lọc theo Country | FAIL | Partner AUTCUSSGN, Country VN, City vẫn ra mọi vùng; gõ TOKYO vẫn ra TOKYO |
| COR-326 | AR configuration: View hiện currency, format, payment term, SOA date | FAIL | Edit lưu được (VND, 50.000.000, Monthly ngày 6, Payment Term 30), mở Edit lại vẫn còn; View: "50000000" không format, không currency, Payment Term trống, không SOA date |
| COR-329 | View có SOA Date | FAIL | Như trên, View không có SOA Monthly Date |
| COR-330 | Thêm 1 contact ra 3 dòng | PASS | Thêm AUTO_CONTACT_02 ra đúng 1 dòng (View: 2 contact), kể cả sau lần lưu lỗi rồi lưu lại |
| COR-396 | Lead Contact: Language chọn nhiều | FAIL | Create Lead và Edit Lead: chỉ chọn 1, chọn cái thứ 2 thay cái đầu |
| COR-378 | Popup Partner Search: tax code search like | FAIL | Inquiry Create: "37283", "0303" không ra MAERSK 0303728327; chỉ khớp đủ mã. Màn Partner Management cũng vậy |
| COR-379 | Popup Employee Search: like ở code/name/team | FAIL | Inquiry Create: "sale", "ale0", "bán hàng", "SALES" đều không ra; chỉ khớp đủ ("sale01", "SGN_SALES_01") |
| COR-272 | Costing: cột hiện Mã - Tên | Một phần | Charge Code đã "SEA_FREIGHT - Seafreight"; Carrier chỉ tên (EVERGREEN LINE), Origin/Destination chỉ mã (VNSGN). Cần Trinh xác nhận phạm vi cột |
| COR-280 | Edit Quotation khác WON (chưa có shipment) → Draft v2 | FAIL | Q-2612-0073 NEGOTIATION, chưa shipment: "Read-only", không có Edit. Q-2612-0089 đã có Order/Shipment vẫn có Rework Pricing |
| COR-388 | Freight Job từ shipment: POR = POL, Final Destination = POD | PASS | SEA-2612-0053 (tạo 09/12 sau bản sửa): POR VNSGN, FD GBSOU |
| COR-283 | Freight Job lấy Document của BC (LCL fail) | Chưa test được | BC_2612_0073 (LCL) không có file ở dòng Route; đính kèm file test bị chặn. Cần Trinh đính kèm file hoặc chỉ BC LCL có sẵn file |
| COR-380 | Nút Submit Tariff ở màn Search | PASS | Retest 15:35: tick AUTO_TRF_L4_01 (Draft) → Submit → hỏi xác nhận → Inactive; lọc cột Status = Inactive có tariff này. Phụ: ô Status + Search phía trên không lọc (vẫn ra mọi trạng thái) |
| COR-363 | Markup không cộng vào Charge Lines | Chưa test được | Không có Quotation riêng ở bước Costing; Q-2612-0086 đang có dòng Trucking LTL, để nguyên |

Không retest lần này: COR-328 (Trinh tự test), COR-338 (đã báo lần 5–6), tính năng lớn 146/147/161/162/163/170/299, các ticket cũ đã test lần 4.

## Lần 6: COR-338 chạy lại từ Inquiry mới, COR-347 (09/12, 16:00–16:35, test1)

Phạm vi theo chị Trinh: Inquiry đổi trạng thái khi tạo Quotation, Quotation WON, Close và LOST. Dữ liệu mới, ghi chú AUTO_COR338, khách AUTO_CUSTOMER_01, Sea LCL VNSGN → GBSOU, Sales Owner sale01.

| Mốc | Dữ liệu | Quotation | Inquiry thực tế | Inquiry theo COR-338 | Kết quả |
|---|---|---|---|---|---|
| Trước khi tạo Quotation | INQ-2612-0062, 0063, 0064 | – | Reviewing / ACCEPTED | – | – |
| Tạo Quotation | INQ-2612-0062 → Q-2612-0087 | NEW / DRAFT | Reviewing / PRICING | Pricing Preparation / COST_REQUESTED | Fail |
| Gửi khách (Mark as Sent) | INQ-2612-0063 → Q-2612-0088 | NEGOTIATION | Reviewing / PRICING | Negotiation | Fail |
| Close/LOST (khách Reject) | Q-2612-0088 | CLOSED / LOST | Reviewing / LOST | Negotiation / LOST | Status đúng, stage sai |
| Customer Accept | INQ-2612-0064 → Q-2612-0089 | NEGOTIATION / ACCEPTED | Reviewing / PRICING | Negotiation / NEGOTIATING | Fail |
| WON (Shipment đầu tiên) | Order AUTCUSSGN-ORD_2612_0055 → BC_2612_0073 → SHP_2612_0049 | vẫn ACCEPTED | Reviewing / PRICING | Negotiation / WON | Fail |

Kết luận COR-338: vẫn Fail. Inquiry chỉ đổi status ở mốc LOST, còn stage luôn đứng ở Reviewing. Thêm ghi nhận:
- Khách Reject thì Quotation đóng thẳng CLOSED/LOST. Không thấy CUSTOMER_REJECT và không có nút Mark Lost riêng.
- Tạo Shipment từ Booking Confirm xong mà Quotation vẫn ACCEPTED, chưa sang WON.
- Submit Order hiện 2 thông báo "Internal Server Error" nhưng Order vẫn được tạo.
- Suggest Rate gợi ý carrier EVEMARSINSIN, Validate Costing báo carrier này không có trong danh sách. Phải đổi sang EVERGREEN LINE.

COR-345: Q-2612-0087 (tạo từ INQ-2612-0062) để chị Trinh tự test, Claude không sửa Quotation này.

COR-347 (Selling Rate tự nhảy số): Pass trên Q-2612-0089.
- Cost Rate 2,100,000, nhập Selling Rate 2,500,000: giữ 2,500,000, Margin 19.0476%. Sau Save mở lại vẫn đúng.
- Cost Rate 3,000,000, nhập Selling Rate 3,200,000: giữ 3,200,000, Margin 6.6667%. Sau Save và tải lại trang vẫn đúng.
- Ghi chú: dòng giá mua có Tax 5% không sửa được, nên Total Buying Cost là 2,205,000 và 3,150,000. Khi đổi Cost Rate, hệ thống giữ Margin cũ và tự tính lại giá bán (3,571,429, Amount 3,750,000.45). Margin dưới 15% thì phải Submit for Approval, nên để chạy mốc WON Claude nâng giá bán lên 3,600,000.

## Lần 5: test lại COR-338 và COR-345 (09/12, 15:45–16:05, test1)

| Issue | Kết quả | Bằng chứng |
|---|---|---|
| COR-338 Inquiry stage/status chạy theo Quotation | **Chưa đạt** | Dev comment 08/12 18:18 "đã cập nhật song song". Sau thời điểm đó: Q-2612-0083 ở Negotiation / ACCEPTED nhưng INQ-2612-0006 vẫn Reviewing / PRICING (mong đợi Negotiation / NEGOTIATING). Q-2612-0084 (08/12) và Q-2612-0086 (09/12 15:36) ở Pricing / Costing, INQ-2612-0058 và INQ-2612-0061 vẫn Reviewing / PRICING (mong đợi Pricing Preparation / COST_PENDING) |
| COR-345 (trùng COR-300) Total Buying Cost, Price visualization | Đạt | Q-2612-0083 (tạo từ Inquiry, 5 dòng USD): Buying 8,259.20, Selling 9,507.28, Profit 1,248.08 khớp cộng tay từng dòng. Q-2612-0084 (VND, có dòng USD quy đổi): tổng Costing 127,772,000 VND khớp |

**Ghi chú thêm:** danh sách Quotation hiện Profit của Q-2612-0084 là 28,482,400 VND, bằng Selling trừ chỉ dòng mua đầu tiên (có thể là số cũ chưa tính lại). Ở báo giá USD Q-2612-0081, cột Amount của dòng USD lại hiện VND (dòng tổng vẫn đúng). Chưa chạy luồng mới từ Inquiry của riêng mình.

## Lần 4: test lại các mã ở cột UAT Deployed và [UAT] Testing (08/12, 17:35–18:25)

Jira ngày 08/12 có 29 mã ở hai cột này (16 UAT Deployed = status Ready for UAT, 13 [UAT] Testing). Phần đầu test bằng **trinhlt**, phần sau bằng **test1** (Trinh đăng nhập lại test1 lúc 17:59). Dữ liệu mới: báo giá **Q-2612-0081**, giá Truck FTL **COST_2612_0019** (Draft, Note AUTO_COR295, HCM → Đồng Nai, charge line L02_2612_0026). Claude không cập nhật Jira.

**Về quyền của trinhlt:** với trinhlt, Save/Validate Quotation báo "Bạn không có quyền thực hiện thao tác này", Consol CSL_2612_0020 trả 403, Tariff Type chỉ có "Customer Specific". Với test1 thì các màn này dùng bình thường. Cần team xác nhận đây là cấu hình role của trinhlt hay phạm vi của COR-147. (Đính chính: bản trước ghi "trinhlt không có nút tạo giá" là sai; sửa giá nằm ở Rate & Cost > Manage Cost, màn Editor.)

**Tổng hợp 29 mã:** 14 Đạt; 3 đạt có ghi chú (COR-221 một phần, COR-272 còn cột Calc Method, COR-312 có vẻ đạt); 2 Chưa đạt (COR-309, COR-296); COR-260 giữ kết quả lần 3; 9 mã chưa test (COR-59, 286, 289 và 6 tính năng lớn).

| Issue | Kết quả lần 4 | Bằng chứng |
|---|---|---|
| COR-346 Partner search khớp gần đúng | Đạt (ở popup) | Popup Partner Search: gõ "garm" ra 2 FASHION GARMENTS, gõ "tcuss" ra AUTCUSSGN (không phân biệt hoa thường). Ô Customer gõ trực tiếp vẫn đòi đúng mã, gõ thiếu báo "This partner is not exists on system" |
| COR-343 Trucking Location theo City | Đạt | Origin/Destination Trucking trên Quotation gợi ý theo tỉnh/thành: "ho chi" → VNSGN - HO CHI MINH, "binh" → Binh Phuoc, Binh Dinh, Binh Duong, Binh Thuan… |
| COR-342 Trucking nhập tay địa chỉ | Đạt | Door to door mở Pickup/Delivery Address, nhập tự do, lưu rồi mở lại vẫn còn |
| COR-221 Dữ liệu theo City | Đạt một phần | Rate Cost Trucking FTL và Quotation Trucking dùng City. Chưa xem Tariff, Service Job, BC, Carrier Booking, Lead |
| COR-250 Search Rate bind dữ liệu | Đạt (Sea LCL) | COST_2612_0016 vào Costing có SEA_FREIGHT - Seafreight, (BL), PER_UNIT, 100,000 VND, khớp rate |
| COR-257 Khoá Calc Method dòng lấy từ Search Rate | Đạt | Dòng từ rate không sửa được Calc Method; dòng thêm tay vẫn chọn được |
| COR-272 Costing hiện Mã + tên | Đạt, còn 1 cột | Charge Code, Origin, Destination, Unit hiện mã + tên. Cột Calc Method vẫn hiện mã PER_UNIT |
| COR-258 Pricing nhận thêm dòng mới từ Costing | Đạt (test1) | Q-2612-0081: Send to Pricing, quay lại Costing thêm dòng OTHC 20 USD, Validate, Send to Pricing lại: Pricing Prepare có đủ 3 dòng (Seafreight, Inland trucking, OTHC) |
| COR-259 Khoá Calc Method/Qty/Unit ở Pricing | Đạt (test1) | Dòng lấy từ Costing không sửa được Calc Method, Qty, Unit |
| COR-301, COR-347 Selling rate bị đổi/làm tròn | Đạt (test1) | Nhập 3,200,000 giữ 3,200,000; 123,457 ra margin 23.457; 57.33 USD ra margin 14.66; Save rồi mở lại vẫn đúng |
| COR-260 Quotation Builder | Giữ kết quả lần 3 (Đạt trên dữ liệu mới) | Tab Builder chỉ mở sau Send to Quoting, lần này chưa đi tới bước đó |
| COR-295 Rate Truck báo "Port not Exist" | Đạt (test1) | Manage Cost > Trucking FTL: thêm dòng POL HCM, POD Đồng Nai (theo City), Save báo "Create/Update rate successful", tạo COST_2612_0019, không còn "Port not Exist" |
| COR-252 Add calculation cost rồi màn trắng | Đạt (test1) | Thêm charge line Inland trucking, Per Unit, CONT, 1,500,000 VND vào COST_2612_0019, Save thành công (L02_2612_0026). Ra ngoài, mở lại FTL editor: màn hiển thị bình thường, charge line còn đủ. Cột Calculation Code để trống, không nhập được |
| COR-290 Order Search Rate Truck FTL/LTL | Đạt (test1) | Order AUTCUSSGN-ORD_2612_0054, Costing > Search Rate Trucking: FTL VNSGN → VNSGN ra COST_2612_0002 có charge INLAND_TRUCKING 4,000,000 VND và LOLO 40,000 VND; LTL ra COST_2612_0003 có INLAND_TRUCKING và LOLO. Add to Buying Rate dòng LOLO LTL có Charge Code "LOLO - Lift on / off", 40,000 VND × 20.8 CBM. Không lưu Order. Markup chưa kiểm vì rate không cài markup |
| COR-294 Phân bổ By KG / By CBM | Đạt (test1) | CSL_2612_0020: By KG dùng đúng Gross Weight của Job (SEA-2612-0044 8,860.4 KG = 61.78%, SEA-2612-0045 5,482.5 KG = 38.22%); By CBM dùng đúng Volume (35.7 CBM = 63.19%, 20.8 CBM = 36.81%), khớp tab Cargo Summary. Không bấm Save |
| COR-296 Phí đã Allocate vẫn có nút Allocate | **Chưa đạt** | CSL_2612_0020 tab Commercial (AP), chế độ Edit: chọn phí SEAL (status ALLOCATED), nút Allocate vẫn bật; bấm vào mở màn Allocate Consol Charge với Save và Recalculate dùng được |
| COR-309 Tariff Submit lỗi mandatory | **Chưa đạt** | Tạo mới tariff, bấm Submit không có thông báo, không tạo tariff. Save Draft lúc thiếu điều kiện báo "At least one condition required". Sửa AUTO_TRF_ACT01 rồi Submit thì server trả CONDITION_IS_DUPLICATE |
| COR-312 Tariff Standard không bắt buộc hàng hoá | Có vẻ đạt | Submit tariff Standard không có hàng hoá không còn lỗi "expected array, received null"; bị chặn vì trùng điều kiện với AUTO_TRF_ACT02 |
| COR-268 Currency trên Order | Đạt (từ 05/12) | Không đổi |
| COR-59 Phí đã Billable ở Job vẫn Allocate/Unallocate | Chưa test | Cần một phí đã Mark Billable ở Job để thử, sẽ làm thay đổi dữ liệu. Ghi chú: phí ALLOCATED vẫn bật cả Allocate và Unallocated |
| COR-286 Convert Consol Batch sang Consol | Chưa test | Cần tạo Consol Batch mới có gắn Order Truck/Customs/Warehouse rồi convert; dữ liệu cũ trong issue không đổi |
| COR-289 Service Job bind Cargo từ BC | Chưa test | Service Job mới nhất (CUS-2612-0020, WHS-2612-0012) tạo tay, không có BC No. Cần tạo Service Job từ một BC mới |
| COR-17, 146, 147, 161, 162, 299 (tính năng lớn) | Chưa test riêng | Receipt, VAT Invoice, Payment Proposal đã có luồng test riêng. COR-147 cần nhiều user khác vai |

**Lỗi nhỏ thấy thêm:**
- Truck FTL Management: bấm Rate Version khi chưa chọn dòng thì mở màn "Air Rate Version" với Rate ID "undefined".
- Allocate Consol Charge phí PSC (VAT 1%): sau Recalculate By CBM, cột Amend Amount ra -15.92 và -9.28 (tổng -25.20, đúng bằng tiền VAT). Team nên xem lại cách tính Amend khi phí có VAT.
- Validate Costing báo dòng trùng ("Dòng 1: Trùng với dòng số 3") khi clone một dòng y hệt: đúng thiết kế, ghi lại để biết.

## Lần 3: test nốt các mục còn lại (08/12, 14:50–15:40)

Test trên TEST bằng tài khoản **trinhlt** (trình duyệt dùng chung, không đổi user). Tạo Order mới **AUTCUSSGN-ORD_2612_0054** (khách AUTO_CUSTOMER_01, Sea LCL VNSGN → GBSOU, đã lưu nháp) để test vì tab Quotation Info chỉ mở sau khi Order đã lưu. Claude không cập nhật Jira.

| Issue | Kết quả lần 3 | Bằng chứng |
|---|---|---|
| COR-262 Xoá dòng ở Costing và Pricing Prepare | Đạt | Mỗi dòng có nút Clone row và Delete row. Clone rồi xoá: Costing 1 → 2 → 1 dòng, Pricing Prepare 1 → 2 → 1 dòng |
| COR-263 Search Rate (Sea) không có charge code, giá chưa markup | Đạt | Search Rate Sea LCL, Charge Type Freight ra rate COST_2612_0016; mở dòng thấy SEA_FREIGHT · Seafreight 100.000 VND. Thêm vào Costing có Charge Code SEA_FREIGHT. Pricing Prepare với margin 20% ra Selling Rate 120.000 (đã markup) |
| COR-264 Calculation Code | Đạt (theo rate) | Dòng lấy từ rate có Calc Method Per Unit, Unit BL, khớp rate COR-263 ở trên. Issue không ghi giá trị đúng phải là gì, nên mới đối chiếu với rate gốc |
| COR-285 Quy đổi W/M | Đạt | Cargo 10 kiện, 5.482 KG, 20.8 CBM. Đổi Unit dòng Costing sang W/M thì Qty tự ra 20.8 (đúng; lỗi cũ ra 20.800). Test ở Costing của Order, chưa test lại riêng ở màn Quotation |
| COR-261 Pricing Prepare tên phí | Đạt với dữ liệu mới | Order mới: Charge Name = Seafreight. Order cũ VIEAIRVNHAN-ORD_2612_0035 (04/12) vẫn trống |
| COR-260 Quotation Builder tên phí | Đạt với dữ liệu mới | Order mới: dòng SEA_FREIGHT có Charge Name Seafreight. Dữ liệu cũ Q-2612-0045 vẫn trống |
| COR-256 Search Rate hiện tên | Chưa kết luận, nghiêng về chưa đạt | Popup Search Rate ở Costing: dòng phí hiện cả tên và mã (Seafreight · SEA_FREIGHT), nhưng Service, Shipping Type, Source, Origin, Destination vẫn là mã (SEA, LCL, CONTRACTED, VNSGN, GBSOU). Màn Rate & Cost > Sea FCL ra "No results found" cho VNSGN → GBSOU ngày 08/12 nên chưa so được. Cần xem ảnh trong issue để biết cột nào phải hiện tên (phiên Jira đã hết hạn) |
| COR-282 Phí customs Export + Import | Chưa test | Cần chạy cả luồng BC → Shipment có customs Export và Import; chưa làm lần này |

**Thay đổi đề xuất so với lần 2:** COR-260 và COR-261 không cần reopen nếu team chấp nhận dữ liệu cũ (tạo trước khi fix) vẫn trống tên phí. Nếu muốn dữ liệu cũ cũng đúng thì vẫn reopen. Danh sách nên reopen còn **COR-245, COR-185**.

**Lưu ý thêm:** khi chọn Charge Type ở popup Search Rate cho Sea, mặc định là "Customs" chứ không phải "Freight"; phải đổi tay mới ra phí cước.

## Lần 2: test lại các mục đã fix (04/12, 18:40–19:30)

Jira đọc lúc 18:35. Sau buổi chiều, thanhtld chuyển 11 issue (COR-261..266, 268, 273, 274, 281, 200) từ Selected sang [SIT] Test Done rồi Ready for UAT. Các chuyển trạng thái này không có comment nào. Test trên TEST bằng tài khoản test1, chỉ xem và nhập thử, không lưu dữ liệu. Claude không cập nhật Jira.

**Kết quả: 12 đạt, 1 đạt một phần (COR-277), 4 không đạt và nên reopen (COR-245, 185, 261, 260). COR-282, 285, 256, 262, 263, 264, 274 chưa test được; 6 issue cần dữ liệu mới chưa test lần này.**

| Issue | Trạng thái Jira | Kết quả | Bằng chứng |
|---|---|---|---|
| COR-270 Routes thêm dòng | Ready for UAT | Đạt | BC Routes có nút Add Row (lần 1 chưa có) |
| COR-269 Routes đính kèm file | Ready for UAT | Đạt (UI) | Mỗi dòng Routes có ô kéo thả file; chưa upload thật |
| COR-271 Trucker/Broker lookup | Ready for UAT | Đạt | Trucker mở Partner Search ra 2 đối tác trucker; Broker ra 1 (Alpha Trans) |
| COR-277 ETD/ETA bắt buộc | Done | Đạt một phần | BC Routes có ETD*, ETA*. Routes ở màn Create Order cột ETD chưa có dấu * |
| COR-245 Shipping Type theo mode | Done | **Không đạt, nên reopen** | Thêm tay dòng Air Freight: Shipping Type để trống, dropdown chỉ có AIR nhưng không tự chọn |
| COR-185 Grand Total Order | Done | **Không đạt, nên reopen** | Danh sách Order: DANASGN-ORD_2612_0033 "3.011,00 VND", 0030/0031 "1.337,00 VND", FASGARBHA-ORD_2612_0032 "1.792,00 VND" (số VND quá nhỏ) |
| COR-261 Pricing Prepare tên phí | Ready for UAT | **Không đạt, nên reopen** | Order VIEAIRVNHAN-ORD_2612_0035 (Q-2612-0045): cột Charge Name ở Pricing Prepare trống |
| COR-260 Quotation Builder tên phí | Ready for UAT | **Không đạt, nên reopen** | Cùng order: Quotation Builder chỉ có mã phí, Charge Name trống |
| COR-266 Costing kho | Ready for UAT | Đạt | Costing có Warehouse/Facility/Storage/Calc/Unit |
| COR-265 Costing hải quan | Ready for UAT | Đạt | Costing có Customs charge/Clearance/Declaration |
| COR-268 Currency ở Order | Ready for UAT | Đạt (test lại 05/12) | Order AUTCUSSGN-ORD_2612_0039 (AUTO_, Nominated): thêm 1 dòng buying 100 USD (tỷ giá 26.280), margin 20%. Đổi VND → USD: Costing 100,00 USD, Price visualization Buying 100 / Selling 120 / Profit 20 USD, Quotation Builder Grand Total 120,00 USD. Đổi về VND: 2.628.000 / 3.153.600 / 525.600 VND, Subtotal và Grand Total 3.153.600,00 VND, Commission Summary đúng. Lưu nháp, mở lại vẫn VND; danh sách Order hiện 3.153.600,00 VND. Lưu ý: Order tạo từ báo giá thì ô Currency bị khoá (Trinh xác nhận đúng thiết kế 05/12); sau khi đổi currency phải bấm Calculate lại thì Price visualization mới hiện số; Deduction chỉ mới kiểm với 0. |
| COR-273, COR-281 Unit hàng | Ready for UAT | Đạt | Order Info cargo Unit = CTN |
| COR-200 Target Margin | Ready for UAT | Đạt (xem) | Target Margin 20 khớp margin các dòng |
| COR-278 Tự sinh Service Job | Ready for UAT | Đạt | Tạo shipment từ BC sinh CUS-2612-0011..0015, TRK-0009..0011, WHS-0008/0009; CUS-2612-0015 nối SHP_2612_0035 / BC_2612_0039 / Q-2612-0051 |
| COR-246 Nhiệt độ âm ở Inquiry | Ready for Testing | Đạt | Create Inquiry, cargo dòng 1, Request Temperature nhận "-18" (không lưu) |
| COR-234 Export Terminal lookup | Done | Đạt | Q-2612-0045: Export Terminal là ô lookup, giá trị "VNBHA - Cảng ICD Biên Hòa" |
| COR-282 Phí customs ở Service Job | Ready for UAT | Đạt với dữ liệu mới; dữ liệu cũ vẫn sai | Test lại 05/12. Dữ liệu mới: CUS-2612-0015 có AR QUALITY_TEST 96 USD, VAT 8%, khớp đúng mục Customs của Q-2612-0051, nên đạt. Dữ liệu cũ SHP_2612_0029 (tạo trước khi fix) vẫn sai: CUS-2612-0013 (Export) nhận cả 3 dòng customs của Q-2612-0041 (2 dòng CUSTOMS_CLEARANCE 1.200.000 và 1 dòng INSPECTION 600.000), còn CUS-2612-0014 (Import) không có phí nào. Chưa có shipment mới có cả customs Export và Import để kiểm cách chia phí |
| COR-285 Quy đổi W/M | Ready for UAT | Đạt một phần | Test lại 05/12, mới kiểm được một phần. Q-2612-0041 (Sea LCL, hàng 200 KG và 1,00 CBM) có dòng HANDLING đơn vị W/M với Qty 1, đúng; lỗi cũ sẽ ra 1000. Chưa test với số lẻ như trong issue (5482 KG, 20.8 CBM) |
| COR-256 Search Rate hiện tên | Ready for Testing | Chưa test được | Rate & Cost > Customs: card báo 3 rate hợp lệ nhưng lưới ra "No results found" sau khi bấm Search (cần xem thêm) |
| COR-262, 263, 264 (xoá dòng, search rate, calc code) | Ready for UAT | Chưa test được | Chỉ thao tác được ở chế độ sửa, cần lưu dữ liệu |
| COR-274 Validity Date | Ready for UAT | Chưa test được | Issue không có mô tả; báo giá đang có Validity Date 2027-01-04 |
| COR-238, 161, 163, 168, 169, 170 | Ready for Testing / UAT | Chưa test lần này | Cần tạo dữ liệu mới |

**Điểm lạ mới thấy (chưa raise):**
- Quotation Builder của Q-2612-0045 hiện Equipment "LCL" trên cả dòng Air, Truck, Customs, Warehouse.
- Trang Quotation Management hiện Open Pipeline "1,738,786,231,264,129 VND", quá lớn so với thực tế; có thể cùng gốc với COR-185.
- AIR-2612-0007 có ETD 2026-12-02 sau ETA 2026-11-30, đã lưu được. Trùng COR-287 đang In Progress.

**Đề xuất cho team (Claude không tự làm trên Jira):** reopen COR-245, COR-185, COR-261, COR-260. Bổ sung mô tả cho COR-274. Ghi comment kết quả test vào các issue Ready for UAT, vì lần chuyển trạng thái chiều nay không có comment nào.

**Còn lại cho lần test tiếp theo (dừng chiều 05/12 theo Trinh):**

- COR-285: tạo một báo giá Sea LCL với hàng có số lẻ (ví dụ 5482 KG và 20.8 CBM) rồi kiểm Qty của dòng W/M phải ra 20.8.
- COR-282: cần một shipment mới có cả customs Export và Import để kiểm phí có chia đúng sang từng Service Job không.
- COR-256, COR-262, COR-263, COR-264: test ở màn Create Order (tab Quotation Info, Costing) mà không lưu. Nếu cần lưu thì dùng Order AUTO_ riêng. Không dùng AUTCUSSGN-ORD_2612_0039 vì một luồng test khác đang dùng Order này (đã có 14 dòng buying và gắn Q-2612-0057).

## Lần 1: Tóm tắt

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
