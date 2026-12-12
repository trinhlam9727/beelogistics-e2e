# Điều chỉnh QA Workbench: lấy người dùng nghiệp vụ làm trọng tâm

Lập 08/12/2026 01:30, gom từ trao đổi giữa Trinh và Claude đêm 07–08/12. Trinh duyệt các quyết định Q1–Q9 ngày 08/12 01:26; chưa có dòng code nào được sửa theo file này.

## 1. Mục tiêu

Một QA/QC thuần nghiệp vụ, không có kiến thức IT và chưa từng làm test automation, tự làm được bốn việc trên Workbench mà không cần gõ lệnh hay sửa file:

1. Viết testcase tự động cho module mình phụ trách.
2. Gom testcase thành test suite và test plan.
3. Bấm chạy.
4. Đọc kết quả và biết bước tiếp theo (ghi bug, sửa testcase, hay báo Lead).

Tiêu chí đo: một QA mới, sau 30 phút đọc hướng dẫn, tự viết 3 testcase, gom thành suite, chạy và đọc kết quả trong 60 phút mà không cần hỏi ai.

## 2. Đánh giá hiện trạng với người mới

Kết luận: hiện tại thì chưa. Một QA mới chưa tự cấu hình và dùng được Workbench, vì còn 6 chỗ đòi kiến thức kỹ thuật. Sửa 4 nhóm đầu thì họ tự viết, chạy và đọc kết quả được cho loại testcase kiểm giao diện và chỉ đọc. Luồng E2E nhiều bước, công thức tính kỳ vọng và keyword mới vẫn cần người biết automation.

| # | Chỗ đang khó với người mới | Cần điều chỉnh | Ước lượng ban đầu | Việc tương ứng (mục 9) |
| --- | --- | --- | --- | --- |
| 1 | Cài đặt: tự cài Node, chạy lệnh terminal, tạo file `.env`, đăng nhập sẵn cho từng vai | `cai-dat.bat` và `mo-workbench.bat` bấm đúp là chạy. Trang "Kiểm tra máy" báo xanh/đỏ từng mục (Node, trình duyệt, tài khoản, vào được TEST) kèm cách sửa | 1 ngày | U.3 |
| 2 | Tạo suite phải biết đường dẫn file spec, tag, regex, tên project Playwright | Chọn testcase bằng cách tick từ danh sách (lọc theo module, submodule, ưu tiên). Các ô kỹ thuật gom vào mục "Nâng cao" đóng sẵn | 1 ngày | U.9, U.10 |
| 3 | Viết bước keyword phải nhớ cú pháp và tên nhãn; catalog mới có 16 màn, muốn thêm phải chạy lệnh | Mẫu testcase dựng sẵn, nút "Nhân bản testcase", ô Tên chỉ cho chọn từ danh sách, ví dụ cạnh từng hành động, nút "Cập nhật nhãn màn hình" trên giao diện | 2 ngày | U.6, U.7, U.8 |
| 4 | Kết quả hiện lỗi thô của Playwright bằng tiếng Anh, không có ảnh | Dịch lỗi thành câu dễ hiểu ("Không thấy nút Save trên màn Quotation"), hiện ảnh chụp lúc fail, gợi ý phân loại (lỗi ứng dụng, lỗi kịch bản, lỗi môi trường), nút tạo bug nháp | 1,5 ngày | U.11 |
| 5 | Lưu xong phải tự `git pull`, commit, push; sai là ghi đè main như đêm 08/12 | Nút "Đồng bộ" tự pull trước, commit và đẩy lên nhánh riêng. Bật bảo vệ nhánh main trên GitHub, chỉ nhận qua PR | 1 ngày | U.4 |
| 6 | Có thể chạy nhầm bước không đảo ngược hoặc sửa hỏng file testcase gốc | Chế độ "người mới": chỉ chạy được suite chỉ đọc, chỉ ghi vào `specs/modules/`, file gốc chỉ xem | 0,5 ngày | U.5 |

Ngoài code còn cần hai việc:

- **Tài liệu nhập môn:** hướng dẫn 1 trang có hình, bảng thuật ngữ (suite, plan, keyword, catalog), và bài tập viết 3 testcase đầu tiên trên màn Partner (U.13).
- **Phân vai rõ:** người mới viết testcase, chạy và đọc kết quả. Trinh hoặc Claude giữ catalog, luồng con (`flows.json`), keyword mới và các suite E2E (mục 5).

Ước lượng ban đầu cho 6 nhóm này là khoảng 7 ngày công. Sau khi Trinh chốt thêm hướng Module › Submodule, bộ 16 cột và bước bằng câu tiếng Việt, phạm vi rộng hơn nên tổng ở mục 9 là khoảng 13 ngày. Thứ tự ưu tiên giữ nguyên: nhóm 1, 5 và 6 làm trước, vì đó là những chỗ người mới dễ làm hỏng thứ khác nhất; nhóm 2, 3, 4 làm tiếp theo từng đợt.

## 3. Nguyên tắc

- **Không đổi kiến trúc.** Runner keyword, catalog nhãn, file Excel trong git và `results.json` giữ nguyên. Chỉ thêm lớp Module › Submodule ở trên và đổi cách Workbench trình bày.
- **Người dùng chỉ thấy khái niệm nghiệp vụ:** module, màn hình, ô nhập, nút, testcase, kết quả. Các khái niệm kỹ thuật (file spec, tag, regex, project Playwright, biến môi trường, git) được hệ thống tự lo hoặc gom vào mục "Nâng cao" chỉ Lead mở.
- **An toàn mặc định.** Người mới không chạy được bước không đảo ngược và không ghi đè được file gốc hay nhánh main.
- **Excel vẫn là nguồn chính** của testcase, đúng bộ cột Trinh đang dùng, để người review mở bằng Excel như cũ.

## 4. Quyết định đã chốt và còn chờ

| # | Nội dung | Tình trạng |
| --- | --- | --- |
| Q1 | Testcase, suite, plan phân theo module; chọn module thì chỉ hiện nhãn và màn hình của module đó | Trinh chốt 08/12 |
| Q2 | Module chia theo cách của Trinh, có submodule (ví dụ Inquiry và Quotation tách riêng) | Trinh chốt 08/12 |
| Q3 | Cấu trúc testcase là bộ 16 cột chuẩn: TestcaseID, Function, Coverage Category, Case, Summary, Role, Severity, Priority, Requirement Ref, Precondition, Test Steps, Input Data, Expected Results, Status, Note, BugID | Trinh chốt 08/12 |
| Q4 | Giữ cột STT ở đầu file Excel, hệ thống tự đánh số, form không hiện | Trinh chốt 08/12 01:26 (theo đề xuất của Claude) |
| Q5 | Mỗi submodule một file Excel riêng (Sales có 3 file: Lead, Inquiry, Quotation). Module không có submodule thì một file (Partner chỉ có một file Partner). Trong file, mỗi chức năng (Function) một sheet | Trinh chốt 08/12 01:19 |
| Q6 | Danh sách Module › Submodule ở mục 6: 12 module, 30 file Excel | Trinh chốt 08/12 01:26 (theo đề xuất của Claude) |
| Q7 | Thứ tự module: Partner (thí điểm) → Sales › Quotation, Inquiry → Billing › Receipt, Invoice → Booking, Shipment, Freight → Document, Rate & Cost, còn lại | Trinh chốt 08/12 01:26 (theo đề xuất của Claude) |
| Q8 | Thí điểm từ 21/12 với một QA chưa từng làm automation, đang phụ trách Partner hoặc Sales; trước đó Trinh thử từng đợt. Tên người thí điểm: chờ Trinh chọn | Trinh chốt 08/12 01:26 (theo đề xuất của Claude); còn thiếu tên |
| Q9 | Giữ mốc 09/01. Lùi sau 09/01: Tariff (việc 3.5); dashboard (việc 4.3) chỉ giữ bản hiện có; Đợt A chỉ làm Quotation và Inquiry (120 TC), 20 TC còn lại để QA mới viết qua Workbench. Giữ trước 09/01: Billing (GĐ3), chạy đêm (GĐ4), U.1–U.14 | Trinh chốt 08/12 01:26 (theo đề xuất của Claude) |

## 5. Phân vai

| Vai | Làm gì | Không phải làm |
| --- | --- | --- |
| QA nghiệp vụ (người dùng chính) | Viết và sửa testcase của module mình, gom suite, chạy suite chỉ đọc, đọc kết quả, tạo bug nháp | Cài đặt, git, catalog, keyword, luồng E2E |
| Lead QA (Trinh) | Duyệt testcase, quản lý danh sách module, tạo plan, chạy suite có tạo dữ liệu, bật bước không đảo ngược khi cần, merge PR | Viết code |
| Automation (Claude) | Thu thập catalog cho từng module, viết luồng con và keyword mới, các suite E2E, sửa Workbench | |

## 6. Mô hình Module › Submodule

**Khai báo ở một chỗ:** file mới `config/modules.json`. Mỗi module có tên hiển thị, mã viết tắt, vai đăng nhập mặc định và danh sách submodule. Mỗi submodule có tên, mã, file Excel riêng và danh sách màn hình trong catalog. Module không có submodule (ví dụ Partner) thì tự nó có một file và danh sách màn hình. Trong mỗi file, mỗi chức năng (Function) là một sheet.

Ví dụ một module:

```json
{
  "id": "SALES", "name": "Sales", "role": "sale01",
  "submodules": [
    { "id": "LEAD", "name": "Lead", "file": "specs/modules/Sales/Lead.xlsx", "screens": ["Lead Search", "Lead Create"] },
    { "id": "INQ", "name": "Inquiry", "file": "specs/modules/Sales/Inquiry.xlsx", "screens": ["Inquiry Search", "Inquiry Create", "Inquiry Detail"] },
    { "id": "QUO", "name": "Quotation", "file": "specs/modules/Sales/Quotation.xlsx", "screens": ["Quotation Search", "Quotation Create", "Quotation Detail"] }
  ]
}
```

Module không có submodule:

```json
{ "id": "PARTNER", "name": "Partner", "role": "operator01", "file": "specs/modules/Partner.xlsx",
  "screens": ["Partner Search", "Partner Create", "Partner Edit", "Partner Detail"] }
```

**Màn hình thuộc submodule nào:** gợi ý tự động từ đường menu đã có trong catalog (ví dụ "Billing & Accounting › Invoicing › Create AR Invoice"), Lead sửa lại trong `modules.json` nếu cần. Màn dùng chung (Dashboard, đăng nhập) thuộc nhóm "Dùng chung", module nào cũng thấy.

**Mã testcase tự sinh:** `TC-<mã module>-<mã submodule>-<số 3 chữ số>`, ví dụ `TC-SALES-QUO-014`; module không có submodule thì `TC-<mã module>-<số>`. Testcase cũ giữ nguyên mã (ví dụ `TC-PRS-UI-001`), không đổi để khỏi lệch với kết quả và bug log đã có.

**Danh sách** (Trinh chốt 08/12 01:26; 12 module, 30 file Excel):

| Module | Submodule | Catalog hiện có |
| --- | --- | --- |
| Partner | (không có submodule, một file Partner; Search, Create/Edit, Change Status là các sheet chức năng) | Đủ 4 màn |
| Sales | Lead, Inquiry, Quotation | Chưa có |
| Rate & Cost | Tariff, Rate & Cost, Commission | Tariff 3 màn, Cost Search |
| Booking | Order, Booking Confirmation (gồm Split/Merge), Carrier Booking | Chưa có |
| Shipment | (không có submodule; Task, Event là sheet chức năng) | Chưa có |
| Freight | Freight Job, Consol, Consol Schedule, LCL Consol Batch | Chưa có |
| Service Job | (không có submodule) | Chưa có |
| Document | Workspace, Pending Approval, Unlock Request, Transfer Ownership | 2 màn |
| Billing | AR/AP (gồm Summary), SOA, Invoice (AR, AP, VAT), Receipt, Payment Request | 4 màn (mới ở mức danh sách) |
| Approval | (không có submodule) | Chưa có |
| System Admin | User/Role/Permission, Sales Config, Document Config | 1 màn |
| Dashboard | (không có submodule; Activity là sheet chức năng) | 1 màn |

Catalog mới có 16 trên khoảng 117 màn. Module chưa có catalog thì người dùng chưa viết testcase được, nên Workbench phải hiện rõ trạng thái này (mục 7.3) và việc thu thập catalog đi trước từng module.

## 7. Điều chỉnh từng phần

### 7.1 Cài đặt và khởi động

| Hiện tại | Sau điều chỉnh |
| --- | --- |
| Tự cài Node, gõ `npm ci`, `npx playwright install`, tạo `config/.env.test`, chạy lệnh đăng nhập cho từng vai | Bấm đúp `cai-dat.bat` một lần, sau đó bấm đúp `mo-workbench.bat` mỗi ngày |
| Lỗi môi trường chỉ lộ khi chạy test, bằng tiếng Anh | Trang "Kiểm tra máy" trong Workbench: từng dòng xanh/đỏ cho Node, trình duyệt, file cấu hình, vào được TEST, đăng nhập được từng vai; dòng đỏ kèm cách sửa |
| Mật khẩu nằm trong file `.env` người dùng tự tạo | Lead điền một lần qua form trên trang Kiểm tra máy; file vẫn nằm ngoài git |

### 7.2 Viết testcase

| Hiện tại | Sau điều chỉnh |
| --- | --- |
| Chọn file Excel và sheet theo đường dẫn | Chọn Module, rồi Submodule (nếu có), rồi chức năng |
| Gõ mã testcase theo quy ước | Mã tự sinh, người dùng không gõ |
| Form 17 ô, có ô kỹ thuật | Form đúng 16 cột chuẩn; Case, Severity, Priority, Role là danh sách chọn |
| Thẻ `[Auto: Yes \| Bug-known]` trong cột Note | Công tắc "Chạy tự động" và ô tick "Lỗi đã biết" (kèm BugID); hệ thống tự ghi thẻ vào Note |
| Test Steps theo cú pháp `Hành động \| Component \| Tên \| Dữ liệu` | Mỗi bước là một câu tiếng Việt dựng bằng cách chọn (bảng dưới); hệ thống tự ghi cú pháp xuống Excel |
| Ô Tên cho gõ tự do, gợi ý toàn bộ catalog | Chỉ chọn từ danh sách nhãn của màn đang đứng, trong module đã chọn |
| Bắt đầu từ form trắng | Mẫu dựng sẵn và nút "Nhân bản testcase" |
| Lỗi báo theo thuật ngữ runner | Lỗi báo ngay tại bước, bằng câu thường ("Bước 3: màn Quotation Search không có nút 'Export'") |

**Câu bước cho người dùng** (bên dưới vẫn là 9 hành động của runner, không thêm keyword):

| Người dùng chọn | Ghi xuống Excel |
| --- | --- |
| Mở màn hình [màn] | `Mở \| màn hình \| <màn>` |
| Nhập vào ô [ô] giá trị [giá trị] | `Nhập \| input text \| <ô> \| <giá trị>` (loại ô lấy từ catalog) |
| Chọn ở [danh sách] giá trị [giá trị] | `Chọn \| dropdown \| <danh sách> \| <giá trị>` |
| Tick / Bỏ tick [ô chọn] | `Tick \| checkbox \| <ô>` |
| Bấm nút / tab / liên kết [tên] | `Bấm \| nút \| <tên>` |
| Kiểm tra thấy chữ [nội dung] ở [vị trí] | `Kiểm tra \| hiển thị \| <vị trí> \| <nội dung>` |
| Kiểm tra bảng có các cột [danh sách cột] | `Kiểm tra \| cột \| \| <cột 1; cột 2>` |
| Kiểm tra có các nút [danh sách nút] | `Kiểm tra \| nút \| \| <nút 1; nút 2>` |
| Kiểm tra nút [tên] bấm được / không bấm được | `Kiểm tra \| nút khả dụng \| <tên> \| có/không` |
| Làm sẵn việc [luồng con] với [tham số] | `Gọi \| luồng \| <luồng> \| <tham số>` |

**Mẫu testcase dựng sẵn** (chọn mẫu, điền chỗ trống): mở màn và kiểm tra cột, bộ lọc, nút; tìm kiếm theo một điều kiện và kiểm tra kết quả; mở chi tiết một bản ghi và kiểm tra trường; kiểm tra thông báo khi bỏ trống ô bắt buộc; kiểm tra nút theo trạng thái bản ghi.

### 7.3 Catalog nhãn theo module

| Hiện tại | Sau điều chỉnh |
| --- | --- |
| Thu thập nhãn bằng lệnh `npm run labels:harvest` | Nút "Cập nhật nhãn màn hình" theo từng submodule (chỉ Lead và Automation thấy) |
| Không biết module nào đã sẵn sàng | Mỗi submodule hiện trạng thái: Sẵn sàng (đủ nhãn), Thiếu nhãn (kèm tên màn thiếu), Chưa thu thập |
| Nhãn đổi trên app thì testcase fail khó hiểu | Sau khi cập nhật nhãn, Workbench liệt kê testcase bị ảnh hưởng để sửa |

### 7.4 Test suite

| Hiện tại | Sau điều chỉnh |
| --- | --- |
| Nhập file spec, tag, mã TC, regex, project | Chọn Module (và Submodule), rồi tick testcase, hoặc lọc theo Priority, Case, Role |
| Phải tự tạo suite cho từng file Excel | Mỗi module và mỗi submodule có sẵn suite mặc định "Tất cả testcase tự động". Runner đọc một file mỗi lượt, nên suite của module nhiều submodule được Workbench tự chạy lần lượt từng file rồi gộp kết quả; người dùng chỉ thấy một lượt chạy |
| Không thấy suite chứa bao nhiêu testcase | Hiện số testcase và danh sách ngay trên form, không cần bấm "Xem test" |
| Suite E2E, smoke, ma trận trạng thái nằm chung | Xếp vào nhóm "Bộ kỹ thuật", người dùng nghiệp vụ chỉ xem và chạy theo quyền |

Các ô kỹ thuật cũ vẫn còn trong mục "Nâng cao", đóng sẵn, để không mất khả năng hiện có.

### 7.5 Test plan

| Hiện tại | Sau điều chỉnh |
| --- | --- |
| Tick suite theo mã | Chọn module hoặc suite; hiện tổng số testcase theo module |
| Chạy xong không có số tổng của plan | Bảng tổng theo plan: mỗi module bao nhiêu pass, fail, bỏ qua |
| Trạng thái plan sửa tay | Tự chuyển Running khi chạy, Done khi xong; Lead vẫn sửa tay được |

### 7.6 Chạy và đọc kết quả

| Hiện tại | Sau điều chỉnh |
| --- | --- |
| Log Playwright thô | Thanh tiến độ "đang chạy testcase 5/23", log thô nằm trong mục mở rộng |
| Lỗi tiếng Anh của Playwright | Câu dễ hiểu: bước nào, trên màn nào, mong đợi gì, thực tế gì |
| Không có ảnh | Ảnh chụp màn hình lúc fail hiện ngay cạnh testcase |
| Người dùng tự đoán nguyên nhân | Gợi ý phân loại: lỗi ứng dụng, lỗi kịch bản (nhãn không khớp catalog), lỗi môi trường (không đăng nhập được, TEST lỗi) |
| Ghi bug bằng tay | Nút "Tạo bug nháp": điền sẵn mã testcase, bước, ảnh, mong đợi và thực tế, để người dùng chép sang bug log |
| Kết quả theo lần chạy | Kết quả theo module và submodule trước, rồi mới tới testcase; `results.json` ghi thêm module, submodule, suite, plan |

### 7.7 Lưu và đồng bộ

| Hiện tại | Sau điều chỉnh |
| --- | --- |
| Lưu xong phải tự `git pull`, commit, push; đêm 08/12 một lần push từ bản cũ đã ghi đè main | Nút "Đồng bộ": tự lấy bản mới trước, rồi đẩy thay đổi lên một nhánh riêng và mở PR; không bao giờ đẩy thẳng main |
| Main nhận push trực tiếp | Bật bảo vệ nhánh main trên GitHub (chỉ nhận qua PR) |
| Khi mở Workbench không biết máy đang ở bản cũ | Lúc khởi động, Workbench báo "máy đang chậm N thay đổi so với main" và có nút cập nhật |

### 7.8 Chế độ người mới

- Mặc định bật. Chỉ chạy được suite chỉ đọc; suite có tạo dữ liệu hoặc bước không đảo ngược hiện khóa, cần Lead.
- Chỉ ghi được vào file trong `specs/modules/`; file gốc trong `specs/` và `docs/Testcase` chỉ xem.
- Thêm chặn `ALLOW_IRREVERSIBLE` cho bước Issue AR Invoice (điểm K12 của bản đề xuất 08/12).
- Lead tắt chế độ này bằng một công tắc trên trang Kiểm tra máy.

### 7.9 Tài liệu

- Hướng dẫn 1 trang có hình: mở Workbench, viết testcase đầu tiên, chạy, đọc kết quả.
- Bảng thuật ngữ: module, submodule, testcase, suite, plan, nhãn, luồng con.
- Bài tập nhập môn: 3 testcase trên Partner Search (có đáp án).
- Trợ giúp ngay trên form: mỗi loại bước có một ví dụ.

## 8. Chuyển dữ liệu đang có

| Đang có | Chuyển thành |
| --- | --- |
| `specs/TestCase Partner - updated2.xlsx` (3 sheet, 152 TC, 53 tự động) | Module Partner, một file, 3 sheet chức năng; giữ nguyên mã TC |
| `specs/Tariff-P2-Keyword.xlsx` (8 TC) | File của submodule Rate & Cost › Tariff |
| `specs/P2-Doc-Rate-Admin-Keyword.xlsx` (4 TC) | Tách vào file của từng submodule: Document › Workspace, Document › Pending Approval, Rate & Cost › Rate & Cost, System Admin › Sales Config |
| Hai script `tariff:export`, `p2:export` sinh lại hai file trên | Bỏ khỏi CI sau khi chuyển; file module là nguồn chính |
| `specs/partner-search/…updated.xlsx`, `…updated-v2.xlsx` (43 mã trùng) | Chuyển vào `specs/_archive` |
| 140 TC Đợt A | Viết thẳng vào file submodule tương ứng, không qua `specs/workbench/` |
| 4 suite hiện có (smoke E2E, smoke menu, E2E động, ma trận trạng thái) | Giữ nguyên, xếp vào nhóm "Bộ kỹ thuật" |

Việc chuyển này cũng xử lý luôn các điểm lệch K1, K2, K3, K4, K7, K9, K10, K11 của bản đề xuất 08/12.

## 9. Danh sách công việc

Ngày công là ước lượng theo cách tính của kế hoạch gốc. Thực tế phần code đi nhanh hơn nhiều (Workbench phần 2 và 3 ước 5,5 ngày, làm xong trong một buổi tối); chỗ chậm là các việc cần máy Trinh và môi trường TEST: nghiệm thu, thu thập catalog, thí điểm.

| Mã | Việc | Mô tả | Đụng tới | Tiêu chí xong | Phụ thuộc | Ngày công |
| --- | --- | --- | --- | --- | --- | --- |
| U.1 | Khai báo module | `config/modules.json`, gợi ý màn theo menu, kiểm tra hợp lệ | `config/`, `tools/lint-qa.ts` | Lint báo lỗi khi màn không có trong catalog hoặc một màn thuộc hai submodule | Q6 | 0,5 (xong code 12/12) |
| U.2 | Chuyển dữ liệu | Làm theo mục 8 | `specs/`, CI | Số TC tự động trước và sau bằng nhau (63); `playwright --list` thấy đủ | U.1 | 0,5 (xong 12/12, 63 = 63) |
| U.3 | Cài đặt một chạm | `cai-dat.bat`, `mo-workbench.bat`, trang Kiểm tra máy | `scripts/`, `workbench/` | Máy Windows sạch cài và mở được Workbench không cần gõ lệnh | Không | 1 (xong code 08/12) |
| U.4 | Đồng bộ an toàn | Nút Đồng bộ, cảnh báo máy chậm so với main, hướng dẫn bật bảo vệ nhánh | `workbench/`, GitHub | Không còn cách nào đẩy thẳng main từ Workbench; thử lại tình huống đêm 08/12 thì bị chặn | Không | 1 (xong code 08/12; bảo vệ main chờ Trinh bật) |
| U.5 | Chế độ người mới | Khóa suite không chỉ đọc, khóa file gốc, chặn Issue AR Invoice | `workbench/`, `actions/billing` | Người mới bấm chạy SUITE-E2E-DYNAMIC thì bị từ chối kèm lý do | Không | 0,75 (xong code 08/12) |
| U.6 | Form testcase theo module | Chọn Module › Submodule, 16 cột, mã tự sinh, công tắc Chạy tự động, STT tự đánh | `workbench/tc-store.ts`, `ui.ts` | Testcase lưu ra đúng sheet, đúng 17 cột Excel, runner đọc được | U.1, U.2 | 1 (xong code 12/12) |
| U.7 | Bước bằng câu tiếng Việt | Bảng câu ở mục 7.2, nhãn lọc theo màn đang đứng, mẫu testcase, nhân bản, lỗi bằng câu thường | `workbench/ui.ts`, `tc-store.ts` | Viết được 5 mẫu testcase mà không gõ ký tự `\|` nào; mở lại testcase cũ vẫn hiện đúng thành câu | U.6 | 2 (xong code 12/12; 756/756 dòng cũ giữ nghĩa) |
| U.8 | Catalog theo module | Trạng thái sẵn sàng của submodule, nút cập nhật nhãn, danh sách testcase bị ảnh hưởng | `workbench/`, `tools/harvest-labels.ts` | Submodule thiếu nhãn hiện rõ tên màn thiếu | U.1 | 1 (xong code 12/12; thu thập nhãn thật cần máy Trinh) |
| U.9 | Suite theo module | Tick chọn testcase, lọc theo Priority/Case/Role, suite mặc định, nhóm Bộ kỹ thuật; suite nhiều file chạy lần lượt và gộp kết quả | `workbench/store.ts`, `ui.ts` | Tạo suite không nhập ô kỹ thuật nào; số testcase hiện đúng với số runner sẽ chạy | U.2, U.6 | 1 (xong code 12/12; số trên form = playwright --list) |
| U.10 | Plan theo module | Chọn module/suite, bảng tổng theo plan, trạng thái tự chuyển | `workbench/run.ts`, `ui.ts` | Plan 3 module chạy xong có một bảng tổng khớp với 3 file kết quả | U.9 | 0,75 (xong code 12/12) |
| U.11 | Kết quả dễ đọc | Tiến độ, lỗi bằng câu thường, ảnh, gợi ý phân loại, bug nháp, thêm module/suite/plan vào `results.json` | `runner/report/`, `workbench/` | Với 5 kiểu fail mẫu, câu lỗi nêu đúng bước và màn; ảnh hiện được | U.9 | 1,5 (xong code 12/12; 7 kiểu fail mẫu) |
| U.12 | Kiểm tra trên CI | Lint mọi file module và `modules.json` | CI | PR có testcase sai cú pháp thì CI đỏ | U.2 | 0,25 (xong 12/12) |
| U.13 | Tài liệu nhập môn | Mục 7.9 | `docs/` | Người chưa dùng đọc xong làm được bài tập | U.7, U.9, U.11 | 0,75 (xong tài liệu 12/12: file 08; nghiệm thu bằng người thật ở U.14) |
| U.14 | Thí điểm | Một QA mới làm bài đo ở mục 1 trên module Partner; sửa theo phản hồi | Tất cả | Đạt tiêu chí 60 phút; mọi chỗ người thí điểm bị kẹt đều có việc sửa | U.13, Q8 | 1 |
| C.x | Catalog từng module | Thu thập nhãn theo thứ tự Q7 (thay cho việc A.2) | `config/labels.json` | Submodule chuyển sang Sẵn sàng | Máy Trinh, TEST | 0,25 mỗi submodule |

Tổng U.1–U.14: khoảng 13 ngày công, chưa tính catalog.

## 10. Lịch thực hiện

| Đợt | Ngày | Việc | Kết quả Trinh nhận được |
| --- | --- | --- | --- |
| 0 | 08/12 | Trinh nghiệm thu Workbench hiện tại trên máy (W.4); chọn người thí điểm | Biết Workbench có chạy được trên máy thật không |
| 1. Nền an toàn | 09–10/12 | U.3, U.4, U.5 | Bấm đúp là mở được; không còn ghi đè main; người mới không chạy nhầm bước nguy hiểm |
| 2. Mô hình module | 11–12/12 | U.1, U.2, U.12, catalog Partner rà lại | Dữ liệu cũ nằm đúng module; Partner sẵn sàng thí điểm |
| 3. Viết testcase | 14–16/12 | U.6, U.7, U.8, catalog Quotation và Inquiry | Người nghiệp vụ viết được testcase bằng câu tiếng Việt |
| 4. Suite, plan, kết quả | 17–19/12 | U.9, U.10, U.11 | Gom, chạy và đọc kết quả theo module |
| 5. Thí điểm | 21–23/12 | U.13, U.14 | Một QA mới tự làm trọn vòng trên Partner |
| 6. Mở rộng | 24/12–09/01 | Catalog các module còn lại theo Q7; Đợt A (Quotation, Inquiry) viết qua form mới; QA mới viết 20 TC còn lại | Mỗi module xong catalog là dùng được ngay |

Mỗi đợt kết thúc bằng một PR và một lần Trinh thử trên máy. Đợt sau chỉ bắt đầu khi đợt trước đã thử xong.

**Ảnh hưởng tới mốc 09/01.** Kế hoạch sau bản đề xuất 08/12 là khoảng 32,5 ngày công, đã sát mốc. Thêm 13 ngày thì vượt. Ba cách xử lý, Trinh chọn (Q9):

1. Lùi Tariff (việc 3.5) và một phần dashboard (việc 4.3) sang sau 09/01. Trang kết quả theo module của U.11 thay được phần lớn dashboard.
2. Giữ nguyên GĐ3–GĐ4, Đợt A chỉ làm Quotation và Inquiry trước 09/01, các module khác sau.
3. Giữ tất cả, dời mốc sang khoảng 16/01.

**Trinh chốt 08/12 01:26:** cách 1 kết hợp cách 2, chi tiết ở Q9. Lý do: Workbench cho người dùng nghiệp vụ giúp đội tự viết testcase về sau, nên ưu tiên hơn phần Claude tự viết thêm testcase.

## 11. Rủi ro

| Rủi ro | Cách giảm |
| --- | --- |
| Catalog không theo kịp: 16 trên 117 màn, mỗi màn cần chạy thu thập trên TEST | Làm theo thứ tự module của Q7; Workbench hiện rõ submodule nào sẵn sàng |
| Ứng dụng đổi nhãn làm testcase fail hàng loạt | U.8 liệt kê testcase bị ảnh hưởng sau mỗi lần cập nhật nhãn |
| Bước bằng câu không diễn đạt được testcase phức tạp (tính tiền, nhiều vai, chờ duyệt) | Ghi rõ phạm vi: loại này vẫn do Automation viết bằng luồng con; người dùng gọi lại bằng câu "Làm sẵn việc…" |
| Ghi lại file Excel làm mất màu, ô gộp, công thức | File module do Workbench tạo và quản lý; file gốc của Trinh chỉ xem |
| Hai người sửa cùng một file | Mỗi submodule một file nên ít đụng nhau; nút Đồng bộ lấy bản mới trước khi đẩy và báo khi có xung đột |
| Người mới coi testcase pass là ứng dụng đúng, trong khi bước kiểm tra quá lỏng | Mẫu testcase luôn có bước kiểm tra cụ thể; Lead duyệt testcase qua PR trước khi vào main |
| Workbench chưa từng chạy với TEST | Đợt 0 làm trước mọi thứ |
| Tải vượt mốc 09/01 | Q9 |

## 12. Việc Trinh cần làm

1. Nghiệm thu Workbench hiện tại trên máy: `git pull`, `npm run workbench`, chạy thử SUITE-SMOKE-MENU. Bước này lỗi thì lịch phải tính lại.
2. Chọn tên người thí điểm (Q8), trước 21/12.
3. Bật bảo vệ nhánh main trên GitHub khi tới việc U.4 (Claude gửi hướng dẫn).
4. Thử trên máy sau mỗi đợt.
