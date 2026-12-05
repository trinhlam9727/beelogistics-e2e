# Kết quả A8 – Shipment, Freight Job, Service Job, Consol (TEST, test1)

Cập nhật: 05/12/2026 17:45 (giờ VN), đã thêm phần Consol (TC_CSL, TC_JOB_LCL). Dữ liệu tạo mới: AIR-2612-0009 (id 193, service note AUTO_A8). Dữ liệu dùng chung có sửa: SEA-2612-0042 (thêm parties, HBL agent ECU, service note AUTO_A8), CUS-2612-0016 (Freight Ops Owner = test1, Bill-to = Customer). AIR-2612-0009 attach vào SHP_2612_0036 rồi đã detach.

| TC | Kết quả | Ghi chú / bằng chứng |
|---|---|---|
| TC_SHP_001 | Pass | Form Create Shipment không có Direction. (Thẻ danh sách Shipment vẫn hiện "Export" lấy từ Job.) |
| TC_SHP_002 | Fail | Shipment SHP_2612_0036 không có trường cargo nào (GW/CBM) → không thể hiển thị cargo lấy từ Job. BUG-A8-05 |
| TC_SHP_003 | Pass | SHP_2612_0036: Est AR 142,594,041 = Σ 11 dòng AR của 4 Job; Est AP 118,828,368; GP 23,765,673; Margin 16.67% |
| TC_SHP_004 | Chưa chạy | Cần Shipment có cảng chuyển tải. Ghi nhận: milestone xếp lẫn event Customs/Warehouse trước "Booking confirmed" |
| TC_SHP_005 | Chưa chạy | Cần Shipment AUTO_A8 riêng để nhập ATD |
| TC_JOB_001 | Pass | Edit: Shipment No/BC No/Quotation read-only, ETD sửa được |
| TC_JOB_002 | Blocked | Không có cờ "hàng chỉ định" trên Job (chỉ có nhãn "For Nominated" ở Nominating Agent) – hỏi BA |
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
| TC_CSL_007 | Chưa chạy | Cần Order đã có Shipment nhưng vẫn gắn được vào Batch; chưa dựng được dữ liệu |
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
| TC_CSL_019 | Chưa chạy | Cần Consol Import + phát hành Arrival notice |
| TC_CSL_020 | Chưa chạy | In B/L chưa kiểm |
| TC_CSL_021 | Chưa chạy | Generate AWB chưa kiểm (cần Consol Air) |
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

## Bug nháp
- BUG-A8-01 (High): Thẻ Job ở danh sách Freight Job tính cargo = Σ(số kiện × GW) và Σ(số kiện × CBM). SEA-2612-0042: 2 dòng 100 PKG/100 kg/0.3 và 0.7 CBM → thẻ 20,000 KGS, 100 CBM (đúng: 200 kg, 1 CBM). AIR-2612-0008 165,532.5 KGS (= 105 × 1,576.5).
- BUG-A8-02 (High): Thêm chặng 3 cho Job Air báo "Điểm đi chặng 3 (FRCDG) phải trùng điểm đến chặng liền trước (DEFRA)" dù chặng 2 kết thúc ở FRCDG.
- BUG-A8-03 (Medium): Không kiểm tra chặng cuối khớp POD/Final Destination (BR-JOB-04).
- BUG-A8-04 (Low): Service note không hiển thị ở header Job (BR-JOB-08).
- BUG-A8-05 (Medium, cần BA xác nhận): Shipment không có cargo summary (BR-SHP-02).
- BUG-A8-06 (High): Attach Job không hỏi đồng bộ (BR-JOB-07), không hoàn tác bằng Cancel, cho 2 Job Main khác mode.
- BUG-A8-01 (bổ sung): tái hiện trên dữ liệu sạch CSL_2612_0021: tab Freight Job/House Shipments hiện 5.000 kg/30 CBM và 16.000 kg/100 CBM thay vì 500/3 và 800/5; tab Cargo Summary đúng. Phần lưới Consol trùng BUG-SMOKE-09, phần thẻ danh sách Freight Job là mới.
- BUG-A8-07 (Medium, trùng BUG-SMOKE-09): KPI "Number of freight jobs" của Consol = 0 dù có 2 Job (CSL_2612_0020, CSL_2612_0021).
- BUG-A8-08 (High): Gắn Carrier Booking vào Consol: chọn Keep current vẫn xóa POL/POD/ETD/ETA và chặng của Consol, ghi đè Vessel nhập tay; bảng so sánh luôn hiện Current value "—", thiếu Carrier name (BR-CSL-04).
- BUG-A8-09 (High): Consol đã có Carrier Booking vẫn cho gắn CB thứ hai, không yêu cầu Detach (BR-CBK-01).
- BUG-A8-10 (Medium): Consol Batch nhận Order Draft (ORD_2612_0052 lúc Draft); popup Search Orders liệt kê cả Draft, Submitted, Cancelled và FCL; Order List của Batch giữ trạng thái DRAFT cũ sau khi Order đã Receive; nút Save của Batch báo "Đã có lỗi xảy ra" (HTTP 400) dù order đã được gắn ngay khi Add.
- BUG-A8-11 (High, có thể là tính năng chưa làm): Consol Batch không có thao tác Cancel, không có trạng thái CANCELLED → không kiểm được BR-CSL-07.
- BUG-A8-12 (Medium): Không có cảnh báo lệch cargo giữa Consol và tổng Job (BR-CSL-05).
- BUG-A8-13 (Low): Job LCL không có trường Consol mode và link Consol batch (BR-JOB-05).

## Ghi nhận nhỏ (chưa tính bug)
- Package Summary của Batch hiện "Total Jobs 2" khi chưa có Job nào (đang đếm Order).
- Batch mới tạo không hiện ở danh sách mặc định, phải tìm theo số Batch.
- Popup Search Orders hiện Last Updated Date 1970-01-01.
- Lỗi bắt buộc Master Shipper/Consignee hiện chữ kỹ thuật "expected string, received null".
- Create Carrier Booking từ Consol không điền sẵn Origin/Destination của Consol và bắt buộc đính kèm file.
