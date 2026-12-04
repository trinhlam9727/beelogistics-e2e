# Handbook – Viết testcase theo keyword (QA)

Mục đích: viết **một lần** testcase trong file Excel hiện có, vừa để QA chạy tay, vừa để chạy tự động. Không thêm, xóa, đổi tên hay đổi thứ tự cột.

Phiên bản 0.3 – 2026-11-21 (thêm luồng, dạng rút gọn, công cụ kiểm tra và xem trước). Mỗi bước mô tả đủ ba thứ: **làm gì** (hành động), **với thành phần nào** (loại component và tên), **dữ liệu là gì**. Phạm vi: màn hình Partner; các màn khác dùng cùng quy tắc.

## 1. Nguyên tắc

1. **Giữ nguyên 17 cột** của file TC (STT … BugID). Thông tin mới đi vào cột có sẵn (mục 2).
2. **Chỉ cột `Test Steps` có cấu trúc.** Các cột khác viết như hiện nay.
3. **Mỗi dòng trong `Test Steps` là một bước**, gồm 4 phần ngăn cách bằng dấu `|`:
   `Hành động | Component | Tên | Dữ liệu`
4. **Tên là nhãn English đúng như UI đang hiển thị.** Không dịch, không viết tắt.
5. **Không đoán.** Chưa biết UI trả về gì thì ghi `[?: câu hỏi]` và hỏi.
6. **Một TC = một mã = một kịch bản.**

## 2. Mỗi cột viết gì

| Cột | Cách viết | Có cấu trúc? |
|---|---|---|
| STT, TestcaseID, Function, Coverage Category, Case, Summary, Role, Severity, Priority, Requirement Ref | Như hiện nay | Không |
| Precondition | Câu thường: đã đăng nhập, dữ liệu cần có. Nêu **mã dữ liệu cụ thể** (ví dụ "Partner VIEAIRVNHAN tồn tại") | Không |
| **Test Steps** | Mỗi dòng một bước theo mục 3. Có thể đánh số đầu dòng `1. ` | **Có** |
| Input Data | Liệt kê dữ liệu dùng, dạng `Tên: giá trị` (như hiện nay). Giá trị chạy thật nằm trong các dòng bước | Không |
| Expected Results | **Kết quả mong đợi bằng câu thường**, ngắn, kiểm tra được. Máy dựa vào các dòng `Kiểm tra` trong Test Steps | Không |
| Status | Kết quả chạy tay: PASS / FAIL / Pending | Không |
| Note | Dòng đầu: `[Auto: Yes]` nếu đủ điều kiện chạy tự động, `[Auto: No]` nếu chỉ chạy tay. Phần còn lại ghi chú như hiện nay | Chỉ dòng đầu |
| BugID | Mã bug nếu có | Không |

Phần sau dấu `|` trong thẻ, ví dụ `[Auto: Yes | Ready]`, do bộ phận automation ghi, QA không cần viết.

## 3. Cấu trúc một bước

```
Hành động | Component | Tên | Dữ liệu
```

| Phần | Là gì | Ví dụ |
|---|---|---|
| **Hành động** | Thao tác làm hoặc kiểm tra | Mở, Nhập, Chọn, Tick, Bỏ tick, Bấm, Kiểm tra, Đóng |
| **Component** | Loại thành phần trên màn hình | màn hình, url, input text, input number, input date, textarea, dropdown, radio, checkbox, nút, link, tab, tab con, menu item, bảng, trường, cột… |
| **Tên** | Nhãn của component, đúng như trên UI (để trống nếu không có) | Partner Code, Search, Status |
| **Dữ liệu** | Giá trị nhập hoặc chọn; hoặc điều kiện kiểm tra | VIEAIRVNHAN, Active |

- Phần nào không cần thì để trống nhưng vẫn giữ dấu `|` ở giữa (ví dụ `Kiểm tra | hiển thị | | No results found`). Phần trống ở cuối có thể bỏ.
- Phạm vi khi nhãn có thể trùng ghi ở phần Dữ liệu dạng `trong <vùng>`.
- Danh sách nhiều giá trị cách nhau bằng dấu chấm phẩy `;`.

## 4. Bảng hành động và component

| Hành động | Component | Tên | Dữ liệu | Ví dụ |
|---|---|---|---|---|
| Mở | màn hình | Tên màn hình | | `Mở \| màn hình \| Partner Search` |
| Mở | url | (trống) | Đường dẫn | `Mở \| url \| \| /partner-management/partner-detail/ABC` |
| Nhập | input text | Nhãn ô | Giá trị (`(để trống)` = xóa ô) | `Nhập \| input text \| Partner Code \| VIEAIRVNHAN` |
| Nhập | input number | Nhãn ô | Số | `Nhập \| input number \| Zip Code \| 700000` |
| Nhập | input date | Nhãn ô | Ngày (định dạng cần xác nhận) | `Nhập \| input date \| Create on \| 2026-11-21` |
| Nhập | textarea | Nhãn ô | Văn bản | `Nhập \| textarea \| Remark \| Ghi chú thử` |
| Chọn | dropdown | Nhãn dropdown | Giá trị | `Chọn \| dropdown \| Status \| Active` |
| Chọn | radio | Nhãn nhóm | Tùy chọn | `Chọn \| radio \| Address Type \| Main Address` |
| Tick | checkbox | Nhãn | Trống, hoặc `dòng <cột> = <giá trị>` với ô chọn dòng | `Tick \| checkbox \| Select row \| dòng Partner Code = VIEAIRVNHAN` |
| Bỏ tick | checkbox | Nhãn | Như Tick | `Bỏ tick \| checkbox \| Tax Code \| trong Show/Hide column` |
| Bấm | nút | Tên nút | `trong <vùng>` (tùy chọn) | `Bấm \| nút \| Search` |
| Bấm | link | Tên liên kết | | `Bấm \| link \| Forgot Password` |
| Bấm | tab | Tên tab | | `Bấm \| tab \| Address` |
| Bấm | tab con | Tên tab con | `trong tab <tên tab>` | `Bấm \| tab con \| Tax profile \| trong tab Financial Profile` |
| Bấm | menu item | Tên mục | `trong <menu>` | `Bấm \| menu item \| Inactive \| trong Change Status menu` |
| Kiểm tra | hiển thị | Vùng (tùy chọn) | Văn bản phải thấy | `Kiểm tra \| hiển thị \| \| No results found` |
| Kiểm tra | bộ lọc, nút, cột, tab, tab con, trường, tùy chọn | Vùng (tùy chọn) | Danh sách `;` | `Kiểm tra \| cột \| \| Partner Code; Partner Name` |
| Kiểm tra | nút khả dụng | (trống) | Danh sách nút | `Kiểm tra \| nút khả dụng \| \| View Detail; Edit Partner` |
| Kiểm tra | bảng | Vùng (mặc định Result) | Điều kiện (bảng dưới) | `Kiểm tra \| bảng \| Result \| chỉ có dòng Partner Code là X` |
| Kiểm tra | trường | Tên trường | Giá trị | `Kiểm tra \| trường \| Status \| Inactive` |
| Kiểm tra | trường | Tên tab con | Danh sách `;` | `Kiểm tra \| trường \| AR configuration \| Credit Limit; SOA Cycle` (kiểm các nhãn trường có hiện trong tab con đó, không kiểm giá trị) |
| Kiểm tra | hiển thị | Tên trạng thái biểu mẫu | Danh sách `;` hoặc số | Tên: `lỗi bắt buộc` (mỗi trường phải báo đúng câu `<Tên trường> is required.`), `có lỗi bắt buộc` (chỉ cần có báo lỗi, bất kể câu chữ), `không có lỗi bắt buộc` (cả ba nhận danh sách nhãn trường), `số lỗi bắt buộc` (một số), `tab bị khóa`, `trường bị khóa`, `nút bị khóa`, `thứ tự tab`. Ví dụ `Kiểm tra \| hiển thị \| lỗi bắt buộc \| Partner Name; Country` |
| Đóng | menu hoặc hộp thoại | Tên | `không chọn` | `Đóng \| menu \| Change Status \| không chọn` |

Điều kiện cho `Kiểm tra | bảng`:

| Điều kiện | Ý nghĩa |
|---|---|
| `chỉ có dòng <Cột> là <X>` | Có dòng, và mọi dòng có cột đó bằng X |
| `chỉ có dòng <Cột> chứa <X>` | Mọi dòng có cột đó chứa X (không phân biệt hoa thường) |
| `không có dòng <Cột> là <X>` | Không dòng nào có cột đó bằng X |
| `trống` | Bảng không có dòng dữ liệu |
| `sắp xếp giảm dần <Cột>` | Các dòng sắp xếp giảm dần theo cột |
| `không có cột <X>` | Cột X không còn trong bảng |
| `số dòng không vượt Per page` | Số dòng trên trang không vượt số dòng chọn |
| `tổng số kết quả khớp số dòng qua các trang` | Tổng ở chân bảng bằng số dòng đếm qua mọi trang |

Mọi dòng bước phải bắt đầu bằng một trong 8 hành động ở trên.

## 5. Ví dụ đầy đủ (giữ nguyên cột của file)

**Ví dụ 1 – TC-PRS-BV-003** (tìm không có kết quả)

| Cột | Nội dung |
|---|---|
| Summary | Không có kết quả: Partner Code không tồn tại |
| Precondition | Người dùng đã đăng nhập, đang ở màn hình Partner Search |
| Test Steps | `1. Mở \| màn hình \| Partner Search`<br>`2. Nhập \| input text \| Partner Code \| NONEXISTENT999`<br>`3. Bấm \| nút \| Search`<br>`4. Kiểm tra \| bảng \| Result \| trống`<br>`5. Kiểm tra \| hiển thị \| \| No results found` |
| Input Data | Partner Code: NONEXISTENT999 |
| Expected Results | Hiển thị "No results found"; bảng không có dòng dữ liệu |
| Note | `[Auto: Yes]` |

**Ví dụ 2 – TC-PRS-BV-013** (xem tab Address)

| Cột | Nội dung |
|---|---|
| Test Steps | `Mở \| màn hình \| Partner Search`<br>`Nhập \| input text \| Partner Code \| VIEAIRVNHAN`<br>`Bấm \| nút \| Search`<br>`Tick \| checkbox \| Select row \| dòng Partner Code = VIEAIRVNHAN`<br>`Bấm \| nút \| View Detail`<br>`Bấm \| tab \| Address`<br>`Kiểm tra \| cột \| \| Address Type; Address Name; Country; City; Status` |
| Expected Results | Bảng Address hiển thị các cột: Address Type, Address Name, Country, City, Status… |
| Note | `[Auto: Yes]` |

**Ví dụ 3 – bước chưa chắc UI phản hồi thế nào**

```
Bấm | menu item | Inactive | trong Change Status menu
Bấm | nút | [?: có hộp thoại xác nhận không?]
Kiểm tra | hiển thị | | [?: thông báo thành công là gì?]
```
Dòng có `[?: …]` chưa chạy tự động được. Ghi `[Auto: No]` cho đến khi có câu trả lời.

Ghi chú cho người đọc file Excel: trong ô Excel dấu `|` được gõ trực tiếp, không cần dấu `\` (dấu `\` chỉ dùng trong bảng Markdown của tài liệu này).

## 6. Cách viết giá trị và nhãn

| Quy tắc | Đúng | Sai |
|---|---|---|
| Nhãn đúng như UI (English, đúng chữ hoa/thường) | `Nhập \| input text \| Partner Code \| …` | `Nhập \| input text \| Mã Partner \| …` |
| Khai báo loại component rõ ràng | `Bấm \| nút \| Search` | `Bấm Search` |
| Không đặt dấu ngoặc kép quanh giá trị | `Chọn \| dropdown \| Status \| Active` | `… \| "Active"` |
| Một hành động một dòng | Hai dòng: `Nhập …` rồi `Bấm …` | `Nhập … rồi bấm Search` |
| Dữ liệu cụ thể, tồn tại thật | `VIEAIRVNHAN`, `P_2610_0001` | "một Partner bất kỳ" |
| Danh sách cách nhau `;` | `A; B; C` | `A, B, C` |
| Phạm vi khi nhãn trùng | `Bấm \| menu item \| Active \| trong Change Status menu` | `Bấm \| menu item \| Active` |

Không biết loại component? Mở UI, nhìn hình dạng: ô gõ chữ = input text; ô gõ số = input number; ô có mũi tên xổ xuống = dropdown; ô vuông tick = checkbox; chữ hoặc biểu tượng bấm được = nút hoặc link; thẻ ngang ở đầu màn hình = tab.

## 7. Khi nào ghi `[Auto: No]`

- Cần tài khoản role khác Operation (hiện chỉ có Operation).
- Cần dữ liệu chưa tồn tại hoặc phải tạo/sửa dữ liệu dùng chung (dùng Partner `AUTO_` riêng, không dùng dữ liệu của người khác).
- Có chỗ `[?: …]` chưa trả lời.
- So sánh giữa nhiều màn hình, tính toán phức tạp, hoặc kiểm tra bằng API/DB.
- Kiểm tra bằng mắt (màu, bố cục, căn lề).

Các TC này vẫn có thể viết bước theo cấu trúc trên để chạy tay theo từng dòng, hoặc viết tự do như hiện nay.

## 8. Checklist trước khi nộp

- [ ] Cột và thứ tự cột không đổi, không có cột mới.
- [ ] Mỗi dòng Test Steps có đủ 4 phần ngăn cách bằng `|` (phần không dùng để trống).
- [ ] Hành động thuộc 8 hành động ở mục 4; component khai báo rõ.
- [ ] Tên đúng chữ trên UI English.
- [ ] Có ít nhất một dòng `Kiểm tra` (TC không có kiểm tra thì không chạy tự động được).
- [ ] Dữ liệu trong bước là dữ liệu thật; Input Data khớp với bước.
- [ ] Expected Results viết câu thường, khớp các dòng `Kiểm tra`.
- [ ] Dòng đầu cột Note có `[Auto: Yes]` hoặc `[Auto: No]`.
- [ ] Chỗ chưa chắc có `[?: câu hỏi]`.

## 9. Quy trình

1. QA viết hoặc sửa TC trong file Excel (cột Test Steps theo handbook).
2. Gửi file cho người làm automation.
3. Người làm automation chạy công cụ kiểm tra (chưa viết), gửi lại danh sách dòng sai hành động, thiếu phần, nhãn không khớp UI.
4. QA sửa. TC `[Auto: Yes]` hợp lệ được tự động hóa.
5. Cần thao tác hoặc loại component chưa có: QA ghi bước tự do kèm `[?: cần thêm …]`; người làm automation bổ sung vào mục 4 và báo QA.

## 10. Phụ lục: những gì handbook này không thay đổi

- Cột Status vẫn là kết quả chạy tay (PASS, FAIL, Pending). Kết quả chạy tự động nằm ở báo cáo của công cụ.
- Cách đặt mã TC `TC-PRS-xxx-nnn` và các cột mô tả như Function, Coverage Category, Case, Severity, Priority.
- Sheet `Tổng hợp` vẫn đếm theo cột A và O của từng sheet TC.

## 11. Luồng: gọi một chuỗi bước bằng một dòng

Những chuỗi bước hay lặp lại được đặt tên một lần (do người làm automation duy trì, file `config/flows.json`). QA gọi bằng một dòng:

```
Gọi | luồng | <Tên luồng> | Khóa = giá trị; Khóa = giá trị
```

Luồng chỉ có một tham số thì ghi giá trị trần.

| Luồng | Tham số | Thay cho |
|---|---|---|
| Mở chi tiết Partner | Partner Code | 5 dòng: mở Partner Search, nhập Partner Code, bấm Search, tick dòng, bấm View Detail |
| Tìm Partner | tùy chọn: Partner Code, Partner Name, Status, Tax Code, Company Type | Mở Partner Search, điền các bộ lọc có khai báo, bấm Search |
| Đổi trạng thái Partner | Partner Name, Từ, Sang | 22 dòng đổi trạng thái và kiểm tra ở Search và View Detail (còn `[?]`, chưa chạy tự động được) |

Ví dụ (TC xem tab Address) chỉ còn 4 dòng:

```
Gọi | luồng | Mở chi tiết Partner | VIEAIRVNHAN
Bấm | tab | Address
Kiểm tra | cột | | Address Type; Address Name; Country; City
Kiểm tra | tùy chọn | Per page | 10; 20; 30; 40; 50
```

Danh sách luồng hiện có xem ở sheet **Keywords** của file Excel. Cần luồng mới: ghi `[?: cần luồng ...]` ở chỗ đó và báo người làm automation.

## 12. Dạng rút gọn

Được bỏ phần Component khi nhãn trong danh mục chỉ thuộc một loại (áp dụng cho Mở, Nhập, Chọn, Tick, Bỏ tick, Bấm):

```
Nhập | Partner Code | VIEAIRVNHAN        (đủ: Nhập | input text | Partner Code | VIEAIRVNHAN)
Bấm | Search                              (đủ: Bấm | nút | Search)
```

Nhãn thuộc nhiều loại (ví dụ `Status` vừa là dropdown vừa là cột) thì công cụ kiểm tra báo "ghi rõ Component"; bạn thêm lại Component. Người mới nên dùng dạng đầy đủ cho dễ đọc; dạng rút gọn dùng khi đã quen.

## 13. Công cụ kiểm tra và xem trước

Người làm automation chạy giúp QA (hoặc QA tự chạy khi đã quen):

| Việc | Lệnh | Cho ra |
|---|---|---|
| Kiểm tra cú pháp, nhãn, luồng, thẻ `[Auto]` | `npm run lint-tc -- "<file.xlsx>" --report results/loi.xlsx` | Bảng lỗi: sheet, hàng, mã TC, dòng bước, nội dung, gợi ý nhãn gần đúng |
| Xem trước một TC (đã mở rộng luồng) | `npm run preview-tc -- "<file.xlsx>" TC-PRS-BV-013` | Từng bước bằng câu tiếng Việt, bước nào chạy tự động được |
| Phiếu chạy tay | `npm run manual-sheet -- "<file.xlsx>" --tc TC-PRS-BV-013,TC-PRS-FV-001` | File HTML: tick từng bước, chọn PASS/FAIL, ghi chú, tải kết quả CSV |
| Chạy tự động | `npx playwright test tests/tc.spec.ts --project=chromium` | Kết quả ra `results/*.xlsx`, báo cáo HTML, ảnh và trace khi lỗi |
| Bug nháp | tự sinh sau khi chạy nếu có TC fail loại "Nghi bug" | `results/<thời điểm>-bug-nhap/<mã TC>.md` |

Các loại lỗi trong báo cáo:

| Nhãn ở đầu thông báo | Nghĩa | QA làm gì |
|---|---|---|
| [Cần sửa TC] | Sai cú pháp, nhãn không có trong danh mục | Sửa dòng bước theo gợi ý |
| [Chờ trả lời] | Còn `[?: …]` | Trả lời rồi bỏ dấu `[?]` |
| [Thiếu dữ liệu] | Partner mẫu không còn | Cung cấp mã dữ liệu khác |
| [Nghi bug] | Giao diện khác kết quả mong đợi | Xem bug nháp, xác nhận là bug thật rồi gửi |
| [Hạ tầng] | Hết thời gian, mất phiên, mạng | Báo người làm automation, chạy lại |

TC có nhãn `Bug-known` trong Note chạy với kết quả đúng và dự kiến fail; nếu bỗng pass thì báo cáo hiện lỗi để gỡ nhãn.
