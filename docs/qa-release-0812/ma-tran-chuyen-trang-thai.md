# Ma trận chuyển trạng thái: Task/Event, Job, Shipment, Consol (chạy 04/12/2026)

Môi trường TEST `https://oxenone-admin.alfinac.com/`, giao diện English. Chạy tay qua trình duyệt (phiên đăng nhập `test1`) và đọc kết quả qua API của app.
Chuẩn đối chiếu: `buc-tranh-nghiep-vu.md` (mục Vòng đời trạng thái, BR-JOB-09, BR-CSL-03). Lỗi chi tiết: `docs/bugs/2026-12-04-status-transitions.md`.
Automation: `tests/status/status-transitions.spec.ts` (mã ST-xx dưới đây). Dữ liệu chỉ dùng bản ghi smoke/AUTO_: SHP_2612_0017 (Job SEA-2612-0021), SHP_2612_0030 (Trinh cho hủy), CSL_2612_0005, CSL_2612_0006.

## Trạng thái thật trên TEST

| Đối tượng | Trạng thái có trên TEST | Ai đổi |
|---|---|---|
| Task (Shipment/Job) | PENDING, COMPLETED | Người dùng (Edit Task) |
| Event | NEW, PENDING, COMPLETED | Người dùng (Edit Event, tab Execution) |
| Milestone | NEW / COMPLETED, đi theo event chính (is_primary = Y): Booking confirmed, Departure from POL, Arrival at POD, D/O released, Cargo delivered | Hệ thống |
| Freight/Service Job | `job_status` NEW (163/163 Job trên TEST đều NEW/CREATED). Ô Job Status chỉ đọc. Không có nút Close/Reopen/Cancel | Hệ thống |
| Shipment | `shipment_status` NEW, CANCELLED; `current_stage` CREATED, EXECUTING, DELIVERED, BILLING, CLOSED (cột Kanban). "Updated by the system" | Hệ thống + Cancel |
| Consol | DRAFT, SI_SUBMITTED, LOCKED, CLOSED | Lock / Unlock / Close Consol trên màn Consol Management |

## Task

| Mã | Từ | Hành động | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|---|
| ST-TSK-01 | — | Mở Edit Task | Chỉ PENDING, COMPLETED (BR-JOB-09) | PENDING, COMPLETED | PASS |
| ST-TSK-02 | PENDING | Chọn COMPLETED, Save | COMPLETED, đếm Completed tăng | "Task updated successfully", 1/31 (3%) | PASS |
| ST-TSK-03 | COMPLETED | Chọn PENDING, Save | Về PENDING | Về PENDING | PASS |
| ST-TSK-04 | — | Deadline mặc định | Ngày tạo + 2 | Tạo 04/12 13:42 → deadline 06/12 13:42 | PASS |

## Event và Milestone (Shipment)

| Mã | Từ | Hành động | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|---|
| ST-EVT-01 | NEW | Booking confirmed → COMPLETED | Event và milestone COMPLETED | Cả hai COMPLETED | PASS |
| ST-EVT-02 | NEW | Event chính → COMPLETED có ngày | Milestone COMPLETED, ghi ngày | Departure/Arrival/D/O/Delivered: COMPLETED, event_date 2026-12-04 | PASS |
| ST-EVT-03 | COMPLETED | Về NEW | Event, milestone về NEW | Về NEW | PASS |
| ST-EVT-04 | NEW | COMPLETED không nhập Event date | Bị chặn (mốc thực tế cần ngày) | Lưu được, event_date null | FAIL (BUG-STS-05, cần Trinh xác nhận quy tắc) |
| ST-EVT-05 | COMPLETED | Về NEW, gửi event_date null | Xóa ngày | Vẫn giữ 2026-12-04 | FAIL (BUG-STS-06) |
| ST-EVT-06 | Arrival NEW | Hoàn thành Cargo delivered trước Arrival | Chặn hoặc cảnh báo thứ tự | Lưu được, không cảnh báo | Ghi nhận (chưa có BR) |

## Job (Freight Job)

| Mã | Từ | Hành động | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|---|
| ST-SHP-01 | NEW | Hoàn thành Departure from POL (có ngày) | ATD của Job = ngày thực tế | ATD trống | FAIL (BUG-STS-03) |
| ST-SHP-02 | NEW | Hoàn thành cả 5 milestone | Job sang trạng thái giao hàng; Current milestone MS_DELIVERED | Job NEW, current_milestone kẹt MS_EXECUTING; ô Current Milestone trên màn View trống | FAIL (BUG-STS-02) |
| ST-JOB-01 | Open | Close (thủ công, có confirm) | Closed, read-only, phí tự Lock | Không có nút, không có API close | FAIL (BUG-STS-04) |
| ST-JOB-02 | Closed | Reopen | Về trạng thái trước | Không có | FAIL (BUG-STS-04) |
| ST-JOB-03 | Open | Cancel | Cancelled, giữ lịch sử | Không có | FAIL (BUG-STS-04) |

## Shipment

| Mã | Từ | Hành động | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|---|
| ST-SHP-03 | NEW / CREATED | Hoàn thành mọi milestone | Stage chuyển EXECUTING → DELIVERED | Vẫn NEW / CREATED (Kanban: EXECUTING, DELIVERED, BILLING đều 0 trên toàn TEST) | FAIL (BUG-STS-02) |
| ST-SHP-04 | NEW | Cancel không nhập lý do | Nút Confirm Cancel tắt | Tắt | PASS |
| ST-SHP-05 | NEW | Cancel có lý do (SHP_2612_0030) | CANCELLED, stage CLOSED, Job tự detach (theo thông báo trên hộp thoại) | CANCELLED / CLOSED, "Shipment cancelled successfully"; Job SEA-2612-0036 vẫn gắn Shipment (job/list và Shipment No. của Job) | FAIL (BUG-STS-08) |
| ST-SHP-06 | CANCELLED | Cancel lần hai | Bị chặn | `SHIPMENT-ALREADY-CANCELLED` | PASS |

## Consol

| Mã | Từ | Hành động | Mong đợi (BR-CSL-03 Draft → Lock → Close) | Thực tế | Kết quả |
|---|---|---|---|---|---|
| ST-CSL-01 | DRAFT | Lock (có confirm) | LOCKED | "Lock consol successful", LOCKED (CSL_2612_0006) | PASS |
| ST-CSL-02 | LOCKED | Unlock | DRAFT | DRAFT | PASS |
| ST-CSL-03 | LOCKED / DRAFT | Lock lần hai / Unlock khi DRAFT | Bị chặn | `INVALID_STATUS` | PASS |
| ST-CSL-04 | LOCKED | Nút trên lưới | Edit tắt, Unlock bật, Close bật | Edit tắt, Unlock bật, **Close tắt** | FAIL (BUG-STS-01) |
| ST-CSL-05 | LOCKED | Close (gọi API) | CLOSED | `INVALID_STATUS`, không Close được | FAIL (BUG-STS-01) |
| ST-CSL-06 | DRAFT | Close Consol | Bị chặn (phải Lock trước) | Nút bật, đóng được: CSL_2612_0005 DRAFT → CLOSED | FAIL (BUG-STS-01) |
| ST-CSL-07 | CLOSED | Lock / Unlock | Bị chặn | `INVALID_STATUS`; Lock, Unlock, Edit, Close tắt | PASS |
| ST-CSL-08 | LOCKED, CLOSED | Mở thẳng `/freight/consol/edit/<code>`, sửa, Update Consol | Không sửa được | Sửa và lưu được (Vessel/Voyage = AUTO_LOCKTEST trên CSL_2612_0006 LOCKED, AUTO_CLOSETEST trên CSL_2612_0005 CLOSED); API detail trả `can_edit = Y` | FAIL (BUG-STS-07) |
| ST-CSL-09 | CLOSED | Nút Generate SI | Tắt | Vẫn bật | Ghi nhận |

## Tổng hợp

28 chuyển trạng thái đã chạy: 13 PASS, 13 FAIL (8 lỗi BUG-STS-01..08), 2 ghi nhận chưa có quy tắc.
Chưa chạy: SI_SUBMITTED (Submit SI cần dữ liệu SI đầy đủ), tự Lock Consol khi phát hành Arrival notice (hàng nhập), Task/Event ở màn Freight Job (cùng API với Shipment, chưa kiểm riêng), quyền theo vai trò (phiên chạy là test1).

## Quyết định cho 4 câu hỏi (05/12, Claude chốt theo ủy quyền của Trinh)

| # | Câu hỏi | Quyết định | Căn cứ | Độ chắc |
|---|---|---|---|---|
| 1 | Hủy Shipment có hủy Job không? | Không hủy Job. Job được **tách khỏi Shipment** (Shipment No. để trống), giữ trạng thái và dữ liệu để gắn lại hoặc xử lý riêng. BUG-STS-08 giữ nguyên (app chưa tách) | Thông báo của chính app trên hộp thoại Cancel ("All attached Jobs will be automatically detached"); BR-ORD-04 chỉ hủy dây chuyền trước khi có Shipment | Giả định, cần BA xác nhận |
| 2 | Event COMPLETED có bắt buộc Event date? | Có. Đặt COMPLETED phải có ngày thực tế; về NEW thì xóa ngày. BUG-STS-05 nâng lên Trung bình | Bức tranh nghiệp vụ: milestone "xanh khi có actual", nghĩa là hoàn thành gắn với mốc thực tế | Giả định, cần BA xác nhận |
| 3 | Job Close/Reopen/Cancel có trong release 08/12? | Có, là yêu cầu của release: thiếu là lỗi (BUG-STS-04, Cao) | Bảng vòng đời Job trong Bức tranh nghiệp vụ (Close thủ công có confirm, Reopen, Cancel giữ lịch sử); chưa có quyết định nào loại khỏi phạm vi | Trung bình: cần BA/PO xác nhận còn trong 08/12 |
| 4 | Consol Close từ DRAFT hay LOCKED? | Chỉ từ **LOCKED** (Draft → Lock → Close). App đang ngược: BUG-STS-01 giữ mức Cao | BR-CSL-03 (demo 06/11), bảng vòng đời Consol | Chắc (có BR) |

## Lần chạy automation 05/12 (máy Trinh, operator01)

12 test: 2 PASS (Task, Event qua API), 8 FAIL đúng bug BUG-STS-01..07, 2 SKIP (Close Consol, Cancel Shipment cần mã dùng một lần). Hai test Task/Event qua giao diện treo khi Playwright bấm tab, Trinh mở tay không treo: không phải lỗi app, test đó để fixme.
