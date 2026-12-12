# Hướng dẫn nhập môn QA Workbench (U.13)

Dành cho người làm nghiệp vụ chưa dùng automation bao giờ. Đọc trong khoảng 10 phút, làm bài tập trong khoảng 40 phút. Mục tiêu: tự viết, chạy và đọc kết quả 3 testcase trên màn Partner Search trong 60 phút.

## 1. Một trang: 4 bước

**Trước khi bắt đầu: nhìn menu trái**
Menu trái chia 4 nhóm theo thứ tự làm việc: **1. Thiết lập hệ thống** (1.1 Project … 1.7 Kiểm tra máy), **2. Testcase**, **3. Suite & plan**, **4. Chạy & kết quả**. Nhóm **5. Nâng cao** chỉ hiện khi Lead bật chế độ Nâng cao. Số nhỏ cạnh mục menu là số việc còn cần xử lý ở trang đó. Chân menu luôn ghi project đang mở, môi trường (TEST) và chế độ (Người mới).

Mở Workbench là vào trang **Tổng quan**: thẻ số tổng, việc còn thiếu và nút đi thẳng tới trang cần sửa.

![Trang Tổng quan](hinh-nhap-mon/0-tong-quan.png)

Nếu máy có nhiều project (ví dụ FMS và một project khác), chọn **1.1 Project** ở menu trái, bấm **Mở project này** ở dòng cần mở, rồi bấm **Mở project** trong hộp hỏi lại. Workbench tải lại ở project mới, không cần cài lại. Bài tập dưới đây làm trên project **FMS (Oxen One)**: chân menu phải ghi đúng tên này.

![Trang 1.1 Project](hinh-nhap-mon/0b-chon-project.png)

**Bước 1. Mở Workbench và kiểm tra máy**
Bấm đúp `mo-workbench.bat` trong thư mục dự án. Trình duyệt sẽ mở `http://127.0.0.1:3000/workbench`. Ở menu trái chọn **1.7 Kiểm tra máy**:
- Xanh: dùng được.
- Vàng: nên xem lại.
- Đỏ: phải sửa trước khi chạy. Mỗi dòng đỏ có cột "Cách sửa".

Tài khoản test (tên đăng nhập, mật khẩu) nhập ở **1.4 Môi trường & tài khoản**, bấm **Lưu tài khoản**, rồi quay lại 1.7 bấm **Đăng nhập và lưu phiên** ở dòng vai vừa đổi.

![Trang 1.7 Kiểm tra máy](hinh-nhap-mon/1-kiem-tra-may.png)

**Bước 2. Viết testcase đầu tiên**
1. Ở menu trái chọn **2.1 Testcase theo module**, chọn Module (ví dụ Partner) rồi chọn Chức năng, ví dụ Search. Số trong ngoặc là số testcase đã có.
2. Bấm **+ Testcase mới** ở góc phải đầu trang. Muốn có sẵn khung thì chọn một mẫu trong ô "Tạo từ mẫu…".
3. Điền **Mô tả ngắn (Summary)**, chọn **Loại case (Case)** và **Ưu tiên (Priority)**. Mã testcase tự sinh khi lưu.
4. Ở **Các bước (Test Steps)**, mỗi bước chọn một câu có sẵn rồi chọn tên ô hoặc nút từ danh sách. Dưới mỗi bước có một dòng "Ví dụ". Bấm **+ Thêm bước** để thêm bước.
5. Bấm **Kiểm tra các bước**. Máy báo bước nào sai, sai ở đâu.
6. Bấm **Lưu vào Excel**. Lưu xong, một ô nhỏ màu xanh hiện ở góc trên-phải màn hình, ví dụ "Đã lưu TC-PARTNER-…".

![Viết testcase](hinh-nhap-mon/2-viet-testcase.png)

**Bước 3. Gom testcase vào suite và chạy**
1. Ở menu trái chọn **3.1 Suite**. Mỗi module đã có sẵn suite "Tất cả testcase tự động" (chip **Mặc định**); bấm vào dòng đó rồi bấm **▶ Chạy suite**.
2. Muốn chỉ chạy một phần thì bấm **+ Suite mới** ở góc phải đầu trang, chọn **Module › Submodule**, đặt **Tên suite**, tick bộ lọc (ví dụ Priority P1) hoặc chọn "Chỉ những testcase tôi tick" rồi tick từng testcase. Ô xanh cho biết **bao nhiêu testcase sẽ chạy**.
3. Bấm **Lưu**, rồi **▶ Chạy suite**. Hộp hỏi lại hiện ra: bấm **▶ Chạy** để chạy, **Hủy** (hoặc phím Esc) để thôi.

![Tạo suite theo module](hinh-nhap-mon/3-tao-suite.png)

**Bước 4. Đọc kết quả**
1. Bấm Chạy xong, Workbench tự chuyển sang **4.1 Lượt chạy**, có thanh tiến độ "Đang chạy testcase 5/23".
2. Chạy xong, chọn **4.2 Kết quả & bug nháp**, bấm vào lần chạy. Bảng tổng theo module hiện ra trước, rồi tới từng testcase.
3. Testcase fail mở sẵn khung lỗi gồm: **Nguyên nhân gợi ý**, bước lỗi, màn hình, mong đợi, thực tế, việc nên làm và ảnh chụp màn hình.
4. Nếu là lỗi ứng dụng, bấm **Tạo bug nháp**, sửa lại rồi bấm **Chép bug nháp** và dán vào bug log.

![Trang 4.2 Kết quả & bug nháp](hinh-nhap-mon/4-doc-ket-qua.png)

| Nguyên nhân gợi ý | Nghĩa là | Việc nên làm |
| --- | --- | --- |
| Nghi lỗi ứng dụng | Màn hiện khác mong đợi | Xem ảnh; đúng là sai thì tạo bug nháp |
| Lỗi kịch bản | Bước viết chưa đúng, hoặc nhãn trên màn đã đổi | Sửa bước; nhãn đổi thì nhờ Lead cập nhật nhãn |
| Lỗi môi trường | Không vào được TEST, không đăng nhập được, TEST trả lỗi | Không phải lỗi testcase; thử mở TEST bằng tay, chạy lại sau |
| Thiếu dữ liệu test | Điều kiện trước chưa có | Chuẩn bị dữ liệu rồi chạy lại |
| Lỗi đã biết | Testcase gắn Bug-known, fail như dự kiến | Không cần ghi bug mới |

Xong việc thì chọn **1.6 Đồng bộ GitHub** ở menu trái để gửi lên cho Lead QA duyệt. Máy không bao giờ đẩy thẳng lên main.

## 2. Bảng thuật ngữ

| Từ | Nghĩa |
| --- | --- |
| Module | Nhóm chức năng lớn trên menu FMS, ví dụ Partner, Sales, Billing |
| Submodule | Phần nhỏ trong module, ví dụ Sales › Quotation. Mỗi submodule có một file Excel testcase riêng; module không có submodule (Partner) thì cả module một file |
| Chức năng | Một sheet trong file Excel, ví dụ TC-Search |
| Testcase | Một dòng trong Excel: mã, mô tả, các bước, kết quả mong đợi. Bật "Chạy tự động" thì máy chạy được |
| Bước | Một câu có sẵn, ví dụ "Bấm nút Search". Máy chỉ hiểu các câu trong danh sách |
| Nhãn | Tên ô, nút, cột… đúng như chữ trên màn FMS (bản tiếng Anh). Danh sách nhãn của mỗi màn gọi là catalog |
| Cập nhật nhãn | Máy tự mở màn FMS và ghi lại các nhãn đang có. Chỉ Lead làm, ở chế độ Nâng cao |
| Luồng con | Một chuỗi bước dùng lại nhiều lần, ví dụ "tạo Partner". Trong bước dùng câu "Làm sẵn việc …" |
| Suite | Một nhóm testcase chạy cùng nhau. Suite theo module chọn bằng module và bộ lọc, không cần biết kỹ thuật |
| Bộ kỹ thuật | Suite do người làm automation soạn (E2E, smoke, ma trận trạng thái). Người dùng nghiệp vụ chỉ xem và chạy theo quyền |
| Plan | Một đợt test gồm nhiều suite, có thời gian, tiêu chí đạt và trạng thái (tự chuyển Running/Done khi chạy) |
| Chế độ Người mới / Nâng cao | Người mới (mặc định) chỉ chạy testcase không ghi dữ liệu lên TEST. Nâng cao cần PIN của Lead |
| Thông báo | Lưu / đổi thành công: ô nhỏ hiện góc trên-phải rồi tự tắt sau 3 giây (rê chuột vào để giữ). Lỗi: dòng đỏ ngay dưới chỗ vừa bấm, không tự tắt. Xóa hay chạy: hiện hộp hỏi lại, bấm **Hủy** hoặc phím Esc để thôi |
| Lỗi đã biết (Bug-known) | Testcase viết theo kết quả đúng nhưng đang fail vì bug đã có BugID |

## 3. Bài tập nhập môn: 3 testcase trên Partner Search

Làm trong module **Partner**, chức năng **Search**, ở chế độ Người mới. Mỗi bài: viết testcase, bấm Kiểm tra các bước (không còn lỗi), Lưu, rồi chạy bằng một suite mới chỉ tick 3 testcase này.

1. **BT1.** Mở màn Partner Search, kiểm tra có đủ 5 bộ lọc (Partner Code, Partner Name, Tax Code, Status, Company Type) và 2 nút Search, Create a new Partner.
2. **BT2.** Lọc theo Status = Inactive, bấm Search, kiểm tra bảng chỉ còn Partner có Status là Inactive.
3. **BT3.** Nhập Partner Name là `ZZZ-KHONG-CO-123` (không có thật), bấm Search, kiểm tra bảng không có dòng nào.

Gợi ý: cả 3 bài đều bắt đầu bằng câu "Mở màn hình". Bài 2 và 3 dùng câu "Kiểm tra bảng" với điều kiện có sẵn trong danh sách.

Tự chấm:
- Đạt khi cả 3 testcase lưu được.
- Suite báo "3 testcase sẽ chạy".
- Chạy xong, chị đọc được kết quả của từng testcase. Nếu có testcase fail, chị nói được nguyên nhân gợi ý nghĩa là gì.

## 4. Đáp án

Ghi theo câu chọn trên form. Dòng trong ngoặc là dạng Workbench lưu vào Excel.

**BT1** – Loại case Positive, Ưu tiên P2
1. Mở màn hình "Partner Search" (`Mở | màn hình | Partner Search`)
2. Kiểm tra có các bộ lọc: Partner Code; Partner Name; Tax Code; Status; Company Type (`Kiểm tra | bộ lọc | | Partner Code; Partner Name; Tax Code; Status; Company Type`)
3. Kiểm tra có các nút: Search; Create a new Partner (`Kiểm tra | nút | | Search; Create a new Partner`)

**BT2** – Positive, P2
1. Mở màn hình "Partner Search"
2. Chọn ở "Status" giá trị "Inactive" (`Chọn | dropdown | Status | Inactive`)
3. Bấm nút "Search" (`Bấm | nút | Search`)
4. Kiểm tra bảng "Result": chỉ có các dòng mà Status là "Inactive" (`Kiểm tra | bảng | Result | chỉ có dòng Status là Inactive`)

**BT3** – Negative, P3
1. Mở màn hình "Partner Search"
2. Nhập vào ô "Partner Name" giá trị "ZZZ-KHONG-CO-123" (`Nhập | input text | Partner Name | ZZZ-KHONG-CO-123`)
3. Bấm nút "Search"
4. Kiểm tra bảng "Result": không có dòng dữ liệu nào (`Kiểm tra | bảng | Result | trống`)

Cả 3 đáp án chỉ đọc, chạy được ở chế độ Người mới. Bộ test tự động (TC-WB-D01) kiểm đáp án qua đúng bộ kiểm bước của Workbench (file `workbench/fixtures/onboarding/dap-an-bai-tap.json`).

## 5. Lỗi hay gặp

| Thấy | Làm |
| --- | --- |
| "Bước N: màn X không có nút Y" khi bấm Kiểm tra các bước | Chọn tên từ danh sách thay vì gõ; nếu danh sách không có thì màn chưa được cập nhật nhãn, báo Lead |
| Suite báo "0 testcase sẽ chạy" | Testcase chưa bật Chạy tự động, hoặc có bước lưu dữ liệu (Người mới không chạy). Tick "Hiện cả testcase không chạy" để xem lý do |
| Kết quả có dải đỏ "Lỗi môi trường" | Không phải lỗi testcase: vào 1.7 Kiểm tra máy, thử mở TEST bằng tay |
| Chân menu ghi project khác FMS (Oxen One) | Vào 1.1 Project, bấm Mở project này ở dòng FMS |
| Bấm Lưu mà không thấy ô xanh góc trên-phải, chỉ thấy dòng đỏ | Đọc dòng đỏ ngay dưới nút vừa bấm: đó là lý do chưa lưu được |
| Không chọn được chế độ Nâng cao | Cần PIN của Lead QA |
