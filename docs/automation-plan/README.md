# Kế hoạch automation FMS (07/12/2026)

Bản Markdown của Claude Doc "Kế hoạch dựng Automation Test FMS": https://claude.ai/artifact/KvydfuUGRK6hbiuGU9rLXX
Doc là nguồn sự thật; sửa doc trước rồi cập nhật các file này.

| File | Nội dung |
| --- | --- |
| [01-ke-hoach-tong.md](01-ke-hoach-tong.md) | Phạm vi, kiến trúc dữ liệu điều khiển, 5 giai đoạn, effort, CI, dashboard, rủi ro, quyết định |
| [02-chi-tiet-giai-doan.md](02-chi-tiet-giai-doan.md) | Quy trình 9 bước lên testcase, 29 việc GĐ0–GĐ4 với file, cách kiểm, ngày công |
| [04-tc-da-pass-dua-vao-automation.xlsx](04-tc-da-pass-dua-vao-automation.xlsx) | 630 testcase đã Pass (A5, A7, A8, A9, A10, Receipt, VAT, Payment Request, Quotation 2) phân loại để đưa vào automation theo đợt A/B/C; Trinh duyệt ở cột "Trinh duyệt" |
| [05-qa-workbench.md](05-qa-workbench.md) | QA Workbench: Test suite, Test plan (W.1), Test case (W.2), Chạy và kết quả (W.3) |
| [06-de-xuat-cap-nhat-0812.md](06-de-xuat-cap-nhat-0812.md) | Đề xuất cập nhật 08/12: hiện trạng, phụ thuộc, 12 điểm lệch nhất quán, thứ tự 10 việc, tiêu chí nghiệm thu và testcase Workbench/Đợt A, rủi ro, 6 quyết định chờ Trinh |
| [07-dieu-chinh-workbench-nguoi-dung-nghiep-vu.md](07-dieu-chinh-workbench-nguoi-dung-nghiep-vu.md) | Điều chỉnh Workbench cho người dùng nghiệp vụ không có kiến thức IT: mô hình Module › Submodule, 16 cột chuẩn, bước bằng câu tiếng Việt, suite/plan theo module, việc U.1–U.14, lịch 6 đợt, quyết định Q1–Q9 |
| [08-huong-dan-nhap-mon.md](08-huong-dan-nhap-mon.md) | Hướng dẫn nhập môn QA Workbench cho người mới: 4 bước, thuật ngữ, bài tập 3 testcase và đáp án |
| [09-tach-loi-dung-chung.md](09-tach-loi-dung-chung.md) | Tách lõi dùng chung (core/, @qa/core) khỏi phần riêng FMS (projects/fms/): cách tổ chức, project.json, S.0–S.7, kết quả từng bước |
| [10-giao-dien-u15.md](10-giao-dien-u15.md) | Giao diện U.15: trang Tổng quan, trang Màn & nhãn, tiến độ thu nhãn |
| [11-chuyen-may-tach-loi.md](11-chuyen-may-tach-loi.md) | Chuyển máy sang bản tách lõi, lấy bản mới về máy bằng GitHub Desktop, quay lại bản cũ, bộ cài dùng chung, bằng chứng kiểm |
| [13-cong-chat-luong.md](13-cong-chat-luong.md) | Cổng chất lượng Q-GATE: test hành trình người dùng (Workbench thật, git thật), job Windows, cài/mở .bat /ci, Definition of Done cho mọi PR |
| [03-dau-vao-automation.md](03-dau-vao-automation.md) | Đầu vào: sample FCL/LCL/Air, luồng LCL, Cargo Acceptance, quy tắc tỷ giá và màn Billing, bảng trạng thái, câu còn chờ |

Quyết định đã chốt (Trinh, 07/12/2026): duyệt plan; chưa có tài khoản automation riêng thì GĐ1 dùng tạm `sale01`, `test1`, `operator01`. Ngày 07/12 Trinh chốt thêm: Cancel Shipment detach Job (add được vào Shipment khác), Event COMPLETED không bắt buộc Event date, Job Close/Reopen/Cancel có trong release.
Plan này kế tiếp `docs/project/04-implementation-plan.md` (21/11), không thay nó.
