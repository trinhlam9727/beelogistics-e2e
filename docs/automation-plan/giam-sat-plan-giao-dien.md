# Plan cải thiện giao diện Workbench (U.15)

Người lập: giám sát. Ngày 12/12/2026. Trạng thái: chờ Trinh duyệt, builder bắt đầu song song. Cập nhật 23:40: thêm mẫu tham chiếu Trinh gửi (mục 3).

## 1. Vì sao cần làm

Trinh dùng thật tối 12/12 và góp ý:

- "UI hiện đang khó sử dụng và không thấy được overview"
- "nhưng không có chỗ nào cho check lại" (sau khi thêm màn và thu nhãn)
- "hiện tại không trực quan và clear để tôi sử dụng"
- "bộ cấu hình nào ra cấu hình đó", "không trộn"

Giám sát tự mở Workbench (bản có lõi tách, chế độ Người mới, 1400x1000) và thấy:

| # | Hiện tượng | Bằng chứng |
|---|---|---|
| G-22 | Mở lên vào thẳng tab "Kiểm tra máy". Không có trang tổng quan. API `units` đã trả số liệu tổng (unitsOverview) nhưng giao diện không dùng. | Ảnh 11a, `core/workbench/api.ts:230` |
| G-23 | Màn đã thêm chỉ hiện thành một dòng chữ "Màn: Partner Search (53 nhãn) · …". Không xem được nhãn, đường dẫn, loại màn. Không sửa hay xóa được. Màn dự kiến hiện "chưa có nhãn" như lỗi. Người mới không thấy khung quản lý nhãn. | Ảnh 11b, `#u-catalog` ẩn ở Người mới |
| G-24 | Thu nhãn chỉ có nhật ký chữ. Không có trạng thái Đang chạy / Xong / Lỗi rõ ràng. | Thread hỗ trợ cài đặt, ảnh của Trinh 23:2x |
| G-25 | Cấu hình bị trộn: tab "Kiểm tra máy" vừa là kiểm tra máy, vừa đặt PIN, vừa chứa tài khoản. Nhãn nằm trong tab Test case. Trang Kiểm tra máy dài 1835px. | Đo chiều cao trang |
| G-26 | Người mới vẫn thấy chữ kỹ thuật: "Kiểm tra (lint)", "Nhánh đang dùng: HEAD", "File specs/modules/Partner.xlsx", "TC-PARTNER-NNN", "BASE_URL", link "← Test case (Excel)" ở góc phải. | Văn bản các tab |
| G-27 | 7 tab ngang ngang hàng, không theo thứ tự công việc. Người mới không biết bắt đầu từ đâu và làm gì tiếp theo. | Ảnh 11a, 11b |

## 2. Nguyên tắc bắt buộc

- **N1. Mỗi nhóm cấu hình có một trang riêng, không trộn.** Một trang chỉ chứa đúng một nhóm, có tiêu đề rõ. Không đặt nút hay ô của nhóm này lên trang của nhóm khác, kể cả "cho tiện". Các nhóm:
  1. Màn & nhãn
  2. Môi trường & tài khoản
  3. Chế độ & PIN
  4. Đồng bộ GitHub
  5. Kiểm tra máy
  6. Project, khi có nhiều project
- **N2. Có một trang Tổng quan, mở mặc định.**
- **N3. Thứ gì đã thêm thì phải xem lại, sửa và xóa được ngay tại chỗ.** Ví dụ: màn, nhãn, suite, plan.
- **N4. Mọi việc chạy lâu có trạng thái rõ:** Đang chạy (có tiến độ), Xong, Lỗi (kèm lý do và cách sửa).
- **N5. Ở chế độ Người mới không hiện đường dẫn file, tên nhánh, tên biến hay chữ "lint".** Những thứ này chỉ hiện ở chế độ Nâng cao.
- **N6. Dùng một bộ chip trạng thái thống nhất cho mọi trang:** 🟢 Sẵn sàng, 🟡 Cần xem, 🔴 Phải sửa, ⚪ Chưa làm.

## 2b. Chuẩn hình thức: Design System (Trinh gửi 13/12 00:39, bắt buộc)

Toàn bộ giao diện Workbench theo "Enterprise HTML Mockup – Design System" v2.0.0 (theme Light, primary `#df761d`), lưu ở `docs/automation-plan/12-design-system.md`. Plan này quyết định **màn có gì**, Design System quyết định **trông thế nào**.

- Token-first: `core/workbench/styles.css` khối `:root` đủ màu, font, cỡ chữ, spacing 4px, radius, shadow; không hard-code màu ngoài file này.
- Theme Light: khuôn M1 "menu trái tối màu" đổi thành menu nền surface; primary chỉ cho hành động chính và mục đang chọn.
- Component theo §8: button, input, select, table (empty state, skeleton), modal thay confirm()/prompt() của trình duyệt, badge pill có chấm, tabs có phím mũi tên, toast, tooltip, history/audit trail §8.15 cho khung lịch sử M6, placeholder §8.16 thay nút chưa làm.
- Hiển thị: ngày dd/MM/yyyy HH:mm, số căn phải, ô trống "—".
- Accessibility §11: focus-visible, aria-label cho nút chỉ có icon, không báo trạng thái chỉ bằng màu.

Tiêu chí giám sát: test quét không có mã màu ngoài styles.css; mọi control có focus-visible; modal đóng bằng Esc; ảnh chụp 1440/1280/992/768; đối chiếu checklist §13 từng dòng.

## 3. Bố cục mới (theo mẫu tham chiếu Trinh gửi 12/12 23:33)

Mẫu: trang billing-accounting-umber.vercel.app (Logistics FWD, AR & Financial Billing). Giám sát đã mở và chụp. Workbench lấy lại 8 khuôn sau. Chỉ lấy khuôn, không chép nội dung.

| # | Khuôn trong mẫu | Áp vào Workbench |
|---|---|---|
| M1 | Menu trái tối màu, chia nhóm có đánh số; nhóm đầu là "1. THIẾT LẬP HỆ THỐNG", mỗi mục cấu hình là một trang (1.1, 1.2…) | Nhóm "1. Thiết lập hệ thống" chứa từng trang cấu hình, đánh số như dưới |
| M2 | Số đếm trên mục menu (Duyệt Margin 2, AP Invoice 33) | Số việc cần xử lý trên mục: màn chưa thu nhãn, TC lỗi lint, thay đổi chưa đồng bộ |
| M3 | Đầu trang: chip mã chức năng, tiêu đề, một dòng mô tả, nút chính góc phải (Import Excel, Thêm mới) | Mọi trang cùng khuôn đầu trang. Nút chính luôn ở góc phải |
| M4 | Tab con trong một trang cho các danh sách cùng nhóm (Tax Code / Auto-Tax / Tax Category) | Ví dụ trang Màn & nhãn: tab Danh sách màn / Nhãn của màn / Lịch sử thu nhãn |
| M5 | Ô tìm kiếm và lọc ở mỗi bảng; chip trạng thái màu (Active, ERP/MANUAL) | Bảng nào cũng có tìm và lọc; chip N6 |
| M6 | Khung "Lịch sử thay đổi gần nhất" ở cuối trang cấu hình, có link "Tất cả lịch sử" | **Đây là "chỗ check lại"**: mỗi trang cấu hình ghi ai đổi gì, lúc nào (thêm màn, thu lại nhãn, đổi tài khoản, đặt PIN, đồng bộ) |
| M7 | Hàng thẻ số tổng (Tổng doanh thu, Đã thu, Còn phải thu…) và dải cảnh báo cam có nút mở thẳng màn xử lý | Trang Tổng quan: thẻ số tổng + dải "việc cần làm" có nút đi thẳng tới trang sửa |
| M8 | Chân menu luôn hiện ngữ cảnh: User Role, Chi nhánh, người dùng | Chân menu hiện Project, Môi trường, Chế độ, tên người dùng |
| M9 | Khung quy tắc nghiệp vụ dưới bảng (Rule 5.4, 5.5) | Mỗi trang cấu hình có khung "Lưu ý" ngắn bằng lời thường (ví dụ "Xóa màn sẽ làm hỏng các testcase dùng màn này") |

Menu:

```
Tổng quan                                   (mặc định, M7)
1. THIẾT LẬP HỆ THỐNG                       (mỗi mục một trang, N1)
  1.1 Project                               (khi có nhiều project: chọn, tạo mới)
  1.2 Module & Submodule                    (xem, thêm, sửa tên, thứ tự)
  1.3 Màn & nhãn                            (U.15.2)
  1.4 Môi trường & tài khoản
  1.5 Chế độ & PIN
  1.6 Đồng bộ GitHub
  1.7 Kiểm tra máy
2. TESTCASE                                 Test case theo module
3. SUITE & PLAN                             3.1 Suite, 3.2 Plan
4. CHẠY & KẾT QUẢ                           4.1 Lượt chạy, 4.2 Kết quả & bug nháp
5. NÂNG CAO                                 (chỉ chế độ Nâng cao) 5.1 Kiểm tra testcase (lint), 5.2 Bộ kỹ thuật
```

Chân menu luôn hiện: project đang mở, môi trường (TEST), chế độ (Người mới / Nâng cao).

## 4. Các việc và tiêu chí nghiệm thu

### U.15.1 Trang Tổng quan

Nội dung trang:

- Bảng một dòng cho mỗi Module › Submodule (12 module, 30 file). Mỗi dòng có:
  - số màn và số màn đã có nhãn;
  - số testcase và số testcase tự động;
  - lần chạy gần nhất (giờ, Pass/Fail/Skip);
  - chip trạng thái;
  - "việc còn thiếu" bằng câu ngắn, ví dụ "2 màn chưa thu nhãn" hoặc "Chưa có testcase tự động".
- Bấm một dòng thì mở thẳng trang Test case hoặc Màn & nhãn của module đó.
- Đầu trang có ô "Việc nên làm tiếp", tối đa 3 việc. Ví dụ: "Máy chưa có trình duyệt", "Quotation có 3 màn chưa thu nhãn", "Plan GĐ0 chưa chạy".
- Có bộ lọc theo trạng thái. Không cuộn ngang ở màn hình rộng 1280px.

Tiêu chí:

- (a) Mở `/workbench` thì vào trang Tổng quan.
- (b) Số liệu trên trang khớp với API `units` và results.json. Giám sát kiểm chéo bằng tay 3 module: Partner, Rate & Cost › Tariff, Document.
- (c) Có unit test cho phần tính "việc còn thiếu" và "việc nên làm tiếp", gồm ít nhất các trường hợp: chưa có nhãn, chưa có TC tự động, lần chạy gần nhất Fail, máy thiếu trình duyệt.

### U.15.2 Trang Màn & nhãn

Trang có 2 mức:

- **Danh sách màn theo Module › Submodule.** Các cột:
  - tên màn;
  - đường dẫn;
  - loại màn (Tìm kiếm / Tạo / Sửa / Chi tiết);
  - số nhãn;
  - chip trạng thái:
    - ⚪ Dự kiến – chưa thu, nghĩa là chưa thu nhãn, không phải lỗi;
    - Đang thu;
    - 🟢 Đã thu;
    - 🔴 Lỗi kèm lý do;
  - lần thu gần nhất;
  - số testcase dùng màn này.
- **Bấm một màn thì xem danh sách nhãn.** Các cột: tên nhãn, loại (ô nhập, nút, cột, tab, chọn), số testcase dùng nhãn. Có ô tìm. Người mới xem được, chỉ đọc.
- **Các nút:**
  - Thêm màn;
  - Sửa (tên, đường dẫn, loại);
  - Thu lại nhãn;
  - Xóa màn.
- **Xóa màn và sửa đường dẫn** phải báo trước số testcase bị ảnh hưởng và tên của chúng, rồi mới hỏi xác nhận. Nếu có testcase đang dùng màn thì yêu cầu PIN Lead.
- **Sau khi thu lại nhãn**, hiện phần khác nhau so với lần trước: nhãn mới, nhãn mất, và testcase dùng nhãn đã mất.

Tiêu chí:

- (a) Giám sát thêm một màn, thu nhãn bằng màn mẫu offline, rồi xem lại danh sách nhãn mà không rời trang.
- (b) Giám sát sửa đường dẫn rồi xóa màn đó. Trước khi xóa phải thấy cảnh báo testcase bị ảnh hưởng.
- (c) Màn dự kiến không hiện chữ đỏ.
- (d) Khung nhãn cũ trong tab Test case được bỏ. Tab Test case chỉ còn chip "Nhãn: 🟢 4/4 màn" có link sang trang này (N1).
- (e) Có unit test cho API sửa, xóa, so sánh nhãn.

### U.15.3 Tiến độ thu nhãn

- Có thanh tiến độ theo từng màn ("Đang thu màn 2/4: Partner Create").
- Khi kết thúc hiện kết quả: Xong (N nhãn) hoặc Lỗi.
- Lỗi được dịch ra câu dễ hiểu kèm cách sửa, ví dụ "Phiên đăng nhập hết hạn: bấm Đăng nhập lại ở trang Môi trường & tài khoản". Nhật ký chữ thu vào mục "Chi tiết".
- Đóng trang rồi mở lại vẫn thấy trạng thái lượt thu đang chạy hoặc vừa xong.

Tiêu chí:

- (a) Giám sát chạy thu nhãn thành công một lần và gây lỗi một lần (đường dẫn sai, môi trường không vào được). Cả hai lần phải thấy đúng trạng thái và đúng câu báo.
- (b) Tải lại trang giữa chừng thì không mất trạng thái.

### U.15.4 Tách các trang cấu hình (N1, "không trộn")

Mỗi nhóm cấu hình ở mục 2 là một trang riêng:

- **Kiểm tra máy:** chỉ còn bảng sức khỏe máy.
- **Chế độ & PIN:** đặt PIN Lead, đổi chế độ. Người mới vẫn không đặt được PIN, như G-09.
- **Môi trường & tài khoản:** chọn môi trường, nhập hoặc sửa tài khoản, đăng nhập lại từng vai trò, tình trạng phiên đăng nhập.
- **Đồng bộ GitHub:** giữ nguyên chức năng, bỏ chữ kỹ thuật ở chế độ Người mới.
- **Ô chọn chế độ** trên thanh trên cùng chỉ hiển thị chế độ. Muốn đổi thì vào trang Chế độ & PIN, hoặc giữ ô chọn nhưng PIN vẫn hỏi như cũ.

- **Module & Submodule (1.2):** trang riêng để xem, thêm, sửa tên và thứ tự module/submodule, thay cho việc sửa tay modules.json.
- **Lịch sử thay đổi (M6):** mỗi trang 1.1–1.6 có khung lịch sử thay đổi gần nhất (ai, lúc nào, đổi gì) và link xem tất cả. Lịch sử lưu trên máy (ví dụ `.runner/audit.jsonl`), không lưu mật khẩu.
- **Khuôn chung (M2, M3, M5, M8, M9)** áp cho mọi trang.

Tiêu chí:

- (a) Giám sát rà từng trang. Trang nào có ô hoặc nút thuộc nhóm khác thì không đạt.
- (c) Giám sát thêm màn, đổi tài khoản, đặt PIN, rồi thấy đủ 3 dòng trong lịch sử của đúng trang đó, không lộ mật khẩu.
- (d) Đối chiếu bảng khuôn M1–M9: mỗi khuôn có trên giao diện hoặc ghi rõ lý do không áp.
- (b) Ở chế độ Người mới, mỗi trang cấu hình có nội dung chính nằm trong một màn hình 1400x1000 mà không cần cuộn. Kiểm tra máy có thể cuộn nếu có hơn 12 dòng.

### U.15.5 Ngôn ngữ và chế độ Người mới (N5, N6)

Ở chế độ Người mới:

- Đổi "Kiểm tra (lint)" thành "Kiểm tra testcase", và đưa mục này vào nhóm Nâng cao.
- Ẩn "HEAD", tên nhánh, đường dẫn file, mẫu mã "TC-PARTNER-NNN", "BASE_URL". Thay bằng câu dễ hiểu, ví dụ "Máy đang thiếu 2 bản cập nhật".
- Bỏ link "← Test case (Excel)" ở góc phải, hoặc đặt tên lại cho rõ là về trang cũ và chỉ hiện ở Nâng cao.
- Mọi trang trống có câu hướng dẫn và nút làm bước đầu tiên, ví dụ "Chưa có kết quả – Chạy suite mặc định của Partner".

Tiêu chí:

- (a) Có test tự động quét HTML ở chế độ Người mới không chứa các chữ: `lint`, `HEAD`, `specs/`, `.env`, `BASE_URL`, `NNN`.
- (b) Mọi trang ở trạng thái trống đều có nút bước tiếp.

### U.15.6 Kiểm thử giao diện và bằng chứng

- Thêm Playwright test cho Workbench (TC-WB-UI-*) bằng màn mẫu offline. Các test đi qua:
  - Tổng quan → module → Màn & nhãn → thêm, sửa, xóa màn;
  - thu nhãn thành công và thu nhãn lỗi;
  - Chế độ & PIN.
- Test chạy trong CI cùng job "typecheck".
- Ảnh chụp từng trang ở 1280 và 1400px, cả hai chế độ, để trong mô tả PR.
- Cập nhật file 08 (hướng dẫn nhập môn) và ảnh của nó theo bố cục mới.

Tiêu chí:

- (a) CI xanh trên PR. Giám sát chỉ tính bằng chứng là CI xanh, không tính lời báo.
- (b) File 08 khớp với giao diện. Giám sát làm lại bài tập 1 trong file 08 theo đúng chữ trong tài liệu.

## 5. Nghiệm thu với người dùng

Kỹ thuật đạt chưa đủ. Sau khi PR xanh, Trinh dùng thử 15 phút với 5 câu hỏi. Không ai hướng dẫn. Đạt khi Trinh tự trả lời được ít nhất 4/5 câu, mỗi câu dưới 1 phút.

1. Module nào chưa sẵn sàng, và vì sao?
2. Quotation đã có những màn nào, mỗi màn bao nhiêu nhãn? Mở xem nhãn của một màn.
3. Thêm một màn mới, thu nhãn, rồi kiểm lại xem có đủ nhãn không.
4. Lần chạy gần nhất của Partner được bao nhiêu Pass/Fail?
5. Đổi mật khẩu một tài khoản test ở đâu?

Câu nào không đạt thì thành gap mới. Buổi pilot 21/12 vẫn chỉ tính là chạy thử, vì Trinh đã biết công cụ.

## 6. Thứ tự làm và tránh xung đột

- Builder làm U.15 ngay, trước S.5. Lý do: giao diện là thứ Trinh và người mới chạm vào hằng ngày.
- Code giao diện đã ở `core/workbench/`, nên U.15 phải tuân thủ luật tách lõi:
  - không chữ FMS trong lõi;
  - tên module và màn lấy từ `projects/<p>/config`;
  - check-core của PR 44 phải xanh.
- Nhánh U.15 tạo từ nhánh PR 44 (S.4). Thứ tự merge: 42 → 43 → 44 → U.15. Trước khi merge, đổi base về main (bài học PR 36).
- Chia 2 PR để dễ duyệt:
  - PR A: U.15.1, U.15.2, U.15.3 (tổng quan, màn & nhãn, tiến độ thu nhãn);
  - PR B: U.15.4, U.15.5, U.15.6 (tách trang cấu hình, ngôn ngữ, test giao diện).
- Ước lượng: 2,5–3,5 ngày. Mốc 19/12 của tách lõi có thể lùi tương ứng. Nếu lùi quá 19/12, builder báo Trinh.

## 7. Cách giám sát

Với mỗi PR, giám sát:

- tự checkout;
- chạy typecheck, unit test, lint, check-core;
- chụp từng trang;
- làm lại tiêu chí (a)/(b)… của từng U.15.x;
- ghi kết quả vào giam-sat.md và Sheet checklist.

Việc chưa tự tay kiểm thì ghi "chưa nghiệm thu".
