# Spec – Partner Change Status

| Mục | Nội dung |
|---|---|
| Mã tính năng | `partner-change-status` |
| Trạng thái spec | **0.3 – 6 TC Ready và xanh trên `oxenone-admin` (2026-11-21)**; CS-004/005 còn chờ quan sát màn tạo Quotation |
| Nguồn TC | Yêu cầu chủ dự án 2026-11-18 và câu trả lời Q7 của tester; thay cho WV-002, WV-003 của `partner-search` |
| Phạm vi đợt này | 8 TC: 3 TC đổi trạng thái, 2 TC ảnh hưởng giao dịch, 3 TC khôi phục |
| Role chạy | Operation (`operator01`) |
| Ngôn ngữ UI | English (Constitution #13) |
| Tag | `@partner` `@regression` `@state-change` |
| Định dạng TC | Một sheet `TC`, mỗi TC một dòng, Template + tham số (xem mục 4.1) |
| Ngày soạn | 2026-11-18 (0.2); 0.3 ngày 2026-11-21: đổi sang Partner có sẵn, môi trường `https://oxenone-admin.alfinac.com/` |

> Phần quan sát được (2026-11-18, chỉ xem): nút **Change Status** mở danh sách Active, Inactive, Blacklisted; form Create Partner có các trường bắt buộc Partner Name, Address Name, Country, City, Company Type, Status (mặc định Active). Phần xảy ra **sau khi chọn** một trạng thái (hộp thoại xác nhận, thông báo, audit log) **chưa quan sát**, nên đánh dấu `[CL-xx]` và chưa là kết quả mong đợi chắc chắn (Constitution #3).

## 0. Cập nhật 0.3 (2026-11-21)

- **Môi trường:** chủ dự án chuyển link test sang `https://oxenone-admin.alfinac.com/` (cùng tài khoản Operation). `BASE_URL` trong `config/.env.test` và `.env.example` đã đổi.
- **Partner:** không tạo `AUTO_CS_01..03`; dùng Partner có sẵn (chủ dự án chọn): `VIEAIRHAN002` (CS-001/006), `VIEAIRVNHAN` (CS-002/007), `P_2610_0013` (CS-003/008). Tìm theo **Partner Code** (không theo Name, vì ba mã Vietnam Airlines trùng tên).
- **Đã quan sát khi chạy thật:** chọn trạng thái trong Change Status là đổi ngay, **không có hộp thoại xác nhận** (CL-01); thông báo thành công `Update partner status success` (CL-02); danh sách vẫn có cả trạng thái hiện tại (CL-05); Operation đổi được (CL-10); gọi `POST …/partner/update-status`.
- **Phát hiện lỗi hiển thị (CL-03):** bảng Search hiển thị nhãn `Active`/`Inactive` nhưng **Blacklisted hiển thị mã `B`**; trang View Detail > General Info hiển thị **mã** (`I`, `B`, `A`) thay vì nhãn. TC-PRS-CS-009 (Bug-known) kiểm nhãn trên View Detail. Luồng đổi trạng thái vì vậy kiểm bằng bộ lọc Status chứ không đọc nhãn trong ô.
- **Chạy:** project Playwright `state-change` (tag `@state-change`, các TC `-CS-`), chạy sau project `chromium`, tuần tự theo thứ tự Excel: `npx playwright test --project=state-change --no-deps`. Không dùng `--repeat-each` (thứ tự lặp làm CS-001 chạy hai lần liên tiếp nên lần hai sai tiền điều kiện). Nếu TC dừng giữa chừng sau khi đã đổi, đưa Partner về Active bằng tay.
- Kết quả: 3 lần chạy liên tiếp 7/7 (CS-009 xanh dưới dạng expected-fail); cả 3 Partner kết thúc ở Active.
- Bảng "Dữ liệu" và các TC trong mục 4 bên dưới còn ghi `AUTO_CS_0x` là bản 0.2, đọc theo mục này.

## 1. Mục tiêu kiểm thử

Bảo vệ luồng đổi trạng thái Partner của Operation: Active → Inactive, Active → Blacklisted, đưa về Active, kết quả hiển thị ở bảng Search và màn chi tiết, và Partner không còn dùng được cho giao dịch mới.

## 2. Phạm vi

**Trong phạm vi:** nút Change Status ở màn Partner Search; ba Partner riêng `AUTO_CS_01..03`; kiểm tra kết quả ở Search, View Detail; tác động lên Create Quotation (TC nháp).

**Ngoài phạm vi (đợt này):**
- Tạo Partner riêng (tester tạo tay một lần, hoặc spec `partner-create-update` sau này).
- Chuyển Inactive → Blacklisted và Blacklisted → Inactive (tester đã liệt kê hợp lệ ở Q7, chưa có yêu cầu viết TC).
- Kiểm tra Inquiry và Order (chỉ nêu trong ghi chú TC nháp).
- Chuyển trạng thái bằng API; phân quyền role khác Operation.

## 3. Yêu cầu kiểm thử (FR)

| Mã | Yêu cầu | TC | Ưu tiên |
|---|---|---|---|
| FR-CS-01 | Operation đổi được Partner Active sang Inactive | CS-001, CS-002 | P1 |
| FR-CS-02 | Operation đổi được Partner Active sang Blacklisted | CS-003 | P1 |
| FR-CS-03 | Sau khi đổi, bảng Search, bộ lọc Status và màn View Detail phản ánh trạng thái mới | CS-001..003 | P1 |
| FR-CS-04 | Partner Inactive/Blacklisted không dùng được cho giao dịch mới (Quotation, Inquiry, Order) | CS-004, CS-005 | P1 |
| FR-CS-05 | Đưa được về Active từ Inactive và từ Blacklisted | CS-006..008 | P2 |

## 4. Kịch bản

### 4.1 Định dạng TC: một sheet, một dòng, Template + tham số

QA chỉ điền sheet `TC` trong `TC-Partner-Change-Status.xlsx` (9 cột, chọn giá trị từ danh sách thả xuống). Các bước chạy nằm ở sheet `Templates` do người làm automation duy trì; QA không gõ bước cho TC dùng Template. TC riêng lẻ dùng `Template = Custom` và gõ các bước vào một ô.

| Mã TC | FR | Template | Partner | Từ | Sang | Ưu tiên | Auto | Trạng thái |
|---|---|---|---|---|---|---|---|---|
| CS-001 | 01, 03 | Đổi trạng thái Partner | `AUTO_CS_01` | Active | Inactive | P1 | Yes | Clarify (CL-01, 02, 03, 05, 10, 11) |
| CS-002 | 01, 03 | Đổi trạng thái Partner | `AUTO_CS_02` | Active | Inactive | P1 | Yes | Clarify (như CS-001) |
| CS-003 | 02, 03 | Đổi trạng thái Partner | `AUTO_CS_03` | Active | Blacklisted | P1 | Yes | Clarify (như CS-001) |
| CS-004 | 04 | Custom | `AUTO_CS_01` (đang Inactive) | Inactive | — | P1 | No | Clarify (CL-07, 08), nháp |
| CS-005 | 04 | Custom | `AUTO_CS_03` (đang Blacklisted) | Blacklisted | — | P1 | No | Clarify (CL-07, 08), nháp |
| CS-006 | 05 | Đổi trạng thái Partner | `AUTO_CS_01` | Inactive | Active | P2 | Yes | Clarify (khôi phục) |
| CS-007 | 05 | Đổi trạng thái Partner | `AUTO_CS_02` | Inactive | Active | P2 | Yes | Clarify (khôi phục) |
| CS-008 | 05 | Đổi trạng thái Partner | `AUTO_CS_03` | Blacklisted | Active | P2 | Yes | Clarify (khôi phục) |

**Thứ tự chạy theo số TC** (CS-001 → CS-008): CS-004..008 phụ thuộc trạng thái do CS-001..003 tạo ra.

### 4.2 Template "Đổi trạng thái Partner"

Tham số: `{Partner Name}`, `{Từ}`, `{Sang}`.

| # | Keyword | Target | Vùng | Value |
|---|---|---|---|---|
| 1 | Mở màn hình | Partner Search | | |
| 2 | Nhập | Partner Name | | `{Partner Name}` |
| 3 | Chọn | Status | | `{Từ}` |
| 4 | Bấm | Search | | |
| 5 | Kiểm tra bảng chỉ có dòng | Partner Name | Result | `{Partner Name}` |
| 6 | Chọn dòng | Partner Name | Result | `{Partner Name}` |
| 7 | Bấm | Change Status | | |
| 8 | Bấm | `{Sang}` | Change Status menu | |
| 9 | Xử lý hộp thoại nếu có | | | `[CL-01]` |
| 10 | Kiểm tra hiển thị | thông báo thành công | | `[CL-02]` |
| 11 | Chọn | Status | | `{Sang}` |
| 12 | Bấm | Search | | |
| 13 | Kiểm tra bảng chỉ có dòng | Partner Name | Result | `{Partner Name}` |
| 14 | Kiểm tra bảng chỉ có dòng | Status | Result | `{Sang}` `[CL-03]` |
| 15 | Chọn | Status | | `{Từ}` |
| 16 | Bấm | Search | | |
| 17 | Kiểm tra bảng không có dòng | Partner Name | Result | `{Partner Name}` |
| 18 | Chọn | Status | | `{Sang}` |
| 19 | Bấm | Search | | |
| 20 | Chọn dòng | Partner Name | Result | `{Partner Name}` |
| 21 | Bấm | View Detail | | |
| 22 | Kiểm tra trường | Status | General Info | `{Sang}` `[CL-03]` |

Bước 5 là kiểm tra tiền điều kiện: Partner phải đang ở trạng thái `{Từ}`; nếu không, test dừng với lý do (không đổi dữ liệu).

Tìm theo **Partner Name** vì Partner Code do hệ thống sinh (xem mục 5). Tên `AUTO_CS_01` không trùng tên Partner nào khác trong dữ liệu hiện có (52 Partner, ngày 2026-11-18).

### 4.3 TC Custom (CS-004, CS-005) – nháp

| # | Keyword | Target | Vùng | Value |
|---|---|---|---|---|
| 1 | Mở màn hình | Dashboard | | |
| 2 | Bấm | Create Quotation | Quick actions | |
| 3 | Chọn Partner ở trường khách hàng | `[CL-07: nhãn trường]` | | tên Partner |
| 4 | Kiểm tra | không chọn được Partner | `[CL-08]` | |

Tester (Q7): "Không tạo được Quotation/Inquiry/Order thuộc partner đó". Mới quan sát nút Create Quotation ở Dashboard › Quick actions; chưa mở màn tạo.

### 4.4 Từ vựng keyword mới

| Keyword | Target | Value | Runner làm gì (dự kiến) |
|---|---|---|---|
| Chọn dòng | Tên cột | Giá trị | Tick ô "Select row" của dòng có cột bằng Value |
| Kiểm tra bảng không có dòng | Tên cột | Giá trị | Không dòng nào có cột bằng Value |
| Kiểm tra trường | Nhãn trường | Giá trị | Ô nhập/hiển thị có nhãn đó bằng Value |

## 5. Dữ liệu và tiền điều kiện

Chủ dự án chốt 2026-11-18: **dùng Partner riêng**, không đổi trạng thái `VIEAIRHAN002`, `VIEAIRVNHAN`, `P_2610_0013` (tránh làm hỏng TC Partner Search dùng `VIEAIRVNHAN` và dữ liệu của người khác).

| Dữ liệu | Dùng bởi | Tạo thế nào | Đã xác nhận? |
|---|---|---|---|
| Partner `AUTO_CS_01` (Active) | CS-001, 004, 006 | Tester tạo một lần qua Create a new Partner; Partner Name có tiền tố `AUTO_` | ❌ chưa tạo |
| Partner `AUTO_CS_02` (Active) | CS-002, 007 | Như trên | ❌ chưa tạo |
| Partner `AUTO_CS_03` (Active) | CS-003, 005, 008 | Như trên | ❌ chưa tạo |

Form Create Partner quan sát ngày 2026-11-18 (không bấm Save): trường bắt buộc Partner Name, Address Name, Country, City, Company Type, Status (mặc định Active). Partner Code không có dấu `*` nên nhiều khả năng tự sinh (CL-11); Partner Roles có thể bắt buộc hay không chưa rõ.

Ràng buộc chạy:
- Chạy tuần tự (một worker, `serial`); mỗi lần chạy xong Partner phải trở về Active (CS-006..008) để chạy lại được (`--repeat-each`).
- Không tạo Partner mới mỗi lần chạy: chưa thấy chức năng Xóa nên Partner `AUTO_` sẽ tồn tại mãi (CL-12). Giữ ba Partner cố định.
- Partner Code của ba Partner được ghi vào `test-data/partner/partner.json` sau khi tạo (để đối chiếu, test tìm theo Name).

## 6. Làm rõ (CLARIFY)

| Mã | Câu hỏi | TC liên quan | Trả lời | Người / ngày |
|---|---|---|---|---|
| CL-01 | Sau khi chọn Inactive/Blacklisted có hộp thoại xác nhận hoặc bắt buộc nhập lý do (như "Process Note" của Inquiry) không? | CS-001..003, 006..008 | | |
| CL-02 | Thông báo khi đổi thành công và khi thất bại là gì (nội dung English)? | CS-001..003, 006..008 | | |
| CL-03 | Sau khi đổi, bảng Search và General Info hiển thị `Inactive`/`Blacklisted` hay mã (hiện UI hiển thị `A`; tester Q2 nói phải là nhãn)? | CS-001..003 | | |
| CL-04 | Việc đổi trạng thái có ghi vào View Activity (audit log) không, nội dung thế nào? Có đưa vào TC không? | CS-001..003 | | |
| CL-05 | Trong Change Status, lựa chọn trùng trạng thái hiện tại có bị khóa/ẩn không? | CS-001..003 | | |
| CL-06 | Dùng Partner nào để đổi trạng thái? | CS-001..008 | **Dùng Partner riêng `AUTO_CS_01..03`** | Chủ dự án, 2026-11-18 |
| CL-07 | Màn tạo Quotation (và Inquiry, Order): trường chọn Partner tên gì, vào bằng đường nào? | CS-004, 005 | | |
| CL-08 | Với Partner Inactive/Blacklisted, UI chặn thế nào: ẩn khỏi danh sách chọn, cảnh báo, hay lỗi khi lưu? | CS-004, 005 | | |
| CL-09 | Partner đang có Quotation/Order/Inquiry hoạt động có chặn việc đổi sang Inactive/Blacklisted không? | CS-001..003 | | |
| CL-10 | Operation có đủ quyền Change Status không (nút có hiển thị, chưa thử)? | CS-001..003 | | |
| CL-11 | Ai tạo 3 Partner riêng và khi nào? Partner Roles có bắt buộc khi tạo không? Partner Code do hệ thống tự sinh phải không? | Dữ liệu | | |
| CL-12 | Partner `AUTO_` có cần dọn về sau không (chưa thấy chức năng Xóa)? Giữ cố định để chạy lại có được không? | Dữ liệu | | |

## 7. Cần cập nhật TC (gửi tester)

| Mã TC | Vấn đề | Đề xuất |
|---|---|---|
| WV-002, WV-003 (`partner-search`) | Chưa có dữ liệu Inactive/Blacklisted | Thay bằng CS-001..003 (dùng Partner riêng) |
| — | Cần 3 Partner riêng `AUTO_CS_01..03` | Tester tạo (mục 5) |

## 8. Thống kê trạng thái

| Ready | Clarify | Blocked | Bug-known | Manual-only | Done |
|---|---|---|---|---|---|
| 0 | 8 | 0 | 0 | 0 | 0 |

Cả 8 TC còn Clarify vì phần sau khi chọn trạng thái chưa quan sát và 3 Partner riêng chưa tồn tại. Dự kiến chuyển 6 TC (CS-001..003, 006..008) sang Ready khi CL-01, 02, 03, 05, 10, 11 có trả lời và Partner được tạo; CS-004, 005 cần quan sát màn tạo Quotation.

## 9. Tiêu chí hoàn thành

- [ ] 3 Partner `AUTO_CS_01..03` đã tạo, Status Active.
- [ ] CL-01..CL-12 có trả lời; TC chuyển trạng thái.
- [ ] Mỗi TC Ready có test pass 5/5 theo thứ tự và Partner trở về Active.
- [ ] Trạng thái từng TC trong mục 4 được cập nhật; process log ghi nhận.
