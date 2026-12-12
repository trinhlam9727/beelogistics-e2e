# Kết quả A8 – Shipment, Freight Job, Service Job, Consol (TEST, test1)

Cập nhật: 08/12/2026 12:45 (giờ VN): đã chạy 6 TC còn lại (SHP_004/005, CSL_007/019/020/021). 05/12 17:45: thêm phần Consol (TC_CSL, TC_JOB_LCL). Dữ liệu tạo mới: AIR-2612-0009 (id 193, service note AUTO_A8). Dữ liệu dùng chung có sửa: SEA-2612-0042 (thêm parties, HBL agent ECU, service note AUTO_A8), CUS-2612-0016 (Freight Ops Owner = test1, Bill-to = Customer). AIR-2612-0009 attach vào SHP_2612_0036 rồi đã detach.

| TC | Kết quả | Ghi chú / bằng chứng |
|---|---|---|
| TC_SHP_001 | Pass | Form Create Shipment không có Direction. (Thẻ danh sách Shipment vẫn hiện "Export" lấy từ Job.) |
| TC_SHP_002 | Không áp dụng | Shipment không có cargo summary; Trinh 05/12: không cần (BA xác nhận lại). BUG-A8-05 rút lại |
| TC_SHP_003 | Pass | SHP_2612_0036: Est AR 142,594,041 = Σ 11 dòng AR của 4 Job; Est AP 118,828,368; GP 23,765,673; Margin 16.67% |
| TC_SHP_004 | Fail | 08/12: SEA-2612-0048 thêm chặng VNSGN→SGSCT→GBSOU (TEST không có SGSIN, dùng SGSCT). SHP_2612_0043 có 6 milestone theo thứ tự Booking confirmed → Departure from POL → Arrival at POD → Cargo delivered → Arrival at POT (SGSCT) → Departure from POT: mốc chuyển tải bị xếp sau POD. Tên mốc cuối là "Cargo delivered", không phải "Shipment completed". BUG-A8-14 |
| TC_SHP_005 | Fail | 08/12: trước khi nhập, Departure from POL của SHP_2612_0043 màu xám (NEW). Nhập ATD 2026-12-08 cho chặng 1 của SEA-2612-0048 và Save: Job chuyển Departed, nhưng milestone Departure của Shipment vẫn NEW, màu xám, Shipment vẫn New. BUG-A8-15 |
| TC_JOB_001 | Pass | Edit: Shipment No/BC No/Quotation read-only, ETD sửa được |
| TC_JOB_002 | Không áp dụng | Trinh 05/12: Job không cần cờ "hàng chỉ định" |
| TC_JOB_003 | Pass | SEA-2612-0042 lưu được khi Nominating Agent trống, HBL agent có |
| TC_JOB_004 | Pass | Save báo "This field is required" ở HBL/HAWB Agent. Ghi nhận: Job tự sinh từ BC và màn Create Job không bắt parties, nhưng Edit thì bắt → Job sinh ra không lưu lại được nếu chưa nhập parties |
| TC_JOB_005 | Fail (nhẹ) | Shipping Line/Airline chọn từ master (Vietnam Airlines) nhưng không hiện mã carrier |
| TC_JOB_006 | Blocked | Không thêm được chặng 3. BUG-A8-02 |
| TC_JOB_007 | Fail | AIR-2612-0009: chặng 2 DEFRA→FRCDG, POD = DEFRA, Save Job thành công, không báo lỗi. BUG-A8-03 |
| TC_JOB_008 | Pass | Job FCL SEA-2612-0043 không có Consol mode (nhưng Job LCL cũng không có – xem JOB_LCL_001) |
| TC_JOB_009 | Pass một phần | View khóa trường, Edit mở, Save khóa lại. Không có nút Cancel trong Edit, chỉ có Back (thoát không hỏi, không lưu) |
| TC_JOB_010 | Fail | Attach Job từ Shipment không hiện popup hỏi đồng bộ; attach lưu ngay, Cancel không hoàn tác; cho gắn Job AIR làm Main thứ 2 vào Shipment SEA. BUG-A8-06 |
| TC_JOB_011 | Fail | Service note lưu nhưng không hiện ở header Job. BUG-A8-04 |
| TC_JOB_012 | Pass (tham chiếu A3) | Task PENDING/COMPLETED, deadline = ngày tạo + 2 (A3 đã kiểm 04/12) |
| TC_SVC_001 | Pass | CUS-2612-0016 Freight Ops Owner = test1, khác Job Freight (trống) |
| TC_SVC_002 | Pass | Customs Job Import: ETA thành bắt buộc, Create báo "This field is required" |
| TC_CSL_001 | Không áp dụng (hỏi BA) | Consol Schedule không có ô ETD/ETA, chỉ có lịch lặp + transit time. Tháng 12 chưa có schedule nào |
| TC_CSL_002 | Không áp dụng (hỏi BA) | Như CSL_001 |
| TC_CSL_003 | Không áp dụng (hỏi BA) | Như CSL_001 |
| TC_CSL_004 | Pass | BATCH_2612_0015 lưu được khi để trống Linked Schedule |
| TC_CSL_005 | Pass | Gắn ORD_2612_0051 (3 CBM/500 kg) + ORD_2612_0052 (5 CBM/800 kg) → Cargo Summary 8,00 CBM / 1.300 kg. Nhưng Batch nhận cả Order đang Draft. BUG-A8-10 |
| TC_CSL_006 | Pass | Convert BATCH_2612_0016 (tick BC + Shipment + Job) → CSL_2612_0021, BC_2612_0066/0067, SHP_2612_0042/0043, SEA-2612-0047/0048; 2 Order chuyển Confirmed, 2 Job "Attached to Consol" |
| TC_CSL_007 | Blocked | 08/12: popup Search Orders của Batch không liệt kê Order đã nằm trong Batch khác (ORD_2612_0051/0052 không hiện). Order đã có Shipment mà chưa vào Batch đều là dữ liệu của vai khác (ví dụ ORD_2612_0042, 0049), Convert sẽ tạo thêm Consol/Job trên dữ liệu đó nên không chạy |
| TC_CSL_008 | Pass | Mở Convert rồi Cancel: Batch vẫn OPEN, không sinh Consol |
| TC_CSL_009 | Pass | Popup Attach Existing Booking có 16 CB; sau khi gắn CBN_2611_0024 thì danh sách còn 15, không còn CB đã gắn |
| TC_CSL_010 | Fail | Consol đã gắn CBN_2611_0024, chọn thêm CBN_2611_0023 vẫn vào popup cập nhật routing, không bị chặn, không yêu cầu Detach trước (đã đóng popup, không gắn). BUG-A8-09 |
| TC_CSL_011 | Fail một phần | Apply changes: Consol nhận ETD 2026-11-09, ETA 2026-12-08, POL/POD theo CB. Nhưng bảng so sánh luôn hiện cột "Current value" = "—" dù Consol đang có VNSGN/GBSOU/ETD 09/12; không có dòng Carrier name. BUG-A8-08 |
| TC_CSL_012 | Fail | Keep current: CB được gắn nhưng Consol bị xóa Origin, Destination, ETD, ETA và chặng vận chuyển. BUG-A8-08 |
| TC_CSL_013 | Fail | Vessel nhập tay "ONE HAMBURG" bị ghi đè thành "ONE OWL" ngay cả khi chọn Keep current. BUG-A8-08 |
| TC_CSL_014 | Fail | Sửa SEA-2612-0048 từ 5 lên 6 CBM: Cargo Summary của Consol thành 9 CBM, không có cảnh báo lệch so với 8 CBM. BUG-A8-12 |
| TC_CSL_015 | Pass | Không có cảnh báo khi cargo khớp |
| TC_CSL_016 | Fail (tham chiếu A3) | BUG-STS-07: Consol LOCKED vẫn sửa được |
| TC_CSL_017 | Fail (tham chiếu A3) | BUG-STS-01: Close chỉ chạy từ DRAFT, không từ LOCKED |
| TC_CSL_018 | Fail (tham chiếu A3) | BUG-STS-01: Consol DRAFT vẫn Close được |
| TC_CSL_019 | Blocked | 08/12: tạo được CSL_2612_0022 (Import, LCL, GBSOU→VNSGN, vessel AUTO_A8_IMP). Không có thao tác phát hành Arrival notice: không có ở thanh thao tác danh sách Consol, tab Master Document, Pre-alert, cũng không có trong loại tài liệu System generate. BUG-A8-16 |
| TC_CSL_020 | Blocked | 08/12: không có chức năng in B/L. System generate chỉ có AP Invoice, AR Receipt, BC Route Upload, Collect on behalf, Manifest Consol Document (và loại thử AUTO_A10). Menu BL/AWB đã bỏ. BUG-A8-16 |
| TC_CSL_021 | Blocked | 08/12: không có Generate AWB, cùng lý do TC_CSL_020. BUG-A8-16 |
| TC_CSL_022 | Blocked | Split BATCH_2612_0015 → 0015 + 0016 chạy được, nhưng Consol Batch không có thao tác Cancel và không có trạng thái CANCELLED (chỉ OPEN/EXPIRED/CONVERTED). BUG-A8-11 |
| TC_CSL_023 | Blocked | Merge 0015 vào 0016 chạy được (0015 còn lại rỗng, vẫn OPEN), nhưng không Cancel được Batch. BUG-A8-11 |
| TC_JOB_LCL_001 | Fail (nhẹ) | SEA-2612-0047 (LCL): tab Consol có CSL_2612_0021, nhưng không có trường Consol mode và không có link Consol batch. BUG-A8-13 |
| TC_JOB_LCL_002 | Pass | Create Freight Job từ CSL_2612_0021: ETD 2026-11-09, ETA 2026-12-08, POL VNSGN, POD GBSOU lấy từ Consol (đã Cancel, không tạo Job) |
| TC_JOB_LCL_003 | Blocked | Attach Job không có lựa chọn đồng bộ / không đồng bộ (BUG-A8-06) |

## Dữ liệu Consol của A8 (AUTO_A8)
- FASGARBHA-ORD_2612_0051 (id 128, 10 CTN/500 kg/3 CBM) và FASGARBHA-ORD_2612_0052 (id 129, 20 CTN/800 kg/5 CBM), cả hai đã Confirmed.
- BATCH_2612_0015 (rỗng sau Merge, OPEN), BATCH_2612_0016 (CONVERTED) → CSL_2612_0021; BC_2612_0066/0067; SHP_2612_0042/0043; SEA-2612-0047 (id 195), SEA-2612-0048 (id 196, đã sửa 6 CBM và thêm parties).
- CSL_2612_0021 đã sửa: Master Shipper FASGARBHA, Consignee/Notify ANPHUSGN và FASGARBHA, ETD/ETA nay theo CB (09/11 → 08/12), Vessel ONE OWL.
- Dùng tạm CBN_2611_0024 (dữ liệu tháng 11, không thuộc A1/A4/A5) để thử gắn CB, đã Detach trả lại. Không tạo được CB riêng vì màn Create Carrier Booking bắt buộc đính kèm file.

## Dữ liệu thêm ngày 08/12
- SEA-2612-0048 (id 196): chặng 1 VNSGN→SGSCT (ETA 15/12, ATD 08/12), chặng 2 SGSCT→GBSOU (ETA 30/12); Job chuyển Departed.
- CSL_2612_0022: Consol Import LCL GBSOU→VNSGN, ETD 01/12, ETA 08/12, vessel AUTO_A8_IMP, DRAFT, chưa có Job.

## Bug nháp
- BUG-A8-01 (High): Thẻ Job ở danh sách Freight Job tính cargo = Σ(số kiện × GW) và Σ(số kiện × CBM). SEA-2612-0042: 2 dòng 100 PKG/100 kg/0.3 và 0.7 CBM → thẻ 20,000 KGS, 100 CBM (đúng: 200 kg, 1 CBM). AIR-2612-0008 165,532.5 KGS (= 105 × 1,576.5).
- BUG-A8-02 (High): Thêm chặng 3 cho Job Air báo "Điểm đi chặng 3 (FRCDG) phải trùng điểm đến chặng liền trước (DEFRA)" dù chặng 2 kết thúc ở FRCDG.
- BUG-A8-03 (Medium): Không kiểm tra chặng cuối khớp POD/Final Destination (BR-JOB-04).
- BUG-A8-04 (Low): Service note không hiển thị ở header Job (BR-JOB-08).
- ~~BUG-A8-05~~ rút lại: Trinh 05/12 Shipment không cần cargo summary (BA xác nhận lại).
- BUG-A8-06 (High): Attach Job không hỏi đồng bộ (BR-JOB-07), không hoàn tác bằng Cancel, cho 2 Job Main khác mode.
- BUG-A8-01 (bổ sung): tái hiện trên dữ liệu sạch CSL_2612_0021: tab Freight Job/House Shipments hiện 5.000 kg/30 CBM và 16.000 kg/100 CBM thay vì 500/3 và 800/5; tab Cargo Summary đúng. Phần lưới Consol trùng BUG-SMOKE-09, phần thẻ danh sách Freight Job là mới.
- BUG-A8-07 (Medium, trùng BUG-SMOKE-09): KPI "Number of freight jobs" của Consol = 0 dù có 2 Job (CSL_2612_0020, CSL_2612_0021).
- BUG-A8-08 (High): Gắn Carrier Booking vào Consol: chọn Keep current vẫn xóa POL/POD/ETD/ETA và chặng của Consol, ghi đè Vessel nhập tay; bảng so sánh luôn hiện Current value "—", thiếu Carrier name (BR-CSL-04).
- BUG-A8-09 (High): Consol đã có Carrier Booking vẫn cho gắn CB thứ hai, không yêu cầu Detach (BR-CBK-01).
- BUG-A8-10 (Medium): Consol Batch nhận Order Draft (ORD_2612_0052 lúc Draft); popup Search Orders liệt kê cả Draft, Submitted, Cancelled và FCL; Order List của Batch giữ trạng thái DRAFT cũ sau khi Order đã Receive; nút Save của Batch báo "Đã có lỗi xảy ra" (HTTP 400) dù order đã được gắn ngay khi Add.
- BUG-A8-11 (High, Trinh 05/12: Cancel Batch thuộc release 08/12): Consol Batch không có thao tác Cancel, không có trạng thái CANCELLED → không kiểm được BR-CSL-07.
- BUG-A8-12 (Medium): Không có cảnh báo lệch cargo giữa Consol và tổng Job (BR-CSL-05).
- BUG-A8-13 (Low): Job LCL không có trường Consol mode và link Consol batch (BR-JOB-05).

## Ghi nhận nhỏ (chưa tính bug)
- Package Summary của Batch hiện "Total Jobs 2" khi chưa có Job nào (đang đếm Order).
- Batch mới tạo không hiện ở danh sách mặc định, phải tìm theo số Batch.
- Popup Search Orders hiện Last Updated Date 1970-01-01.
- Lỗi bắt buộc Master Shipper/Consignee hiện chữ kỹ thuật "expected string, received null".
- Create Carrier Booking từ Consol không điền sẵn Origin/Destination của Consol và bắt buộc đính kèm file.
- BUG-A8-14 (Medium): Milestone Shipment có cảng chuyển tải xếp sai thứ tự: Arrival/Departure at POT nằm sau Arrival at POD và Cargo delivered; mốc cuối tên "Cargo delivered" thay vì "Shipment completed" (BR-SHP-04).
- BUG-A8-15 (Medium): Nhập ATD trên Job (Job thành Departed) nhưng milestone Departure from POL của Shipment vẫn NEW, màu xám (BR-SHP-04). Gần với BUG-STS-02 của A3 (Shipment không đi theo milestone).
- BUG-A8-16 (High, cần BA xác nhận phạm vi): Không có Arrival notice cho Consol Import, không in B/L, không Generate AWB (BR-CSL-03 tự Lock khi phát hành AN, BR-CSL-06).

## Ghi nhận nhỏ 08/12
- Sau khi nhập ATD, Job chuyển Departed (trước đây mọi Job đều NEW). Bấm Save lần nữa báo "Saved General information, but Parties failed: Freight Job ... đang ở trạng thái DEPARTED, không được sửa thông tin lô hàng" dù không sửa parties.
- Lưu chặng mà các chặng chưa nối tới POD thì báo cảnh báo "the legs do not run from POL ... to POD ... yet (required when updating the job)": có kiểm tra chặng/POD ở mức cảnh báo, cần xem lại BUG-A8-03.
- Danh mục cảng TEST không có SGSIN (chỉ có SGSCT, SGZZZ).
- Danh sách Consol trống khi mở trang, phải bấm Search mới hiện.
- Màn Create Consol có trường Consol Mode khi chọn LCL, nhưng Job LCL vẫn không có (BUG-A8-13).
