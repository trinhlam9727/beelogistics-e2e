# Spec – Partner Create (tạo Partner)

| Mục | Nội dung |
|---|---|
| Mã tính năng | `partner-create` |
| Trạng thái | **0.4 – 18 TC tự động (13 Ready, 5 Bug-known); `tc.spec` chromium 46/46 trên `oxenone-admin` (2026-11-30)**; 68 TC chưa tự động (40 Blocked, 19 Clarify, 5 Manual-only, 4 Bug-known chạy tay) |
| Nguồn TC | Sheet `TC-CreateUpdate` (72 TC của QA, `TC-CU-*`) + 14 TC mới: `FV-016`, `UI-009`, `DI-006..011`, `BV-019..024` |
| Role chạy | Operation (`operator01`) |
| Ngôn ngữ UI | English (Constitution #13) |
| Môi trường | `https://oxenone-admin.alfinac.com/` |
| Nguyên tắc dữ liệu | Mỗi lần Save ghi dữ liệu phải được chủ dự án duyệt trước (không có chức năng Xóa Partner). Đã duyệt hai lần: tạo `AUTCUSSGN` (2026-11-25), thêm liên hệ `AUTO_CONTACT_01` (2026-11-30). TC tự động không ghi dữ liệu |

## 1. Quan sát giao diện (2026-11-25, chỉ xem)

- Vào bằng nút **Create a new Partner** ở Partner Search (hoặc `/partner-management/create`). Tiêu đề trang **Create a new Partner**.
- Biểu mẫu một trang, **5 tab**: General Info, Address, Contact, Financial Profile, Operation Config. Chưa lưu thì **chỉ General Info dùng được**, 4 tab còn lại bị khóa (disabled). Có nút **Save** và **Previous** (Previous bị khóa ở tab đầu). **Không có nút "Next".**
- General Info: Partner Code (khóa, rỗng, sinh sau khi lưu), Partner Name \*, Address Name \*, Country \* (ô tìm: gõ mã/tên rồi chọn dòng, ví dụ `VN - VIETNAM`), City \* (ô tìm, ví dụ `VNSGN - HO CHI MINH`; danh sách không lọc theo Country), State, Zip Code, Company Type \* (Corporation, LLC), Tax Code, Business Registration Number, Website, Authority, Person in charge, Partner System Role, Status \* (mặc định Active), Reference.
- **Partner Roles**: nút Add Row, bảng cột #, Partner Role, Saleman/CS, Carrier Name, Status, Remark; **Role Detail**: bảng cột #, Field, Value. Thêm dòng chỉ thêm ở trình duyệt.
- Bấm Save khi biểu mẫu trống: **5 ô** báo `This field is required.` (Partner Name, Address Name, Country, City, Company Type) và danh sách vai trò báo `This list is required.`; không có lời gọi ghi dữ liệu nào. **Tax Code không có dấu \* và không báo lỗi.**
- Nhãn trường không gắn với ô nhập (Partner Name, Address Name, Status…): runner tìm ô theo khung của trường (div ngoài cùng chỉ chứa đúng một nhãn).

### 1.1 Quan sát khi lưu thật (2026-11-25)

- Dữ liệu duyệt: `AUTO_CUSTOMER_01`, Address `AUTO_ADDR_01`, VN - VIETNAM, VNSGN - HO CHI MINH, Corporation, Active, 1 dòng Role = Customer. Kết quả: mã **`AUTCUSSGN`**, toast `Create general info success`, API `partner/create-general-info` trả `version_num: 1`.
- **Hộp `Duplicate Lead Detected`** hiện hai lần: sau khi điền tên/địa chỉ và khi bấm Save (gọi `lead/check-duplicate`, `code: warning`, kèm danh sách Partner/Lead gần giống, có điểm). Nút **Cancel** / **Continues**; chỉ khi bấm Continues mới gọi API tạo. TC lưu thật phải xử lý hộp này.
- Sau lưu: các ô chuyển chỉ đọc, nút Save đổi thành **Edit**. Ở View Detail và Edit Partner của `AUTCUSSGN` cả 5 tab đều mở được (xem 1.2).
- Chọn Role = Customer tự thêm dòng Role Detail `Customer Group = Standard`.
- Partner Role: Internal Entity, Customer, Shipping line, Airline, Trucker, Warehouse, Customs broker, Agent, Co-loader, Vendor, Other. Partner System Role: Manager, Operation.
- Tạo xong: danh sách Partner có đúng 1 Partner tên chứa `AUTO_`. Hệ thống không có Xóa nên bản ghi này tồn tại mãi; mỗi Partner thật mới đều phải được duyệt trước.

### 1.2 Quan sát View Detail và Edit Partner của `AUTCUSSGN` (2026-11-26, chỉ xem)

- View Detail: Partner Roles có dòng Customer / Active; **Role Detail chỉ hiện sau khi tick dòng role** (`Customer Group = Standard`). Address có 1 dòng Main Address / `AUTO_ADDR_01` / VN / VNSGN / Active. Contact, Financial Profile, Operation Config trống. Status hiện mã `A` (đã theo dõi ở `TC-PRS-CS-009`); Company Type hiện `CORPORATION` (giống bảng Search). Financial Profile có 4 tab con: Tax profile, AR configuration, AP configuration, Credit control.
- Edit Partner: Partner Code và Address Name (General Info) bị khóa. Financial Profile có **3** tab con (không có Credit control). Operation Config có Contract Information, Compliance Information, Relationship, Network Membership.
- Edit › Address: cột `#, Address Type *, Address Name *, Country-City- District * *, City, Zip Code, State, Contact Person, Phone Number, Email, Status *, Remark`; nút Add Row, Previous (khóa), Next.
- Edit › Contact: 14 cột từ Contact Type đến Remark, không cột nào có dấu *; nút Add Row, Previous (khóa), Next (khóa).
- Sau khi kiểm: `AUTCUSSGN` vẫn `version_num = 1`, `updated_at` rỗng; danh sách có đúng 1 Partner tên chứa `AUTO_`.

### 1.3 Luồng lưu (2026-11-30, QC-06)

Cách kiểm: mở bản test, mọi lời gọi ghi (`action-process/*`, trừ `check-duplicate`) bị trình duyệt trả phản hồi giả "success"; **không có dữ liệu nào được ghi**. Phản hồi giả có thể khác phản hồi thật, riêng bước tạo mới khớp với lần tạo thật 2026-11-25.

| Màn | Nút | API được gọi | Sau đó |
|---|---|---|---|
| Create › General Info | Save | `create-general-info` | Ở lại tab, form khóa, nút đổi thành Edit, 4 tab sau **vẫn khóa** |
| Create › General Info | Edit | không | Chuyển sang `/partner-management/edit/<mã>`, cả 5 tab mở |
| Edit › General Info | Save | `update-general-info` | Ở lại tab |
| Edit › Address | Next | `update-address` | Ở lại tab, toast "Update address success" |
| Edit › Contact | Next | chưa gọi được | Nút Next khóa khi bảng trống |
| Edit › Financial Profile | Next | không | Cảnh báo "Please choose a tax profile and set as default" |
| Edit › Operation Config | Save | không (chưa đổi gì) | Ở lại tab |

SRS (`M.03.partner-management/srs`) mô tả mỗi tab một nút "Next Step": lưu rồi tự sang tab kế. Source FE trong `bee-sloop-admin` (commit 2026-06-26) cũng tự chuyển tab sau khi lưu. Bản đang chạy trên test **lưu từng tab đúng như SRS nhưng không tự chuyển tab** (QC-15).

### 1.4 Lưu liên hệ vào `AUTCUSSGN` (2026-11-30, được duyệt, một lần)

- Dữ liệu: Contact Type `Management` (gửi mã `MG`), Contact Name `AUTO_CONTACT_01`, Email `auto_contact_01@example.com`, Status `Active` (gửi `A`), các ô khác trống.
- Kết quả: `update-contact` trả success, `contact_id` 22, toast `Update contact success`, ở lại tab Contact. `version_num` của Partner 1 → 2, `updated_by` operator01. Mở lại View Detail và Edit đều thấy liên hệ.
- Yêu cầu gửi `version_num = 0` trong khi Partner đang ở version 1, máy chủ vẫn nhận (QC-18).
- Danh sách chọn: Contact Type = Management, Sales, Operations, Import, Export, AR, AP; Language = English, Vietnamese; Status = Active, Inactive; Payment Method = Bank Transfer, Cash, Offset; Payment Currency = CNY, EUR, JPY, SGD, USD, VND.
- Cột Updated On / Updated By của dòng liên hệ mới để trống.

## 2. Kết quả phân loại 86 TC

| Nhóm | Số TC | TC |
|---|---|---|
| **Ready, tự động** | 13 | UI-001, UI-003, UI-004, UI-007, UI-008, UI-009, FV-003, FV-016, BV-002, BV-019, BV-020, PV-001, DI-006 |
| **Bug-known, tự động** | 5 | UI-005, UI-006, FV-001, FV-002, FV-004 |
| Bug-known, chạy tay | 4 | DI-007..010 (QC-18, mục 3.1) |
| Clarify | 19 | FV-005, FV-006, API-001..017 |
| Blocked | 40 | UI-002, FV-007..015, BV-001, BV-003..009, BV-011..018, BV-021..024, PV-002..006, DI-001..005 |
| Manual-only | 5 | WV-001..003 (đã có `TC-PRS-CS-001..008`), BV-010 (chạy tay đạt 2026-11-30, kiểm lại bằng BV-020), DI-011 |

Lý do từng nhóm nằm ở dòng đầu cột Note của TC (`[Auto: … | …] lý do`).

### TC Ready (chạy bằng keyword, không ghi dữ liệu)

| TC | Kiểm |
|---|---|
| UI-001 | 5 tab đúng thứ tự; 4 tab sau bị khóa; có Save, Previous; Previous bị khóa |
| UI-003 | Đủ 16 trường General Info; Partner Code bị khóa; Company Type có Corporation, LLC; Status mặc định Active |
| UI-004 | Nút Add Row; cột của Partner Roles và Role Detail |
| FV-016 | Save biểu mẫu trống: đúng 5 trường bắt buộc báo lỗi (không kiểm câu chữ), Tax Code/State/Zip Code không báo |
| FV-003 | Tax Code trống không báo lỗi bắt buộc |
| BV-002 | Partner Code khóa, không nhập được; `AUTCUSSGN` sinh từ `AUTO_CUSTOMER_01` |
| BV-019 | Nhập giống Partner có sẵn thì hiện cảnh báo trùng; Cancel quay về biểu mẫu, không lưu |
| BV-020 | View Detail › Contact hiện đúng liên hệ đã lưu (ID 22, `AUTO_CONTACT_01`, Management, email, Active) |
| PV-001 | Operation thấy nút Create a new Partner và mở được biểu mẫu (phần hoàn tất tạo chưa làm, xem BV-001) |
| UI-007 | Edit › Financial Profile: đúng 3 tab con theo thứ tự; cột bảng Tax profile |
| UI-008 | Edit › Operation Config: đúng 4 tab con theo thứ tự |
| UI-009 | Edit: sang Address rồi quay lại General Info, giá trị đã lưu còn nguyên, Partner Code khóa (phần chỉ xem của UI-002) |
| DI-006 | Search và View Detail hiện đúng dữ liệu đã lưu: General Info, Partner Role, Role Detail, Address (phần đã có dữ liệu của DI-001) |

### TC Bug-known (viết theo kết quả đúng, dự kiến đỏ ở bước cuối)

| TC | Kết quả đúng | Thực tế |
|---|---|---|
| FV-001 | `Partner Name is required.` | `This field is required.` |
| FV-002 | `Company Type is required.` | `This field is required.` |
| FV-004 | `At least one Partner Role is required.` | `This list is required.` |
| UI-005 | Tiêu đề cột `Country *` | `Country-City- District * *` |
| UI-006 | `Contact Type *`, `Contact Name *`, `Email *`, `Status *` | Không có dấu `*` |

Đã kiểm 2026-11-30: cả 5 TC đỏ đúng bước cuối. Lưu ý: TC Bug-known vẫn tính là đạt nếu đỏ ở bước khác, nên khi sửa giao diện phải xem bước đỏ. Chưa có BugID.

An toàn dữ liệu: các TC trên màn tạo luôn thiếu ít nhất Partner Role (và thường thiếu cả một trường bắt buộc) nên Save không thể tạo bản ghi. Đã kiểm sau khi chạy: không có Partner nào tên chứa `AUTO_`, không có lời gọi ghi.

## 3. Làm rõ (CLARIFY)

| Mã | Câu hỏi | TC | Trả lời | Người / ngày |
|---|---|---|---|---|
| QC-01 | Tax Code có bắt buộc khi tạo không? UI hiện không đánh dấu bắt buộc, TC FV-003 cũ yêu cầu bắt buộc | FV-003 | Không bắt buộc | Chủ dự án, 2026-11-30 |
| QC-02 | Thông báo lỗi chuẩn là `This field is required.` chung cho mọi ô (UI hiện tại) hay thông báo riêng từng trường như TC cũ (`Partner Name is required.`)? | FV-001..002 | Thông báo riêng từng trường (`<Tên trường> is required.`) | Chủ dự án, 2026-11-30 |
| QC-03 | Có cho tạo vài Partner `AUTO_` cố định để chạy được các TC cần lưu (BV-001..005, DI-001, các tab sau)? Hệ thống chưa có Xóa | Blocked nhóm lưu | Đồng ý tạo vài Partner `AUTO_`; vẫn duyệt từng lần Save. Đã tạo `AUTCUSSGN` | Chủ dự án, 2026-11-30 |
| QC-04 | Trường bổ sung theo vai trò (Customer Group cho Customer, SCAC cho Shipping line/Airline) hiện ở Role Detail thế nào? Danh sách giá trị Partner Role? | FV-005, FV-006 | | |
| QC-05 | Có xem được các tab Address…Operation Config qua Edit Partner của Partner có sẵn (chỉ xem, không lưu) để viết UI-005..008 không? | UI-005..008 | Đồng ý, chỉ xem. Đã viết UI-005..009 | Chủ dự án, 2026-11-30 |
| QC-06 | TC cũ mô tả luồng "Next step lưu từng tab"; UI hiện có một nút Save. Lưu một lần hay lưu từng tab? Sau khi lưu General Info các tab sau mở thế nào? | BV-001, DI-004 | Nhờ kiểm giúp: **lưu từng tab**, xem mục 1.3 | Chủ dự án, 2026-11-30 |
| QC-07 | Tài khoản Manager, Finance: có cấp được không? Sales: UI không cho tạo Partner (ACCESS_DENIED) cần phiên Sales | PV-002..006 | Theo phân quyền màn hình: được cấp màn tạo thì vào được. Còn cần tài khoản không được cấp để kiểm chiều chặn | Chủ dự án, 2026-11-30 |
| QC-08 | API: đường dẫn thực tế (api.alfinac.com/sloop-admin/action-process/partner/...) khác TC (`/logistics/partner/...`). Có tài liệu API để viết spec API riêng không? | API-001..017 | | |
| QC-09 | Cột Status trong TC cũ (PASS/FAIL) giữ hay bỏ? | tất cả | Đề xuất (chờ duyệt): giữ cột, chỉ ghi kết quả chạy tay gần nhất kèm ngày; TC `[Auto: Yes]` để trống, xem báo cáo tự động | |
| QC-10 | Edit › Address không có cột "Full Address"; cột Country mang tiêu đề `Country-City- District * *` (hai dấu *). Lỗi hay yêu cầu đã đổi? | UI-005, FV-008 | Lỗi: tiêu đề phải là `Country *`. Phần cột Full Address chưa trả lời (QC-16) | Chủ dự án, 2026-11-30 |
| QC-11 | Quy tắc sinh Partner Code? TC ghi `P_YYMM_xxxx`, Partner mới tạo được cấp `AUTCUSSGN` | BV-002 | 3 chữ cái đầu của 2 cụm đầu trong tên, bỏ từ thông dụng/đặc biệt; hệ thống tự sinh | Chủ dự án, 2026-11-30 |
| QC-12 | Edit › Contact không đánh dấu * ở Contact Type, Contact Name, Email, Status. Có bắt buộc không? | UI-006, FV-009, FV-010 | Bắt buộc; UI thiếu dấu `*` (lỗi) | Chủ dự án, 2026-11-30 |
| QC-13 | View Detail có tab con Credit control, Edit Partner không có. Đúng thiết kế không? | UI-007 | Đúng thiết kế | Chủ dự án, 2026-11-30 |
| QC-14 | Cảnh báo trùng ghi "Duplicate Lead Detected / Leads or Customers", nút "Continues"; TC ghi "This partner may already exist. Please verify.", nút "Continue". Theo bên nào? | BV-003..005 | "Cảnh báo trùng". Đã kiểm phần hiện cảnh báo (BV-019); câu chữ đúng chưa rõ | Chủ dự án, 2026-11-30 |
| QC-15 | Sau khi lưu, hệ thống không tự sang tab kế (SRS ghi "chuyển qua Tab Address"). Lỗi hay đổi thiết kế? | UI-002, BV-001 | | |
| QC-16 | Edit › Address không có cột "Địa chỉ đầy đủ" (Full Address) như TC và SRS. Lỗi hay đã bỏ? | UI-005, FV-008 | | |
| QC-17 | Mã sinh ra có nối mã thành phố (`AUTCUSSGN`, `HANHOASGN`)? Danh sách từ bị loại là gì? Mã dạng `P_2610_00xx` đang có trong dữ liệu sinh từ đâu? | BV-002 | Từ bị loại trừ theo cấu hình trong DB; mã `P_2610_00xx` là mã cũ theo quy tắc trước. Phần nối mã thành phố chưa trả lời (quan sát thấy có) | Chủ dự án, 2026-11-30 |
| QC-18 | Lưu Contact gửi `version_num = 0` khi Partner ở version 1 mà vẫn thành công. Khóa phiên bản theo từng tab, hay thiếu kiểm xung đột (`VERSION_CONFLICT`)? | BV-007, DI-004 | Duyệt đề xuất ở mục 3.1: một phiên bản chung cho cả Partner | Chủ dự án, 2026-11-30 |

### 3.1 QC-18: khóa phiên bản (đã duyệt 2026-11-30)

Khóa phiên bản: mỗi Partner có số phiên bản. Khi lưu, màn hình gửi số đã đọc; nếu máy chủ thấy số hiện tại khác (người khác vừa sửa) thì từ chối bằng `VERSION_CONFLICT` để không ghi đè.

Quan sát 2026-11-30 trên `AUTCUSSGN` (Partner ở version 2; mọi lời gọi ghi trong các lần xem này bị chặn ở trình duyệt, sau đó version vẫn là 2):

| Tab | Giao diện đọc được | Giao diện gửi khi lưu | Máy chủ |
|---|---|---|---|
| General Info | 2 | 2 (đúng) | chưa kiểm |
| Address | 2 | **0** | chưa kiểm |
| Contact | 2 | **0** | Lần lưu thật: gửi 0 khi Partner ở version 1, **vẫn nhận** |
| Financial Profile | 2 | **0** | chưa kiểm |
| Operation Config | 2 | **0** | chưa kiểm |

Đối chiếu SRS (`SRS.AI-Partner-Mgmt-v.1.0.0.md`): khi update phải so `pttb_partner.version_num`, khác thì `VERSION_CONFLICT`, rồi tăng 1. DB chỉ có cột `version_num` ở `pttb_partner`.

Quyết định: một phiên bản chung cho cả Partner; giao diện gửi đúng số vừa đọc; mọi API update so phiên bản; triển khai cùng lúc hoặc giao diện trước. Chi tiết cho dev: `docs/bugs/QC-18-khoa-phien-ban-partner.md`. Testcase: DI-007..011 (gửi đúng phiên bản), BV-007 và BV-021..024 (từ chối phiên bản cũ).

Thấy thêm khi kiểm, chưa viết TC: ở Operation Config › Compliance Information, ô chọn Verified/Pending/Rejected mang nhãn `LLC`, SRS ghi `KYC Verified`.

## 4. Thay đổi runner cho tính năng này

- Keyword `Kiểm tra | hiển thị | <tên> | <dữ liệu>` thêm các tên: `lỗi bắt buộc`, `không có lỗi bắt buộc`, `số lỗi bắt buộc`, `tab bị khóa`, `trường bị khóa`, `nút bị khóa`, `thứ tự tab`.
- `Chọn | dropdown | Country/City | <mã - tên>`: gõ mã rồi chọn dòng gợi ý (ô tìm).
- Ô nhập có nhãn không gắn với ô (Partner Name, Address Name…) được tìm theo khung của trường.
- `Chọn` dropdown thử tối đa 3 lần, mỗi bước có giới hạn thời gian (tra cứu chậm, danh sách mở sát đáy trang).
- Màn hình `Partner Create` có dấu hiệu sẵn sàng (tab General Info).
- (2026-11-26) `Kiểm tra | trường | <tên> | <giá trị>` đọc được ô ở View Detail/Edit (nhãn không gắn với ô).
- (2026-11-26) `thứ tự tab` nhận cả tab con.
- (2026-11-26) `Tick | checkbox | Select row | dòng <Cột> = <giá trị>` chọn đúng bảng khi màn hình có nhiều bảng.
- (2026-11-26) Luồng `Mở sửa Partner`; danh mục nhãn có màn `Partner Edit`.

## 5. Tiêu chí hoàn thành

- [x] 8 TC Ready xanh 5/5 (chạy 46/46 ở hai worker).
- [x] Chỉ tạo một Partner đã duyệt (`AUTCUSSGN`); TC tự động không ghi dữ liệu.
- [x] (2026-11-26) 5 TC chỉ-xem mới: chạy xanh, bản cố ý sai giá trị thì đỏ đúng chỗ; 13 TC lặp 3 lần xanh 39/39.
- [x] (2026-11-30) QC-01..03, 05..07, 10..14 có trả lời; 17 TC tự động lặp 3 lần đạt 51/51; `tc.spec` chromium 45/45.
- [x] (2026-11-30) Lưu thử một liên hệ, BV-020 đạt 3/3, `tc.spec` chromium 46/46.
- [ ] QC-04, QC-08, QC-09 (chờ duyệt đề xuất), QC-15, QC-16, QC-17 (mã thành phố); BugID cho 9 TC Bug-known.
- [x] (2026-11-30) QC-18 duyệt đề xuất; kiểm đủ 5 tab; thêm 9 TC (DI-007..011, BV-021..024); lint 152 TC không lỗi.
- [ ] Dev sửa theo `docs/bugs/QC-18-khoa-phien-ban-partner.md`, rồi chạy DI-007..011, BV-007, BV-021..024.
- [ ] Spec `partner-update` cho BV-006, BV-007, DI-003 (nếu chủ dự án muốn).
