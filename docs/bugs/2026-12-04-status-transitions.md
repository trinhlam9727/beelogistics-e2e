# Lỗi chuyển trạng thái Task/Event, Job, Shipment, Consol (04/12/2026)

Môi trường TEST `https://oxenone-admin.alfinac.com/`, giao diện English, phiên `test1`. Ma trận đầy đủ: `docs/qa-release-0812/ma-tran-chuyen-trang-thai.md`.
Automation tái hiện: `tests/status/status-transitions.spec.ts`.

| Mã | Mức | Đối tượng | Mô tả | Tái hiện | Chứng từ | Quy tắc |
|---|---|---|---|---|---|---|
| BUG-STS-01 | Cao | Consol | Vòng đời ngược với quy tắc: Close Consol bật và đóng được khi Consol còn **DRAFT** (`consol/general/delete` → CLOSED), nhưng Consol **LOCKED** thì nút Close tắt và API trả `INVALID_STATUS`. Không đi được đường Draft → Lock → Close | Consol Management → chọn Consol DRAFT → Close Consol → Confirm | CSL_2612_0005 (DRAFT → CLOSED), CSL_2612_0006 (LOCKED, không Close được) | BR-CSL-03 |
| BUG-STS-02 | Cao | Shipment, Job | Trạng thái do hệ thống cập nhật không đổi: hoàn thành cả 5 milestone (Booking confirmed → Cargo delivered) mà Shipment vẫn `NEW` / stage `CREATED`, Job vẫn `NEW`, `current_milestone` của Job kẹt ở `MS_EXECUTING`. Trên toàn TEST, cột EXECUTING, DELIVERED, BILLING của Kanban Shipment đều 0; 163 Job đều NEW. Ô Current Milestone ở màn View Job trống dù API có giá trị | Shipment → Execution → Edit từng event chính → COMPLETED có ngày | SHP_2612_0017, SEA-2612-0021 | BR-SHP-04, vòng đời Shipment |
| BUG-STS-03 | Trung bình | Job | Hoàn thành "Departure from POL" và "Arrival at POD" có ngày thực tế nhưng ATD/ATA của Job vẫn trống | Như trên, mở Freight Job | SEA-2612-0021 | BR-SHP-04 |
| BUG-STS-04 | Cao (thiếu chức năng) | Freight/Service Job | Không có thao tác Close (có confirm), Reopen, Cancel Job: màn View/Edit Job chỉ có Back, Edit, Save; bundle giao diện không có API close/reopen/cancel cho freight-job. Ô Job Status chỉ đọc | Mở `/freight/freight-job/<id>` | SEA-2612-0021 | Vòng đời Job (Open → Close → Reopen, Open → Cancel) |
| BUG-STS-05 | Trung bình | Event | Đặt event COMPLETED mà không có Event date vẫn lưu được (`event_date: null`) | Execution → Edit Event → COMPLETED → Save, bỏ trống ngày | SHP_2612_0017 EVENT_1019 | Quyết định 05/12 #2 (giả định) |
| BUG-STS-06 | Thấp | Event | Đưa event COMPLETED về NEW với `event_date: null` nhưng ngày cũ vẫn giữ, milestone NEW mà vẫn hiện ngày | API event/update | SHP_2612_0017 EVENT_1036 | |
| BUG-STS-07 | Cao | Consol | Consol LOCKED và CLOSED vẫn sửa được khi mở thẳng URL `/freight/consol/edit/<code>`: form mở cho nhập, Update Consol báo "Update consol successful" và máy chủ lưu thay đổi. API detail trả `can_edit = Y` khi LOCKED. Trái với thông báo khi Lock "Once locked, the consol can no longer be updated" | Lock Consol → mở URL edit → sửa Vessel/Voyage → Update Consol | CSL_2612_0006 (LOCKED, transport_ref = AUTO_LOCKTEST), CSL_2612_0005 (CLOSED, AUTO_CLOSETEST) | BR-CSL-03 |
| BUG-STS-08 | Trung bình | Shipment | Hộp thoại Cancel Shipment ghi "All attached Jobs will be automatically detached" nhưng sau khi hủy Job vẫn gắn: `shipment/job/list` vẫn trả Job, Shipment No. của Job vẫn là số Shipment đã hủy | Shipments → Action → Cancel → nhập lý do → Confirm Cancel | SHP_2612_0030 / SEA-2612-0036 (cũng gặp ở SHP_2612_0011 / SEA-2612-0015) | Quyết định 05/12 #1 (giả định) |
| BUG-STS-09 | Cao (cần xác nhận tay) | Shipment | Trên máy Trinh (Playwright, operator01) bấm tab **Tasks** của màn Edit Shipment làm trang treo hẳn (renderer không phản hồi > 60 giây), lặp lại ở 1280x800 và 1600x1000; tab **Execution** treo chập chờn. Phiên test1 trong trình duyệt của Claude sáng 04/12 vẫn mở được hai tab này | Edit Shipment → bấm tab Tasks | SHP_2612_0017 | |

## Ghi nhận khác

- Lock, Unlock, Close Consol không cập nhật `updated_by` / `updated_at` (CSL_2612_0005 đóng lúc 15:54 nhưng updated_at vẫn 15:02).
- Consol CLOSED vẫn bật nút Generate SI.
- Event có thể hoàn thành không theo thứ tự (Cargo delivered trước Arrival at POD), không cảnh báo.
- Shipment không trả `cancel_reason` trong `shipment/general/view` nên không xem lại được lý do hủy.
