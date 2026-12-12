# Danh sách gửi tester – TC Partner Search & View Detail

> Nguồn: `TestCase Partner.xlsx` › sheet `TC-Search`. Đối chiếu với UI TEST ngày **2026-11-16** (tài khoản Operation, ngôn ngữ English). Mã TC rút gọn bỏ tiền tố `TC-PRS-`.
> Tôi **không sửa file Excel gốc**; mọi thay đổi do tester thực hiện. Chi tiết quan sát: `spec.md` mục 2.2.
> Trạng thái: **tester đã trả lời Q1–Q10 ngày 2026-11-18** (trong sheet Questions của file Excel). Kết quả xử lý ở `spec.md` mục 6 và sheet Questions cột "Xử lý" của `TC-Partner-Search-updated-v2.xlsx`. Các mục A–E bên dưới là bản gửi ban đầu, giữ để đối chiếu.

## A. TC cần sửa nội dung

| # | TC | Vấn đề | Quan sát trên UI | Đề xuất |
|---|---|---|---|---|
| 1 | FV-001 | Ghi Partner Code **khớp chính xác**, nhập phần mã không ra kết quả | Tìm theo **chứa, không phân biệt hoa thường**: `VIEAIR` ra 3 dòng, `airvn` ra 1 dòng. Chủ dự án xác nhận là yêu cầu mới | Sửa Expected: mã đầy đủ → 1 Partner; một phần mã → mọi Partner có mã chứa chuỗi đó |
| 2 | BV-003, BV-004, BV-005 | Ghi "No records found"; ba TC cùng một tiêu đề | UI hiện **"No results found"** và "Showing 0 to 0 of 0 results" | Sửa chuỗi; đặt tiêu đề phân biệt theo trường (Code / Name / Tax Code) |
| 3 | BV-004 | Input ghi `NONEXISTENT1000`, bước dùng `NONEXISTENT999` | | Thống nhất một giá trị |
| 4 | UI-001 | Liệt kê 4 bộ lọc (Mã, Tên, Status, Loại công ty) | UI có **5** bộ lọc: Partner Code, Partner Name, Status, Tax Code, Company Type | Thêm Tax Code |
| 5 | UI-002 | Bảng có 4 cột | Bảng có **10** cột: #, Partner Code, Partner Name, Tax Code, Business Reg. Number, Company Type, Status, Partner Address, Create on, Create by | Cập nhật danh sách cột |
| 6 | UI-003, BV-012, BV-013, BV-014 | Số dòng mỗi trang 5/10/20/50/100 | Cả màn Search và màn chi tiết có **10/20/30/40/50** | Sửa theo UI |
| 7 | BV-006 | Lọc theo **Partner Role** = Customer | UI **không có** bộ lọc Partner Role | Bỏ TC, hoặc đổi thành kiểm cột Partner Role ở bảng Partner Roles trong chi tiết |
| 8 | UI-006, PV-009 | Liệt kê 12 màn hình con phẳng; UI-006 còn ghi chú cũ "test lại 26/06/2026" | UI gom thành **5 tab**: General Info (chứa mục Partner Roles), Address, Contact, Financial Profile (4 tab con), Operation Config (4 tab con). Đủ 12 mục, chỉ khác cách gom | Viết lại danh sách theo cách gom của UI; cập nhật kết quả test lại |
| 9 | BV-015, BV-016 | Tiêu đề sao chép từ TC khác; BV-016 sai chính tả "Opertaion Config" | Financial Profile có tab con: Tax profile, AR configuration, AP configuration, Credit control. Operation Config có: Contract Information, Compliance Information, Relationship, Network Membership. Với Partner mẫu đều trống | Sửa tiêu đề, sửa chính tả, liệt kê tab con đúng; cho Partner có dữ liệu các tab con nếu muốn kiểm nội dung |
| 10 | BV-010 | Mở chi tiết bằng "View Partner"; liệt kê trường bằng tiếng Việt | Chọn dòng → bấm nút **View Detail**. Tab General Info có các nhãn: Partner Code, Partner Name, Partner Address (Address, Address Name, Country, City, State, Zip Code), Company Type, Tax Code, Business Registration Number, Website, Authority, Person in charge, Partner System Role, Status, Reference | Viết lại theo nhãn English trên |
| 11 | BV-012 | Tab "Vai trò" với các cột tiếng Việt | Là mục **Partner Roles** nằm trong tab General Info, cột: Partner Role, Saleman/CS, Status, Carrier Name, Remark, Updated On, Updated By; kèm mục **Role Detail** (Field, Value) | Viết lại vị trí và tên cột |
| 11a | BV-013 | Cột Địa chỉ: Mã, Tên, Loại, Địa chỉ đầy đủ, Quốc gia, Thành phố, Quận/Huyện, Phường/Xã, Người liên hệ, Điện thoại, Email, Ghi chú, Status | Tab Address có: Address Type, Address Name, Country, City, Zip Code, State, Contact Person, Phone Number, Email, Status, Remark, Updated On, Updated By (không có Mã, Địa chỉ đầy đủ riêng, Quận/Huyện, Phường/Xã) | Viết lại theo cột thật |
| 11b | BV-014 | Cột Liên hệ: Mã, Tên, Loại, Phòng ban, Chức vụ, Email, Điện thoại, Di động, Ngôn ngữ, Status, Ghi chú, Ngày/Người cập nhật | Tab Contact có: Contact ID, Contact Name, Contact Type, Department, Position, Email, Phone Number, Mobile Number, Language, Status, Remark, Updated On, Updated By | Viết lại bằng nhãn English |
| 12 | WV-001, WV-002, WV-003 | Nút "Vô hiệu hóa / Danh sách đen / Kích hoạt" | Nút trên bảng: View Detail, View Activity, Edit Partner, **Change Status** (mở popover). Các lựa chọn trong popover chưa kiểm tra | Viết lại theo tên nút thật; xác nhận lựa chọn trong Change Status |
| 13 | BV-011 | Bước dạng API nằm ở sheet UI ("Gọi PRS-VIEW-PARTNER-DETAIL"); Then "No result found" | | Chuyển sang nhóm API hoặc viết lại bước UI |
| 14 | BV-008 | Diễn đạt "1 dòng" lặp; phụ thuộc `record_stat='O'` trong DB; Note: chưa có chức năng Xóa | UI không hiện `record_stat` | Viết lại hoặc chuyển Manual-only |
| 15 | Mọi TC | Dùng nhãn tiếng Việt (tên tab, cột, nút) | UI chạy English | Dùng nhãn English đúng như UI |

## B. Dữ liệu trong TC không tồn tại trên TEST

| TC | Dữ liệu trong TC | Trên TEST | Đề xuất thay bằng |
|---|---|---|---|
| FV-001, BV-010, DI-002 | Partner `P_2606_0001` | Không thấy | `VIEAIRVNHAN` (Vietnam Airlines JSC, Tax Code `0100107518`) |
| FV-004 | Tax Code `Tax-0909123` | Không thấy | `0100107518` |
| BV-002 | Partner `P_2606_0042`, tên 'Toan Pro', Active | Chưa tìm | Tester cung cấp Partner thật |
| UI-006 | Partner `P_2606_0004` | Chưa tìm | Như trên |
| WV-002, WV-003 | Partner Inactive, Blacklisted | Chưa biết có không | Tester cho mã cụ thể |
| BV-012..014 | Partner nhiều role / nhiều địa chỉ / nhiều liên hệ | Chưa xác định | Tester cho mã cụ thể |

Lưu ý: dữ liệu mẫu có thể bị người khác sửa. Nếu được, nhờ tạo vài Partner riêng cho automation, tiền tố `AUTO_`.

## C. Câu hỏi cần tester / BA trả lời

| # | Câu hỏi | TC liên quan | Tester trả lời |
|---|---|---|---|
| Q1 | Bấm Search khi bộ lọc trống trả **51** Partner. Có gồm Inactive và Blacklisted không, hay chỉ Active? (BV-001 nói "tất cả trong phạm vi", BV-009 nói "mặc định Active") | BV-001, BV-009 | |
| Q2 | Cột Status trong bảng hiện mã `A`, còn dropdown hiện "Active". Có đúng thiết kế không? Cần kiểm tra bằng giá trị nào? | FV-003, BV-002 | |
| Q3 | Cột Company Type hiện mã viết hoa (`CORPORATION`, `OFFICE_ADDRESS`), dropdown chỉ có Corporation và LLC. `OFFICE_ADDRESS` có phải giá trị hợp lệ không? | FV-005 | |
| Q4 | Thứ tự mặc định: UI không hiện `partner_id` và 10 dòng đầu không sắp theo Create on mới nhất. Kiểm "sắp xếp giảm dần theo partner_id" bằng cách nào? | BV-001, BV-007 | |
| Q5 | DI-003 yêu cầu thấy created_by, created_at, updated_by, updated_at ở tab General Info. Tab này không có các trường đó (chỉ bảng Partner Roles có Updated On/By). Hiển thị ở đâu? | DI-003 | |
| Q6 | Với Partner không tồn tại (BV-011), UI hiện gì và vào bằng cách nào (URL trực tiếp?) | BV-011 | |
| Q7 | Kiểm "không dùng được cho giao dịch mới / hạn chế giao dịch" của Inactive, Blacklisted bằng cách nào trên UI? | WV-002, WV-003 | |
| Q8 | Cột Role "Operation, Manager, Sales, Finance": tài khoản Operation chạy các TC này hợp lệ chứ? | nhiều TC | |
| Q9 | Tab con đã quan sát (xem mục A.9), kể cả Credit control. Với Partner mẫu các tab con đều trống: có Partner nào có dữ liệu ở Tax profile, AR/AP configuration, Contract Information… để kiểm nội dung không? | UI-006, BV-015, BV-016 | |
| Q10 | Có thể cấp thêm tài khoản Manager, Sales, Finance/Billing và user không có quyền Partner để chạy PV-002..008 không? | PV-002..008 | |

## D. Đã khớp, không cần sửa (đã quan sát)
- FV-002: Partner Name tìm theo chứa, không phân biệt hoa thường.
- FV-004: Tax Code tìm khớp chính xác (phần mã không ra kết quả). Chỉ đổi dữ liệu theo mục B.
- Bộ lọc Status có Active, Blacklisted, Inactive (FV-003).
- Mở chi tiết, các tab Address, Contact, Financial Profile, Operation Config và bảng Partner Roles hiển thị được (đã đọc tiêu đề cột và tab con, xem mục A).

## E. Chưa kiểm tra trên UI
Hành vi của Show/Hide column và lọc nhanh từng cột; các nút View Activity, Edit Partner, Change Status và các lựa chọn bên trong; Partner Inactive/Blacklisted; nội dung các tab con khi có dữ liệu; kiểm tra sắp xếp mặc định. Tôi sẽ đối chiếu tiếp khi cần.
