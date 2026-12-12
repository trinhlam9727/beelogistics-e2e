# Mẫu TC dạng keyword (cách A)

> **Trạng thái: bản mẫu thử nghiệm.** Runner đọc định dạng này **chưa được viết**. Nhãn trong mẫu đã đối chiếu với UI TEST ngày 2026-11-16 (xem `specs/partner-search/spec.md` mục 2.2), nhưng **chưa chạy thử bằng Playwright**. Nguyên tắc liên quan: Constitution #13, #14.

## 1. Quy ước

- Một TC = một khối gồm phần đầu và bảng bước. Trong Excel: mỗi bước một dòng, cột thông tin TC chỉ điền ở dòng đầu.
- Cột **Keyword** dùng từ vựng cố định tiếng Việt (mục 3). Cột **Target** và **Value** dùng **nhãn English đúng như UI hiển thị**.
- Cột **Vùng** bỏ trống khi nhãn là duy nhất trên màn hình; điền tên tab/bảng/dialog khi nhãn có thể trùng.
- Bước kiểm tra cũng là keyword (`Kiểm tra …`), nên không cần cột Expected tự do.
- Cột **Auto** = `Yes` thì runner chạy; `No` thì giữ manual.
- Tên test sinh ra: `<TC ID> <Title>`, giữ đúng mã TC (Constitution #4).

## 2. Mẫu: TC-PRS-BV-003

Nguồn: `TestCase Partner.xlsx` › sheet `TC-Search`, TC `TC-PRS-BV-003` (kết quả manual: PASS). Spec: `specs/partner-search/spec.md` mục 4.1.

TC này được chọn làm mẫu vì hành vi trên UI thật khớp với TC (sau khi sửa chuỗi thông báo), dữ liệu không phụ thuộc Partner có sẵn, và chỉ đọc.

| Trường | Giá trị |
|---|---|
| TC ID | TC-PRS-BV-003 |
| Title | Search Partner with a non-existent Partner Code |
| Role | Ops (`operator01`) |
| Priority | P2 |
| Tags | `@partner` `@regression` |
| Auto | Yes |
| Precondition | Đăng nhập Ops, UI English |

| # | Keyword | Target | Vùng | Value |
|---|---|---|---|---|
| 1 | Mở màn hình | Partner Search | | |
| 2 | Nhập | Partner Code | | NONEXISTENT999 |
| 3 | Bấm | Search | | |
| 4 | Kiểm tra hiển thị | No results found | | |
| 5 | Kiểm tra hiển thị | Showing 0 to 0 of 0 results | | |

Không có script riêng cho TC này: runner đọc bảng trên và chạy. Giá trị `NONEXISTENT999` lấy từ TC; có thể thay bằng chuỗi sinh tự động `AUTO_NX_<timestamp>` để chắc chắn không tồn tại (CL-06).

### Nhãn đã đối chiếu với UI TEST

| Mục | Quan sát |
|---|---|
| Target `Partner Search` | Menu: nhóm "Partner Management", liên kết "Partner Search" (`/partner-management`). Cần mở nhóm trước khi bấm liên kết |
| Target `Partner Code` | Ô nhập có label "Partner Code" (label gắn đúng với ô, tìm theo label được) |
| Target `Search` | Nút "Search" (`type=submit`) |
| Bước 4 | Chuỗi trên UI là "No results found" (TC cũ ghi "No records found", đã được ghi vào danh sách sửa TC) |
| Bước 5 | Chân bảng: "Showing 0 to 0 of 0 results" |

### Không dùng làm mẫu: TC-PRS-FV-001

Ban đầu định dùng FV-001 (tìm Partner Code đầy đủ, phần mã `0001` không ra kết quả). UI thật tìm theo **chứa, không phân biệt hoa thường**, và mã `P_2606_0001` không tồn tại. Chủ dự án xác nhận 2026-11-16 đây là yêu cầu mới, nên FV-001 đã được sửa trong spec (mục 4.1) với dữ liệu `VIEAIRVNHAN`; sau khi tester cập nhật TC trong Excel thì viết được theo định dạng này.

## 3. Từ vựng keyword khởi đầu

| Keyword | Target | Value | Runner làm gì (dự kiến) |
|---|---|---|---|
| Mở màn hình | Tên liên kết menu | | Mở nhóm menu cha nếu cần, bấm liên kết theo tên, chờ trang tải |
| Nhập | Nhãn ô nhập | Giá trị | `getByLabel(Target).fill(Value)`, trong Vùng nếu có |
| Chọn | Nhãn dropdown | Lựa chọn | Dropdown của app (base-ui): mở bằng ô combobox rồi chọn `getByRole('option', { name })`; nhãn Status/Company Type không gắn với ô nên cần ngoại lệ |
| Bấm | Tên nút / liên kết / tab | | `getByRole('button' \| 'link' \| 'tab', { name })` |
| Kiểm tra hiển thị | Văn bản | | `getByText(Target)` hiển thị |
| Kiểm tra bảng chỉ có dòng | Tên cột | Giá trị | Có ≥ 1 dòng và mọi dòng có cột đó bằng Value |
| Kiểm tra bảng trống | | | Bảng không có dòng dữ liệu |
| Kiểm tra cột | Tên cột (nhiều, cách nhau `;`) | | Các cột có trong tiêu đề bảng |

Danh sách này sẽ chốt sau khi thử trên 10–15 TC Partner Search; keyword mới thêm vào file này kèm lý do. Widget phức tạp (bảng, phân trang, dropdown) được code một lần trong `pages/components/` (`DataTable`, `Pagination`) rồi dùng chung cho mọi màn hình.

## 4. Khi nào không dùng keyword

- Phép so sánh giữa nhiều màn hình, tính toán, hoặc dữ liệu phải tạo bằng API → `Auto = No` hoặc viết test code.
- TC phụ thuộc role khác Ops → `Blocked` (Constitution #6).
- Phần tử không có tên truy cập (nút trang trước/sau, ô lọc nhanh từng cột, Status/Company Type) → khai báo ngoại lệ trong file riêng, có ghi chú lý do.
