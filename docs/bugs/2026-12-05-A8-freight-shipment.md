# Lỗi tìm thấy ở vai A8: Shipment, Freight Job, Service Job, Consol (05/12/2026)

Môi trường TEST `https://oxenone-admin.alfinac.com/`, user `test1`, giao diện English. Dữ liệu tạo mới gắn tiền tố `AUTO_A8`.
Kết quả từng test case: `docs/qa-release-0812/ket-qua-vai/ket-qua-A8-freight-shipment.md`. Chuẩn đối chiếu: `docs/qa-release-0812/buc-tranh-nghiep-vu.md`. Lỗi xảy ra trong lúc TEST sập (13:38–15:20) không tính.

Tổng hợp: SHP 5, JOB 12, SVC 2, CSL 23, JOB_LCL 3 = 45 TC, tất cả đã có kết quả (08/12: SHP_004/005 Fail, CSL_007/019/020/021 Blocked). Consol + Job LCL: 7 Pass, 9 Fail (3 tham chiếu lỗi A3), 3 Blocked, 3 không áp dụng (hỏi BA), 4 chưa chạy.

| Mã | Mức | Bước | Mô tả | Chứng từ | Quy tắc |
|---|---|---|---|---|---|
| BUG-A8-01 | Cao | Freight Job list, Consol | Cargo trên thẻ danh sách Freight Job và tab Freight Job / House Shipments của Consol nhân GW và CBM với số kiện. SEA-2612-0042 (2 dòng 100 PKG, 100 kg, 0,3 và 0,7 CBM) hiện 20.000 KGS / 100 CBM thay vì 200 kg / 1 CBM; AIR-2612-0008 hiện 165.532,5 KGS (= 105 × 1.576,5). Tái hiện trên dữ liệu sạch CSL_2612_0021: 5.000 kg / 30 CBM và 16.000 kg / 100 CBM thay vì 500 / 3 và 800 / 5. Tab Cargo Summary của Consol đúng. Phần lưới Consol trùng BUG-SMOKE-09 | SEA-2612-0042, AIR-2612-0008, CSL_2612_0021 (SEA-2612-0047/0048) | BR-CSL-05 |
| BUG-A8-02 | Cao | Freight Job (Air) → Routing | Thêm chặng 3 báo "Điểm đi chặng 3 (FRCDG) phải trùng điểm đến chặng liền trước (DEFRA)" dù chặng 2 kết thúc ở FRCDG: không thêm được chặng 3 | AIR-2612-0009 | BR-JOB-04 |
| BUG-A8-03 | Trung bình | Freight Job → Routing | Chặng cuối DEFRA→FRCDG trong khi POD = DEFRA, Save vẫn thành công, không kiểm tra chặng cuối khớp POD / Final Destination | AIR-2612-0009 | BR-JOB-04 |
| BUG-A8-04 | Thấp | Freight Job | Service note lưu được nhưng không hiện ở header Job | SEA-2612-0042, AIR-2612-0009 | BR-JOB-08 |
| ~~BUG-A8-05~~ | Rút lại (Trinh 05/12, BA xác nhận lại) | Shipment | Shipment không có cargo summary (GW/CBM) lấy từ các Job. **Trinh 05/12: Shipment không cần cargo summary**, chờ BA xác nhận | SHP_2612_0036 | BR-SHP-02 |
| BUG-A8-06 | Cao | Shipment → Attach Job | Attach Job không hỏi đồng bộ / không đồng bộ dữ liệu, lưu ngay, Cancel không hoàn tác; cho gắn Job AIR làm Main thứ hai vào Shipment SEA | SHP_2612_0036, AIR-2612-0009 (đã detach) | BR-JOB-07 |
| BUG-A8-07 | Trung bình | Consol | KPI "Number of freight jobs" = 0 dù Consol có 2 Job (trùng một phần BUG-SMOKE-09) | CSL_2612_0020, CSL_2612_0021 | |
| BUG-A8-08 | Cao | Consol → Attach Carrier Booking | Popup cập nhật routing: chọn **Keep current** vẫn xóa Origin, Destination, ETD, ETA và các chặng của Consol, và ghi đè Vessel nhập tay (ONE HAMBURG → ONE OWL). Bảng so sánh luôn hiện cột Current value "—" dù Consol đang có VNSGN / GBSOU / ETD 09/12, và không có dòng Carrier name. **Apply changes** thì đúng (nhận ETD 2026-11-09, ETA 2026-12-08, POL/POD theo CB) | CSL_2612_0021, CBN_2611_0024 (đã detach) | BR-CSL-04 |
| BUG-A8-09 | Cao | Consol → Attach Carrier Booking | Consol đã gắn CBN_2611_0024, chọn thêm CBN_2611_0023 vẫn vào popup cập nhật routing, không chặn, không yêu cầu Detach CB cũ (đã đóng popup, không gắn) | CSL_2612_0021 | BR-CBK-01 |
| BUG-A8-10 | Trung bình | LCL Consol Batch | Batch nhận Order đang Draft (ORD_2612_0052 lúc Draft được gắn ngay khi Add). Popup Search Orders liệt kê cả Draft, Submitted, Cancelled và FCL; cột Last Updated hiện 1970-01-01. Order List của Batch giữ trạng thái DRAFT cũ sau khi Order đã Receive. Nút Save của Batch báo "Đã có lỗi xảy ra" (HTTP 400) dù Order đã gắn | BATCH_2612_0015, FASGARBHA-ORD_2612_0052 | BR-CSL-02 |
| BUG-A8-11 | Cao (Trinh 05/12: Cancel Batch thuộc release 08/12) | LCL Consol Batch → Split/Merge | Split và Merge Batch chạy được, nhưng Batch không có thao tác Cancel và không có trạng thái CANCELLED (chỉ OPEN / EXPIRED / CONVERTED). Merge để Batch nguồn rỗng vẫn ở OPEN. TC_CSL_022/023 Blocked | BATCH_2612_0015, BATCH_2612_0016 | BR-CSL-07 |
| BUG-A8-12 | Trung bình | Consol ↔ Freight Job | Sửa SEA-2612-0048 từ 5 lên 6 CBM: Cargo Summary của Consol thành 9 CBM, không có cảnh báo lệch | CSL_2612_0021 | BR-CSL-05 |
| BUG-A8-13 | Thấp | Freight Job LCL | Job LCL có tab Consol (CSL_2612_0021) nhưng không có trường Consol mode và không có link Consol batch | SEA-2612-0047 | BR-JOB-05 |
| BUG-A8-14 | Trung bình | Shipment → Milestones (08/12) | Shipment có cảng chuyển tải: milestone xếp Booking confirmed → Departure from POL → Arrival at POD → Cargo delivered → Arrival at POT (SGSCT) → Departure from POT. Mốc chuyển tải nằm sau POD; mốc cuối tên "Cargo delivered" thay vì "Shipment completed". TEST không có SGSIN nên dùng SGSCT | SHP_2612_0043, SEA-2612-0048 | BR-SHP-04 |
| BUG-A8-15 | Trung bình | Freight Job ATD → Shipment milestone (08/12) | Nhập ATD 2026-12-08 cho chặng 1 và Save: Job chuyển Departed nhưng milestone Departure from POL của Shipment vẫn NEW, màu xám; Shipment vẫn New (gần BUG-STS-02) | SHP_2612_0043, SEA-2612-0048 | BR-SHP-04 |
| BUG-A8-16 | Cao (BA xác nhận phạm vi) | Consol → tài liệu (08/12) | Không có Arrival notice cho Consol Import, không in B/L, không Generate AWB. System generate chỉ có AP Invoice, AR Receipt, BC Route Upload, Collect on behalf, Manifest Consol Document. TC_CSL_019/020/021 Blocked | CSL_2612_0022 (Import, AUTO_A8_IMP) | BR-CSL-03, BR-CSL-06 |

## Lỗi của vai khác được tham chiếu
- TC_CSL_016: BUG-STS-07 (Consol LOCKED vẫn sửa được). TC_CSL_017/018: BUG-STS-01 (Close chỉ chạy từ DRAFT). Xem `docs/bugs/2026-12-04-status-transitions.md`.

## Ghi nhận nhỏ (chưa tính bug)
- Package Summary của Batch hiện "Total Jobs 2" khi chưa có Job nào (đang đếm Order).
- Batch mới tạo không hiện ở danh sách mặc định, phải tìm theo số Batch.
- Lỗi bắt buộc Master Shipper/Consignee của Consol hiện chữ kỹ thuật "expected string, received null".
- Create Carrier Booking từ Consol không điền sẵn Origin/Destination và bắt buộc đính kèm file. Popup Attach Existing Booking bỏ qua bộ lọc "Has Attach Consol", liệt kê cả CB FCL và tuyến khác.
- Job tự sinh từ BC và màn Create Job không bắt nhập parties, nhưng Edit thì bắt, nên Job sinh ra không Save lại được nếu chưa nhập parties.
- Shipping Line/Airline chọn từ master nhưng không hiện mã carrier.

## Cần BA xác nhận
- TC_CSL_001–003: Consol Schedule hiện không có ETD/ETA (chỉ lịch lặp + transit time), nên các TC theo ETD/ETA không áp dụng.
- TC_JOB_002: đã chốt (Trinh 05/12) Job không cần cờ "hàng chỉ định" → không áp dụng.
- BUG-A8-05: Trinh 05/12 trả lời Shipment không cần cargo summary (còn dấu hỏi) → rút lại, BA xác nhận.
- BUG-A8-11: Trinh 05/12 xác nhận Cancel Consol Batch thuộc release 08/12.

## Ghi nhận 08/12
- Sau khi nhập ATD, Job chuyển Departed; Save lại báo "Saved General information, but Parties failed ... DEPARTED" dù không sửa parties.
- Lưu chặng chưa nối tới POD có cảnh báo "the legs do not run from POL ... to POD ... yet": cần xem lại BUG-A8-03.
- Danh sách Consol trống khi mở trang, phải bấm Search. Danh mục cảng không có SGSIN.
- TC_CSL_007 Blocked: popup Search Orders của Batch không liệt kê Order đã nằm trong Batch khác; Order có Shipment chưa vào Batch đều thuộc vai khác.
