# Phân công test 05–08/12: mỗi member một agent

Bản Markdown của tab "Phân công team 05–08/12" trong tài liệu [FMS – Quy trình QA/QC và kế hoạch test release 08/12](https://claude.ai/artifact/A6vqAbgQB49e16zacLCNGe) (nguồn chính). Cập nhật 05/12/2026.

Đến 17:00 thứ Hai 07/12, 5 vai test (A1–A5) phải có đủ kết quả để Trinh quyết Go/No-Go lúc 14:00 thứ Ba 08/12. Với kết quả 04/12, release đang nghiêng No-Go. Claude điều phối: giao việc, nhận báo cáo ngay khi mỗi việc xong và chuyển cho Trinh, giữ bảng theo dõi và nhật ký quyết định.

## Tình hình đầu vào (kết quả 04/12)

| Mảng | Kết quả 04/12 | Nguồn |
| --- | --- | --- |
| Smoke FCL | Chạy hết chuỗi, đạt | repo `tests/smoke` |
| Smoke LCL | Đỏ: BUG-11 W/M nhân 1.000, BUG-15 phân bổ By CBM thực ra theo KG | `docs/bugs/2026-12-04-smoke-e2e.md` |
| Chuyển trạng thái | 13/28 lỗi, BUG-STS-01..09 | PR 2 |
| Chi phí | 7 lỗi cũ còn nguyên, 9 lỗi mới NEW-COST-01..09; Air export C00001266 chưa kiểm được | PR 3 |
| Jira retest | 12 đạt; đề xuất reopen COR-245, 185, 261, 260; 9 bug chưa test được khi chỉ có quyền đọc | PR 1 |
| Air, Split/Merge | Chưa phủ | – |
| API | Tạm gác theo quyết định 04/12 | – |

## Cách vận hành

1. **Nhận việc**: member và agent Claude của vai nhận việc từ bảng theo dõi. Đổi hạn hay phạm vi thì Claude ghi vào nhật ký quyết định.
2. **Chạy**: agent chạy trên máy Trinh qua Remote Control (cloud không vào được TEST), dữ liệu tiền tố `AUTO_`. Member chạy tay phần agent không làm được và xác nhận kết quả agent báo.
3. **Ghi kết quả**: Pass, Fail, Blocked, Not run. Fail và Blocked phải có mã bug và ảnh hoặc video.
4. **Báo cáo ngay khi xong**: xong việc nào, vai đó báo ngay theo mẫu cuối file, không đợi mốc giờ. Claude cập nhật bảng theo dõi và báo Trinh liền (Trinh đổi 05/12).
5. **Lỗi mới**: ghi vào `docs/bugs`, báo Lead. Trinh và team cập nhật Jira; Claude không cập nhật Jira.
6. **Bị chặn quá 2 giờ**: báo ngay; Claude đưa vào mục Blocker.

## Phân công

| Vai | Member | Phạm vi | Đầu vào | Tiêu chí xong |
| --- | --- | --- | --- | --- |
| A0 Lead | Trinh | Trả lời blocker, triage, cập nhật Jira, quyết Go/No-Go | Báo cáo khi mỗi việc xong | Go/No-Go 14:00 08/12 |
| A1 Smoke và Automation | Agent Claude (thread Chạy smoke và automation) | Chạy lại smoke FCL, LCL mỗi build; sửa kỳ vọng phân bổ sau khi duyệt PR 3; giữ CI typecheck xanh | `tests/smoke`, `docs/bugs/2026-12-04-smoke-e2e.md` | Hai smoke chạy hết chuỗi trên build cuối; mỗi bước đỏ có mã bug |
| A2 Jira retest | Agent Claude (thread Kiểm tra lỗi đã raise và fix trên Jira) | Retest bug Ready for Testing; chốt 4 bug đề xuất reopen; test 9 bug cần quyền ghi | Rà soát bug Jira, board COR | Mỗi bug P1 có kết quả retest; danh sách reopen gửi Lead |
| A3 Chuyển trạng thái | Agent Claude (thread Kiểm tra chuyển trạng thái) | Task/Event, Job, Shipment, Consol; retest BUG-STS-01..09 | `ma-tran-chuyen-trang-thai.md`, `tests/status` (PR 2) | 28/28 có kết quả; 13 case lỗi đã retest |
| A4 Chi phí và AR/AP | Agent Claude (thread Kiểm tra lại tính đúng của chi phí) | 4 sample C00001193, C00001224, C00001240, C00001266; retest 16 lỗi; W/M, By CBM, Mark Billable; Invoicing và Receipt từ AR đã chốt (Trinh thêm 05/12) | `chi-phi-ky-vong.md` (PR 3), sample trên máy Trinh | Số Job/AR/AP khớp DN hoặc có mã bug |
| A5 Air và Split/Merge | Agent Claude (thread Test luồng Air và Split/Merge) | E2E Air import/export không cần dev (Cargo Acceptance trước khi Accept Inquiry; sân bay đích USIND thay USCMH vì TEST không có USCMH, số kỳ vọng không đổi); Split/Merge BC và Consol Batch theo BR-BKG-06, BR-BKG-07, BR-CSL-07 | Bức tranh nghiệp vụ, nhật ký quyết định, sample Air | Testcase duyệt 17:00 05/12; chạy xong 17:00 07/12 |
| A6 Plan toàn diện các module khác | Agent Claude (thread Viết plan test toàn diện FMS) | Danh sách toàn bộ module, chức năng trên TEST ngoài hai luồng ưu tiên; xếp ưu tiên, đề xuất cách phủ; module chưa có vai chia thành A7 trở đi | Menu trên TEST, bộ testcase cũ 27 file | Mọi module có ưu tiên, testcase nguồn và vai phụ trách |
| A7 Module Booking | Agent Claude (thread mới) | Order, Booking confirm, Carrier Booking ở mức module | TC_ORD 16, TC_BKG 14, TC_CBK 6 (plan A6) | 36 case có kết quả; Fail có mã bug |
| A8 Module Freight và Shipment | Agent Claude (thread mới) | Shipment, Freight Job, Service Job, Consol Schedule/Batch/Consol | TC_SHP 5, TC_JOB 15, TC_SVC 2, TC_CSL 23; TC cũ Service Jobs | 45 case có kết quả; Fail có mã bug |
| A9 Sales, Partner, Approval | Agent Claude (thread mới) | Inquiry, Quotation mức module; Partner (tạo khách, kiểm trùng); Approval Mgmt | TC_INQ 1, TC_QUO 14, TC_PAR 3; TC cũ Inquiry v2, Quotation 2, Partner; Approval viết mới | Case P1 có kết quả; Approval có bộ case được Lead duyệt |
| A10 Document | Agent Claude (thread mới) | Document Workspace (upload tối đa 10 file, mặc định Unspecified, xem, tải, tab Documents trên Shipment/Job); Pending Document Approval; Unlock Request Approval; Transfer Ownership; Document Config làm điều kiện | TC cũ Document (202, mới chạy 7), Document-Config; inventory A6 mục 10, 11 | ~40 case P1 có kết quả, đủ 4 màn; Fail có mã bug |
| Điều phối | Claude | Giao việc, nhận báo cáo khi mỗi việc xong, bảng theo dõi, nhật ký quyết định, đề xuất Go/No-Go | Báo cáo A1–A5 | Báo Trinh ngay khi mỗi việc xong; đề xuất 12:00 08/12 |

Mỗi vai do một agent Claude phụ trách (Trinh giao 05/12, không có member riêng); Trinh là Lead. Chủ nhật 06/12 là ngày dự phòng.

## Bảng theo dõi tiến độ

| # | Việc | Vai | Hạn | Trạng thái 05/12 | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| 1 | Giao người cho A1–A5: mỗi vai một agent Claude | A0 | 10:00 T7 05/12 | Xong | Trinh giao 05/12: không có member riêng |
| 2 | Trả lời 4 câu về chuyển trạng thái | A0 | 12:00 T7 05/12 | Xong | Claude chốt theo ủy quyền của Trinh 05/12, đã ghi nhật ký |
| 3 | Đồng ý ghi đè 2 file `tests/status` trên máy Trinh | A0 | 12:00 T7 05/12 | Xong | Đã đồng ý 05/12; chờ máy Trinh chạy lại |
| 4 | Duyệt kỳ vọng phân bổ 1.198,30 / 2.056,70 USD (PR 3) | A0 | 12:00 T7 05/12 | Xong | Đã chốt 05/12; PR 3 chờ merge |
| 5 | Mở đường Air không cần dev: Cargo Acceptance cho Inquiry Air rồi mới Accept (hết INQUIRY_NOT_READY); sân bay đích USIND thay USCMH | A5 | 12:00 T7 05/12 | Chưa bắt đầu | Thay cho nhờ dev (Trinh, 05/12). Tài khoản test thiếu quyền Cargo Acceptance thì báo Lead |
| 6 | Sửa kỳ vọng phân bổ, chạy lại smoke LCL | A1 | 17:00 T7 05/12 | Chưa bắt đầu | |
| 7 | Viết testcase Air và Split/Merge | A5 | 17:00 T7 05/12 | Chưa bắt đầu | |
| 7a | Danh sách toàn bộ module, chức năng trên TEST và plan phủ | A6 | 15:00 T7 05/12 | Xong | Trinh yêu cầu test thêm module khác, 05/12 |
| 7b | Chia module chưa có vai thành vai mới A7 trở đi | Claude | 16:00 T7 05/12 | Xong | Xong 13:47: chia A7, A8, A9 theo đề xuất A6 |
| 7c | Chạy module P1: A7 Booking, A8 Freight/Shipment, A9 Sales/Partner/Approval | A7, A8, A9 | 17:00 T2 07/12 | Chưa bắt đầu | TEST chập chờn 13:38–13:50 05/12 (503, 500) |
| 7d | Smoke module P2 (Rate & Cost, System Admin, Dashboard) và ma trận phủ | A6 | 17:00 T2 07/12 | Chưa bắt đầu | P3 không chạy đợt này |
| 7e | Chọn ~40 case P1 Document và chạy 4 màn Document | A10 | 17:00 T2 07/12 | Chưa bắt đầu | Trinh xác nhận Document thuộc release 05/12 |
| 8 | Retest bug đã fix, gửi danh sách reopen | A2 | 12:00 T2 07/12 | Chưa bắt đầu | |
| 9 | Retest BUG-STS-01..09, chạy đủ 28 chuyển trạng thái | A3 | 17:00 T2 07/12 | Chưa bắt đầu | Đã gỡ chặn 05/12 |
| 10 | Test 9 bug Jira cần quyền ghi | A2 | 17:00 T2 07/12 | Bị chặn | Cần tài khoản có quyền ghi |
| 11 | Retest 16 lỗi chi phí trên 4 sample; test Invoicing và Receipt | A4 | 17:00 T2 07/12 | Chưa bắt đầu | |
| 12 | Smoke FCL và LCL trên build mới | A1 | 17:00 T2 07/12 | Chưa bắt đầu | |
| 13 | Chạy E2E Air và Split/Merge | A5 | 17:00 T2 07/12 | Chưa bắt đầu | Air làm sau việc 5 |
| 14 | Code freeze, build release lên TEST | Dev | 18:00 T2 07/12 | Bị chặn | Chưa có dev xác nhận |
| 15 | Báo Trinh ngay khi mỗi việc xong | Claude | Liên tục | Đang làm | |
| 16 | Smoke, retest P1 trên build cuối; đề xuất Go/No-Go | A1–A5, Claude | 12:00 T3 08/12 | Chưa bắt đầu | |
| 17 | Quyết Go/No-Go | A0 | 14:00 T3 08/12 | Chưa bắt đầu | |

## Mẫu báo cáo

```
[A3] 05/12 17:00
Xong: 15/28 chuyển trạng thái (Pass 9, Fail 5, Blocked 1)
Lỗi mới: BUG-STS-10 (Major) Consol LOCKED vẫn xóa được Job
Bị chặn: chờ trả lời câu 3 về Job Close
```

Chỉ Trinh và team cập nhật Jira. Agent không chuyển trạng thái, comment hay tạo issue.

## Trạng thái cuối ngày 05/12 và việc 06/12

Cả 10 vai dừng lúc 17:25 05/12 theo yêu cầu của Trinh, đã commit và push hết. TEST sập hai lần (13:38–13:50 và 13:52–15:20); lỗi trong lúc sập không ghi bug. Ghi chú chi tiết từng việc nằm ở cột Ghi chú của bảng theo dõi trong tab (nguồn chính).

| Vai | Đã xong 05/12 | Còn lại 06/12 | PR |
| --- | --- | --- | --- |
| A1 Smoke | FCL đạt; LCL chạy hết chuỗi, chỉ đỏ BUG-SMOKE-15 (phân bổ By CBM); BUG-SMOKE-11 W/M đã sửa | Chạy lại FCL, LCL tuần tự trên build mới; retest BUG-SMOKE-15 | main |
| A2 Jira retest | COR-282 đạt với dữ liệu mới; COR-285 đạt một phần | COR-256, 262, 263, 264; phần còn thiếu của 282, 285; 9 bug cần quyền ghi vẫn bị chặn | 1 |
| A3 Chuyển trạng thái | 4 câu đã chốt; automation 12 test: 8 đỏ đúng BUG-STS-01..07, 2 pass, 2 skip; rút BUG-STS-09 | Close Consol, Cancel Shipment trên AUTO_; SI_SUBMITTED; tự Lock khi có Arrival notice; Task/Event ở Job; quyền theo vai | 2 |
| A4 Chi phí, AR/AP, Invoice | Invoice đạt; phiếu thu đúng ở invoice; lỗi AR/AP LCL BUG-FIN-01, 02; SOA không trừ tiền đã thu BUG-FIN-10 | Invoice cho 3 sample còn lại; AP invoice từ Shipment; phía Payment/AP; dọn invoice nháp AUTO_FIN | 3 |
| A5 Air, Split/Merge | 23/23 case: 17 Pass, 6 Fail; BUG-SPL-01, 02, BUG-AIR-01, 02, BUG-CSL-01 | Retest trên build mới; tắt rule Cargo Acceptance #5 sau khi retest BUG-AIR-02 | 5 |
| A6 Plan toàn diện | Inventory 117 mục menu, ma trận phủ; smoke 11 màn P2, 4 lỗi nhỏ | Đối chiếu thẻ Dashboard; phân quyền theo vai (thiếu mật khẩu operator02); cập nhật ma trận phủ | 6 |
| A7 Booking | 36 case: 18 Pass, 5 Fail, 5 Blocked, 8 dẫn A5; câu hỏi BA Q-A7-01..03 | TC_ORD_002/004/005 (cần user Operator thứ 2), 015/016 (cần tài khoản Customer portal); retest BUG-A7-04..06 | 8 |
| A8 Freight, Shipment | 39/45 case có kết quả; 12 lỗi (6 High) | TC_SHP_004/005, TC_CSL_007, 019, 020, 021; TC_CSL_001–003 chờ BA | 9 |
| A9 Sales, Partner, Approval | 18/18 case P1: 14 Pass, 1 Fail, 2 cần BA; 13 lỗi (4 High) | TC_APR_023, 024, 025 (sale01) | 7 |
| A10 Document | Chọn 43 case P1, chạy 8 đạt, 4 lỗi nhẹ | Case không cần file; gom file thật cần Trinh gắn; case cần operator01 | nhánh vnedt9 |

**Cần Trinh cho 06/12:** mật khẩu operator02 và một user Operator thứ 2 (A6, A7, A10), tài khoản Customer portal (A7), tài khoản Jira có quyền ghi (A2), file thật để gắn (A10), BA trả lời Q-A7-01..03 và TC_CSL_001–003, build mới để retest.
