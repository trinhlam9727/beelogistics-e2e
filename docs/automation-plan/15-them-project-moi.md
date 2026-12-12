# Thêm một project mới vào QA Workbench (S.7.2, dành cho Lead QA)

Tài liệu này dành cho Lead QA. Nó hướng dẫn đưa một hệ thống mới (ví dụ phần mềm kế toán) vào kiểm thử tự động mà không phải sửa mã. Làm hết các bước mất khoảng 30 phút, chưa tính thời gian viết testcase. Hình trong tài liệu chụp trên Workbench thật, với project mẫu "Demo 2". Q-GATE D4–D10 (tạo, thiết lập, chạy) và P1–P4 (gửi lên GitHub, máy FMS lấy bản mới) đi đúng các bước này trên Ubuntu và Windows.

## 1. Lõi là gì, project là gì

QA Workbench có hai phần:

| | **Lõi** (`core/`, gói `@qa/core`) | **Project** (`projects/<mã>/`) |
| --- | --- | --- |
| Là gì | Bộ máy dùng chung cho mọi hệ thống: Workbench, bộ chạy test, các câu viết bước, bộ thu nhãn, đăng nhập, báo cáo | Mọi thứ riêng của một hệ thống: địa chỉ web, vai đăng nhập, module, màn, nhãn, testcase, suite, plan |
| Ai sửa | Người làm automation, qua PR có version và CHANGELOG | Lead QA và QA, ngay trên Workbench |
| Có mã không | Có (TypeScript) | Không. Chỉ có file cấu hình (JSON) và file testcase (Excel) |
| Ví dụ | `core/workbench/`, `core/runner/`, `core/pages/` | `projects/fms/` (FMS Oxen One), `projects/demo/` (web mẫu trên máy) |

Một project gồm các file:

| File trong `projects/<mã>/` | Nội dung | Sửa ở đâu trên Workbench |
| --- | --- | --- |
| `project.json` | Tên, môi trường và địa chỉ web, vai đăng nhập, cách đăng nhập | Tạo ở 1.1; địa chỉ chỉnh ở 1.4 |
| `config/modules.json` | Cây Module › Submodule | 1.2 Module & Submodule |
| `config/harvest.json`, `config/labels.json` | Danh sách màn (tên, đường dẫn) và nhãn đã thu | 1.3 Màn & nhãn |
| `specs/modules/*.xlsx` | Testcase, mỗi submodule một file Excel | 2.1 Testcase theo module |
| `qa/suites.json`, `qa/plans.json` | Suite và plan | 3.1 Suite, 3.2 Plan |
| `config/.env.<môi trường>`, `.auth/`, `.runner/`, `results/` | Mật khẩu, phiên đăng nhập, PIN, kết quả chạy | Chỉ nằm trên máy, không lên GitHub |

Vì vậy, một hệ thống mới chỉ cần một thư mục project mới, không cần sửa lõi. Mỗi project giữ riêng testcase, kết quả, môi trường, tài khoản, chế độ và PIN. Đổi qua lại giữa các project không làm mất gì.

## 2. Chuẩn bị

- Chế độ **Nâng cao** trên project đang mở. Chỉ Nâng cao mới có nút "+ Tạo project mới".
- Địa chỉ web môi trường test của hệ thống mới, ví dụ `https://ketoan-test.congty.vn`.
- Một tài khoản test của hệ thống đó. Mật khẩu chỉ gõ trên Workbench, không gửi qua chat hay email.
- Trang đăng nhập của hệ thống: đường dẫn (ví dụ `/login`), chữ trên ô tên đăng nhập, ô mật khẩu và nút đăng nhập. Mở trang đó bằng trình duyệt và đọc đúng chữ trên màn.

## 3. Các bước

**Bước 1. Tạo project (trang 1.1 Project)**
1. Chọn **1.1 Project** ở menu trái, bấm **+ Tạo project mới** (góc phải đầu trang).
2. Điền **Tên hiển thị** (ví dụ "Kế toán"). **Mã project** tự gợi ý từ tên: chữ thường không dấu, số, gạch ngang. Mã thành tên thư mục `projects/<mã>` và không đổi được về sau.
3. Điền **Địa chỉ web môi trường test**.
4. Mở dòng **Trang đăng nhập** rồi điền 4 ô theo đúng chữ trên trang đăng nhập của hệ thống. Ô để trống thì dùng mặc định: `/login`, ô "Username", ô "Password", nút "Sign in".
5. Bấm **Tạo project**. Ô xanh góc trên-phải báo đã tạo, và dòng project mới hiện trong bảng.

![Tạo project mới ở trang 1.1](hinh-project-moi/a-tao-project.png)

**Bước 2. Mở project mới**
1. Ở dòng project mới, bấm **Mở project này**.
2. Hộp hỏi lại hiện ra: bấm **Mở project**. Bấm **Hủy** hoặc phím Esc nếu muốn thôi.
3. Workbench tải lại, vào trang Tổng quan của project mới. Chân menu ghi tên project mới. Không cần tắt hay cài lại Workbench. Lần mở Workbench sau sẽ vào project này. Muốn quay về FMS thì làm lại bước 2 ở dòng FMS.

![Hộp hỏi lại khi mở project](hinh-project-moi/b-mo-project.png)

![Tổng quan của project mới](hinh-project-moi/c-tong-quan.png)

Project mới bắt đầu ở chế độ **Người mới**, chưa có PIN, vì mỗi project có PIN riêng. Khung "Việc nên làm tiếp" chỉ đường cho các bước sau.

**Bước 3. Module (trang 1.2 Module & Submodule)**
Project mới có sẵn một module mẫu tên "Module đầu tiên". Sau khi bật Nâng cao ở bước 5, quay lại trang này để đổi tên module mẫu (ví dụ "Hóa đơn"), thêm module hoặc submodule và sắp thứ tự. Đổi tên chỉ đổi tên hiển thị, mã module giữ nguyên. Chỉ xóa được module còn trống.

![Trang 1.2 Module & Submodule](hinh-project-moi/k-module.png)

**Bước 4. Tài khoản test (trang 1.4 Môi trường & tài khoản, rồi 1.7 Kiểm tra máy)**
1. Chọn **1.4 Môi trường & tài khoản**. Ở khung **Tài khoản**, điền tên đăng nhập và mật khẩu của vai "Người dùng", rồi bấm **Lưu tài khoản**. Ô "Địa chỉ môi trường test" để trống thì dùng địa chỉ đã nhập ở bước 1.
2. Chọn **1.7 Kiểm tra máy**. Ở dòng "Tài khoản Người dùng", bấm **Đăng nhập và lưu phiên**. Khi thấy "Đã đăng nhập vai Người dùng" là xong. Nếu báo không đăng nhập được, xem lại mật khẩu, rồi xem lại 4 ô trang đăng nhập ở bước 1. Hai cách sửa 4 ô đó: nhờ người làm automation sửa `project.json`, hoặc tạo lại project với mã khác.

![Trang 1.4: điền tài khoản](hinh-project-moi/d-tai-khoan.png)

![Trang 1.7: đăng nhập bằng nút](hinh-project-moi/e-dang-nhap.png)

**Bước 5. Đặt PIN và bật Nâng cao (trang 1.5 Chế độ & PIN)**
Đặt PIN Lead QA cho project này (gõ hai lần, ghi tên người đặt), rồi chọn chế độ **Nâng cao** và nhập PIN. PIN này chỉ dùng cho project này. PIN của FMS không đổi.

![Trang 1.5: đặt PIN, bật Nâng cao](hinh-project-moi/f-pin.png)

**Bước 6. Màn và nhãn (trang 1.3 Màn & nhãn)**
1. Chọn module, bấm **+ Thêm màn** (góc phải đầu trang). Điền tên màn (ví dụ "Customer List") và đường dẫn tính từ địa chỉ web (ví dụ `/customers`). Ở ô **Loại màn**, chọn đúng kiểu trang: trang tìm kiếm (bộ lọc + bảng), trang chi tiết (có tab, trường), biểu mẫu tạo/sửa, hoặc trang thường. Loại màn giúp Workbench thu nhãn đúng chỗ. Rồi bấm **Lưu màn**.
2. Tick các màn vừa thêm, bấm **Thu nhãn N màn đã chọn**. Bộ thu nhãn mở từng màn trên môi trường test, ghi lại tên ô, nút, cột. Nó chỉ đọc, không lưu dữ liệu gì trên môi trường test.
3. Xong thì mỗi màn có dòng 🟢 kèm số nhãn, cột Trạng thái là "Đã thu". Bấm tên màn để xem nhãn.

![Thêm màn](hinh-project-moi/g-them-man.png)

![Thu nhãn xong](hinh-project-moi/h-thu-nhan.png)

**Bước 7. Testcase, suite, chạy**
Từ đây làm giống FMS, theo [hướng dẫn nhập môn](08-huong-dan-nhap-mon.md) bước 2 đến 4:
1. **2.1 Testcase theo module**: chọn module, bấm **+ Chức năng** để thêm chức năng (một sheet trong Excel), rồi **+ Testcase mới**, viết các bước bằng câu, **Kiểm tra các bước**, **Lưu vào Excel**.
2. **3.1 Suite**: **+ Suite mới**, chọn Module › Submodule, đặt tên, **Lưu**, rồi **▶ Chạy suite** và **▶ Chạy**.
3. **4.2 Kết quả & bug nháp**: testcase fail có câu lỗi, bước lỗi, màn hình và ảnh chụp.

![Viết testcase trên project mới](hinh-project-moi/i-testcase.png)

![Gom suite](hinh-project-moi/j-suite.png)

![Kết quả lần chạy đầu](hinh-project-moi/l-ket-qua.png)

**Bước 8. Gửi project mới lên GitHub (trang 1.6 Đồng bộ GitHub)**
Project mới chỉ có trên máy này cho tới khi được gửi lên. Trong lúc đó, trang 1.6 của project khác (ví dụ FMS) ghi "Project "<mã>" có N file mới hoặc đã sửa trên máy". Dòng này chỉ để nhắc. FMS vẫn bấm "Lấy bản mới nhất" bình thường.

![Trang 1.6 của FMS nhắc project mới chưa gửi](hinh-project-moi/m-dong-bo-fms.png)

1. Đang mở project mới (chân menu ghi tên project mới), chọn **1.6 Đồng bộ GitHub**. Khung trạng thái liệt kê các file sẽ gửi: `project.json`, `README.md`, `config/.env.example`, module, màn, nhãn, testcase, suite.
2. Ghi ngắn vào ô **Bạn đã thay đổi gì** (ví dụ "Thêm project Kế toán"), ghi **Tên bạn**, rồi bấm **⬆ Đồng bộ lên**.
3. Thấy "Xong." là đã gửi lên một **bản gửi duyệt** riêng (nhánh `wb/…`), không ghi thẳng vào bản chính. Khung trạng thái ghi "chờ Lead QA gộp". Người làm automation (hoặc Lead) mở link, duyệt và gộp trên GitHub.
4. Gộp xong, bấm **⬇ Lấy bản mới nhất** để máy về bản chính. Các máy khác bấm "Lấy bản mới nhất" là có project mới.

Mật khẩu, phiên đăng nhập và PIN không bao giờ được gửi. Workbench luôn chặn các file `.env` (trừ `.env.example`), `.auth`, `.runner`. Nếu `config/.env.example` lỡ có giá trị thật ở biến tài khoản hay mật khẩu, Workbench chặn cả lượt gửi và báo tên biến. Xóa giá trị trong file đó rồi gửi lại.

![Trước khi bấm Đồng bộ lên](hinh-project-moi/n-dong-bo-len.png)

![Đã gửi, chờ Lead QA gộp](hinh-project-moi/o-dong-bo-xong.png)

## 4. Kiểm lại sau khi làm xong

| Kiểm | Thấy gì là đạt |
| --- | --- |
| Chân menu | Tên project mới, môi trường đúng |
| Tổng quan | Module có màn đã thu nhãn, có testcase tự động; sau lần chạy đầu có số Đạt/Fail |
| 1.7 Kiểm tra máy | Không có dòng đỏ |
| Quay về FMS (1.1 → Mở project này ở dòng FMS) | FMS còn nguyên testcase, kết quả, chế độ và PIN |
| Thư mục `core/` | Không đổi (Q-GATE D10 kiểm điều này trên mỗi PR) |

## 5. Lỗi hay gặp

| Thấy | Làm |
| --- | --- |
| Không thấy nút "+ Tạo project mới" | Đang ở chế độ Người mới. Bật Nâng cao bằng PIN ở 1.5 |
| "Mã project đã có" khi Tạo project | Đặt mã khác. Mỗi mã là một thư mục riêng |
| Nút "Mở project này" bị khóa, dòng ghi "Cấu hình còn lỗi" | `project.json` của project đó sai. Đọc lý do trên dòng, nhờ người làm automation sửa |
| Không đổi được project, có câu báo đang chạy | Đang chạy test, đang đăng nhập hoặc đang thu nhãn. Chờ xong rồi đổi |
| Đăng nhập báo "không thành công" | Kiểm mật khẩu ở 1.4, rồi kiểm 4 ô trang đăng nhập (bước 1) có đúng chữ trên màn không |
| Thu nhãn màn báo lỗi | Xem câu lỗi trên dòng màn. Thường là đường dẫn sai: bấm **Sửa** ở dòng màn để sửa đường dẫn |
| Đồng bộ lên báo ".env.example đang có giá trị thật ở …" | Mở `projects/<mã>/config/.env.example`, xóa giá trị sau dấu `=` của các biến được nêu (mật khẩu điền ở trang 1.4), bấm Đồng bộ lên lại |
| Đồng bộ lên báo lỗi mạng hoặc quyền | Máy chưa đăng nhập GitHub. Xem trang 1.7 Kiểm tra máy, dòng Git; vẫn lỗi thì nhờ người làm automation gửi giúp thư mục `projects/<mã>` |
