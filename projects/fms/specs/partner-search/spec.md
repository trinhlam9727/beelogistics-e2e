# Spec – Partner Search & View Detail

| Mục | Nội dung |
|---|---|
| Mã tính năng | `partner-search` |
| Trạng thái spec | **Nháp 0.3 – đã đối chiếu UI (2026-11-16, 11-18) và có trả lời tester Q1–Q10 (2026-11-18)** |
| Nguồn TC | `Testcase/TestCase Partner.xlsx` › sheet `TC-Search` (57 TC: 43 UI + 14 API) |
| Phạm vi đợt này | 43 TC **UI** (14 TC API `TC-PRS-API-*` để giai đoạn sau) |
| Role chạy | Ops (tài khoản duy nhất hiện có) |
| Ngôn ngữ UI | English, cố định (`UI_LANG=en`), chốt 2026-11-16 (Constitution #13) |
| Tag | `@partner` · `@regression` · `@smoke` cho nhóm P1 `Ready` |
| Ngày soạn | 2026-11-12 (cập nhật 2026-11-16) |

> Spec soạn từ nội dung TC rồi **đối chiếu UI TEST ngày 2026-11-16** (mục 2.2, chỉ xem). Ready = đã đủ nhãn, dữ liệu và kết quả mong đợi quan sát được; phần Then của Ready là theo UI hiện tại, tester cần xác nhận. Các trạng thái vẫn là phân loại tạm; chốt sau khi tester trả lời `tester-feedback.md`.

## 1. Mục tiêu kiểm thử

Bảo vệ hành vi tìm kiếm và xem chi tiết Partner dưới quyền Operation: bộ lọc, kết quả, phân trang, hiển thị cột, phạm vi dữ liệu mặc định, trạng thái Partner, các tab chi tiết và tính nhất quán dữ liệu.

## 2. Phạm vi

**Trong phạm vi:** màn hình Search Partner, bảng kết quả, màn hình View Partner Detail (các tab), dưới role Ops.

**Ngoài phạm vi (đợt này):**
- 14 TC API (`TC-PRS-API-001..014`).
- TC cần role Manager/Sales/Finance/không quyền (`TC-PRS-PV-002..008`).
- Create/Update Partner (spec riêng `partner-create-update`).

## 2.1 Ngôn ngữ UI và cách tìm phần tử

- Test chạy trên giao diện **English**. Các nhãn tiếng Việt trong mục 4 (ví dụ "Mã Partner", "Tìm kiếm", tên tab) chỉ là diễn đạt của spec; khi viết TC dạng keyword phải thay bằng nhãn English **đúng như UI hiển thị**, lấy bằng codegen (task T-011), không dịch tự do.
- Không có `data-testid`: phần tử tìm theo role + nhãn. Màn Partner Detail có nhiều tab/bảng cùng cột (Status, Ghi chú…) nên TC phải ghi cột **Vùng** (tab hoặc bảng) khi nhãn có thể trùng.
- Thông báo mong đợi (ví dụ "No records found") ghi đúng chuỗi English trên UI, kiểm bằng nhãn hiển thị.
- Rủi ro: UI TEST có thể còn nhãn tiếng Việt lẫn trong bản English (TC cũ dùng tên tab tiếng Việt). Nếu gặp, ghi đúng nhãn đang hiển thị và báo tester sửa TC (mục 7).

## 2.2 Quan sát UI TEST (2026-11-16, tài khoản `operator01`, chỉ xem)

Quan sát trực tiếp bằng trình duyệt; chưa chạy test tự động. Đây là nguồn tin cậy cao hơn TC (Constitution #2).

| Mục | Quan sát | Ảnh hưởng tới TC |
|---|---|---|
| Ngôn ngữ | Mặc định **Vietnamese**; nút ở trang đăng nhập đổi VNI/ENG; chọn ENG giữ nguyên sau khi tải lại trang | `auth.setup` phải chọn ENG rồi kiểm tra |
| URL | Search: `/partner-management`; chi tiết: `/partner-management/partner-detail/<PartnerCode>` | |
| Menu | Partner Management › Partner Search / Create Partner / Edit Partner / View Partner Detail | |
| Bộ lọc | Partner Code, Partner Name, Status, Tax Code, Company Type; nút **Search**. **Không có bộ lọc Partner Role** | CL-01; BV-006 không làm được trên UI |
| Status (dropdown) | Active, Blacklisted, Inactive. Cột Status trong bảng hiện mã `A` | FV-003: so sánh mã với nhãn |
| Company Type (dropdown) | Corporation, LLC. Bảng còn có giá trị `OFFICE_ADDRESS` không có trong dropdown | FV-005 |
| Bảng Result | Cột (oxenone-admin, 2026-11-21; host cũ có thêm cột #): Partner Code, Partner Name, Tax Code, Business Reg. Number, Company Type, Status, Partner Address, Create on, Create by. Mỗi dòng có ô chọn. Nút trên bảng: Show/Hide column, View Detail, View Activity, Edit Partner, Change Status | UI-002 (TC chỉ liệt kê 4 cột) |
| Mở chi tiết | Chọn dòng rồi bấm **View Detail** (không có nút "View Partner") | BV-010 |
| Trạng thái ban đầu | Chưa bấm Search: bảng trống, "No results found" | |
| Tìm trống | Bấm Search khi bộ lọc trống trả **51 kết quả**, hiển thị "Showing 1 to 10 of 51 results", 6 trang | BV-001, DI-001 |
| Thông báo trống | "No results found" và "Showing 0 to 0 of 0 results" (TC ghi "No records found") | BV-003..005, FR-PS-07 |
| Tìm Partner Code | `VIEAIRVNHAN` → 1 dòng; `VIEAIR` → 3 dòng; `AIRVN` (giữa mã) → 1 dòng; `vieairvnhan` (thường) → 1 dòng; `NONEXISTENT999` → trống. Tức **chứa, không phân biệt hoa thường** (chủ dự án xác nhận là yêu cầu mới) | FV-001: sửa TC |
| Tìm Partner Name | `vietnam airlines` và `AIRLINES` → 3 dòng "Vietnam Airlines JSC" (chứa, không phân biệt hoa thường) | FV-002 khớp TC |
| Tìm Tax Code | `0100107518` → 1 dòng; `0100` và `107518` → 0 dòng (**khớp chính xác**) | FV-004 khớp TC |
| Số dòng/trang | Cả màn Search và màn chi tiết: 10/20/30/40/50 (TC ghi 5/10/20/50/100) | UI-003, BV-012..014 |
| Tab chi tiết | 5 tab: General Info, Address, Contact, Financial Profile (tab con: Tax profile, AR configuration, AP configuration, Credit control), Operation Config (tab con: Contract Information, Compliance Information, Relationship, Network Membership). Tab General Info có bảng **Partner Roles** (Partner Role, Saleman/CS, Status, Carrier Name, Remark, Updated On, Updated By) và **Role Detail** (Field, Value) | CL-02, UI-006, BV-012 |
| Tab Address / Contact | Address: Address Type, Address Name, Country, City, Zip Code, State, Contact Person, Phone Number, Email, Status, Remark, Updated On, Updated By. Contact: Contact ID, Contact Name, Contact Type, Department, Position, Email, Phone Number, Mobile Number, Language, Status, Remark, Updated On, Updated By. Cả hai có nút Show/Hide column và phân trang 10–50 | BV-013, BV-014 |
| Tab con Financial/Operation | Với `VIEAIRVNHAN` các tab con đều trống ("No results found"); chưa kiểm khi có dữ liệu | BV-015, BV-016 |
| Dữ liệu mẫu | Mã Partner thật dạng `VIEAIRVNHAN`, `TMVIENAMSGN`…; **không thấy** `P_2606_0001`. Cột Create by có `operator01`, `test1` | Dữ liệu mục 5 phải thay bằng Partner thật |
| Nhãn khó tìm | Status và Company Type: nhãn không gắn với ô nhập (id không khớp `for`). Nút trang trước/sau và ô lọc nhanh từng cột không có tên | Cần file ngoại lệ (Constitution #13) |
| Dữ liệu 2026-11-18 | Bộ lọc trống trả **52** Partner (51 ngày 2026-11-16: dữ liệu đổi theo thời gian). Mọi dòng có Status `A`, không có Partner Inactive/Blacklisted. Có nhóm `P_2610_0001..0020` do tester tạo | Test không được kiểm tổng cố định; WV-002/003 thiếu dữ liệu |
| Sắp xếp mặc định | **2026-11-18:** giảm dần theo Partner Code (52 dòng, `_` thấp hơn chữ và số). **2026-11-21:** giảm dần theo **Create on** (mới nhất trước; 53 dòng), không còn theo Partner Code; thứ tự trong cùng một ngày không cố định. UI không hiện `partner_id` | BV-001, BV-007 kiểm Create on giảm dần; cần tester xác nhận (Q4 trả lời theo Partner Code) |
| Hiển thị mã | Host cũ: bảng Search và General Info hiện `A`, `CORPORATION`. Host oxenone-admin: bảng đã hiện nhãn Active/Inactive nhưng Blacklisted hiện `B`; General Info vẫn hiện mã; tester xác nhận phải là Active, Corporation (bug) | FV-003 Bug-known |
| Change Status | Chọn dòng → nút Change Status mở danh sách Active, Inactive, Blacklisted (chỉ xem, không chọn) | WV-001 |
| Partner không tồn tại | `/partner-management/partner-detail/NONEXISTENT999` mở form General Info rỗng; Partner Roles, Role Detail hiện "No results found" | BV-011 |
| Partner `P_2610_0001` | 3 vai trò (Airline, Customer, Shipping line); Tax profile có 1 dòng; Contract Information trống | BV-012, BV-015, BV-016 |
| Phiên đăng nhập | Hết phiên thì về trang đăng nhập, ngôn ngữ về Vietnamese | `auth.setup` luôn chọn ENG và kiểm tra |
| Nội dung tab con (harvest 2026-11-21, Partner `P_2610_0001`) | **AR configuration** (trường): Credit Limit, Payment Method, SOA Cycle, Payment Term, Auto-generate Debit Note, Frequency, Closing Date, Initial Status. **AP configuration** (trường): Payment Term, WHT Setting, Default Expense Account, Agent Profit Share; bảng cột Beneficiary Name, Bank Account Num, Bank Name, Payment Currency, SWIFT Code, Updated On, Updated By. **Credit control** (bảng): #, Beneficiary Name, Description, Amount, %, Visual. **Compliance Information** (trường): Sanction Check, LLC, Insurance Validity, Status, Verified by, Last checked date; bảng License Details: #, License Type, License Number, Issuing Authority, Issue Date, Expiry Date, Status, Document, Updated On, Updated By. **Relationship** (bảng Parent - Subsidiary): #, Relationship Type, Partner ID, Billing Mode, Credit Mode, Effective Date, End Date, Status, Updated On, Updated By. **Network Membership** (bảng Association / Network Membership): #, Association Name, Membership ID, Membership Type, Join Date, Expiry Date, Financial Protection, Auto SOP Enabled, Status, Updated On, Updated By | BV-015, BV-016 đã mở rộng kiểm cột/trường từng tab con (2026-11-21, xanh). Tên bảng/trường lạ ("LLC" trong Compliance, bảng Credit control có cột Beneficiary Name) nên hỏi tester |

## 3. Yêu cầu kiểm thử (FR)

| Mã | Yêu cầu | TC |
|---|---|---|
| FR-PS-01 | Màn hình tìm kiếm hiển thị đủ bộ lọc; bảng kết quả hiển thị đủ cột | UI-001, UI-002 |
| FR-PS-02 | Phân trang: chọn số dòng 10/20/30/40/50, chuyển trang, chỉ báo trang hiện tại | UI-003, DI-001 |
| FR-PS-03 | Ẩn/hiện cột; lọc nhanh theo cột | UI-004, UI-005 |
| FR-PS-04 | Tìm theo từng bộ lọc đơn: Mã Partner (**chứa**, không phân biệt hoa thường; yêu cầu mới, chủ dự án xác nhận 2026-11-16), Tên (chứa, không phân biệt hoa thường), Status, Mã số thuế (khớp chính xác), Loại công ty | FV-001..005 |
| FR-PS-05 | Kết hợp nhiều bộ lọc theo logic AND; kết quả khớp bộ lọc | BV-002 (BV-006 chờ quyết định) |
| FR-PS-06 | Không lọc Status → trả Partner mọi Status, sắp xếp mới nhất trước (Create on giảm dần, đại diện cho partner_id giảm dần; cần tester xác nhận) | BV-001, BV-007, BV-008 (BV-009 lỗi thời) |
| FR-PS-07 | Không có kết quả → hiển thị "No results found", "Showing 0 to 0 of 0 results", bảng rỗng | BV-003..005 |
| FR-PS-08 | Chi tiết Partner hiển thị đúng các tab, bảng và trường | UI-006, BV-010, BV-012..016, PV-009, DI-002..004 |
| FR-PS-09 | Hành vi theo Status Partner (Active/Inactive/Blacklisted): Change Status liệt kê Active, Inactive, Blacklisted | WV-001 (WV-002, WV-003 chờ dữ liệu) |
| FR-PS-10 | Phạm vi quyền của Ops: thấy tất cả Partner | PV-001 |
| FR-PS-11 | Phân quyền các role khác | PV-002..008 → `Blocked` (Q10: tester đồng ý cấp tài khoản, chưa có) |
| FR-PS-12 | Bảng Search và General Info hiển thị Status, Company Type dạng nhãn (Active, Corporation), không phải mã | FV-003 (bảng, Active/Inactive: xanh); CS-009 (View Detail: Bug-known); Blacklisted ở bảng hiện mã `B` chưa có TC |

## 4. Kịch bản

Ký hiệu: mã TC rút gọn bỏ tiền tố `TC-PRS-`. P = ưu tiên trong Excel. "Manual" = kết quả test tay.

### 4.1 Ready (27) – viết test được

| Mã TC | FR | Given | When | Then | Dữ liệu | P | Manual |
|---|---|---|---|---|---|---|---|
| UI-002 | 01 | Ops ở màn Search | Bấm Search (bộ lọc trống) | Bảng có đủ 9 cột (host oxenone-admin; host cũ có thêm #): Partner Code, Partner Name, Tax Code, Business Reg. Number, Company Type, Status, Partner Address, Create on, Create by. Chỉ kiểm tên cột (giá trị Company Type/Status đang hiện mã, xem FV-003) | — | P3 | PASS |
| UI-003 | 02 | Có nhiều kết quả (bộ lọc trống: 51) | Đổi Per page lần lượt 10, 20, 30, 40, 50; dùng các nút chuyển trang | Số dòng hiển thị đúng lựa chọn; chuyển trang đúng; chỉ báo trang hiện tại hiển thị | 10/20/30/40/50 (đã sửa theo UI) | P3 | PASS |
| UI-004 | 03 | Có kết quả | Bỏ chọn một cột (ví dụ Mã số thuế) rồi chọn lại | Cột ẩn rồi hiện lại | cột: Mã số thuế | P3 | PASS |
| UI-005 | 03 | Có kết quả | Nhập một phần giá trị vào ô lọc nhanh của cột | Bảng chỉ còn dòng có cột chứa giá trị đó | 'ABC' | P3 | PASS |
| FV-001 | 04 | Ops ở màn Search | Nhập Partner Code đầy đủ → Search; rồi nhập một phần giữa mã, viết thường | Mã đầy đủ: chỉ Partner có mã đó. Một phần mã: mọi Partner có mã chứa chuỗi đó, không phân biệt hoa thường (**đã sửa theo yêu cầu mới**) | `VIEAIRVNHAN`; một phần `airvn` (quan sát: ra 1 dòng) | P2 | PASS (theo TC cũ) |
| FV-002 | 04 | — | Nhập Partner Name 'Logistics' | Mọi Partner có tên chứa 'Logistics', không phân biệt hoa thường | 'Logistics' | P2 | PASS |
| FV-004 | 04 | — | Nhập Mã số thuế đầy đủ; rồi nhập một phần | Mã đầy đủ: chỉ Partner khớp. Một phần mã không ra kết quả (khớp chính xác; đúng với UI) | `0100107518`; một phần `107518` (quan sát: 0 dòng) | P2 | PASS |
| FV-005 | 04 | — | Chọn Loại công ty LLC | Chỉ Partner Loại công ty = LLC | LLC | P2 | PASS |
| BV-002 | 05 | — | Nhập Partner Code + Status + Partner Name rồi Search | Chỉ Partner khớp đồng thời mọi tiêu chí (AND) | `VIEAIRVNHAN`, Active, `Vietnam` (thay dữ liệu TC cũ) | P1 | PASS |
| BV-003 | 07 | — | Nhập Partner Code không tồn tại | "No results found"; "Showing 0 to 0 of 0 results"; bảng không có dòng | `NONEXISTENT999` | P2 | PASS |
| BV-004 | 07 | — | Nhập Partner Name không tồn tại | Như BV-003 | chuỗi sinh `AUTO_NX_<timestamp>` (CL-06) | P2 | PASS |
| BV-005 | 07 | — | Nhập Tax Code không tồn tại | Như BV-003 | `098324` | P2 | PASS |
| BV-010 | 08 | Partner tồn tại | Search → chọn dòng → bấm View Detail | Tab General Info hiển thị: Partner Code, Partner Name, Partner Address (Address, Address Name, Country, City, State, Zip Code), Company Type, Tax Code, Business Registration Number, Website, Authority, Person in charge, Partner System Role, Status, Reference | `VIEAIRVNHAN` | P1 | PASS |
| BV-012 | 08 | Partner có nhiều role (`P_2610_0001`: Airline, Customer, Shipping line) | Mở tab General Info, mục Partner Roles | Bảng có: Partner Role, Saleman/CS, Status, Carrier Name, Remark, Updated On, Updated By; Per page 10/20/30/40/50; mục Role Detail (Field, Value) | `P_2610_0001` | P2 | PASS |
| BV-013 | 08 | Partner có địa chỉ | Mở tab Address | Bảng có: Address Type, Address Name, Country, City, Zip Code, State, Contact Person, Phone Number, Email, Status, Remark, Updated On, Updated By; có phân trang | `VIEAIRVNHAN` | P2 | PASS |
| BV-014 | 08 | Partner có liên hệ | Mở tab Contact | Bảng có: Contact ID, Contact Name, Contact Type, Department, Position, Email, Phone Number, Mobile Number, Language, Status, Remark, Updated On, Updated By; có phân trang | `VIEAIRVNHAN` | P2 | PASS |
| DI-001 | 02 | Tiêu chí cụ thể | Tìm kiếm, ghi tổng số kết quả | Tổng số hiển thị khớp số dòng thực tế qua các trang | — | P1 | PASS |
| DI-002 | 08 | Partner đã biết dữ liệu | Mở chi tiết, so sánh tab General Info | Khớp dữ liệu chuẩn trong `test-data`: Partner Name `Vietnam Airlines JSC`, Tax Code `0100107518`. Company Type và Status chưa đưa vào vì UI hiện mã (xem FV-003) | `VIEAIRVNHAN` | P1 | PASS |
| UI-001 | 01 | Ops ở màn Search | Mở màn Partner Search | Có 5 bộ lọc: Partner Code, Partner Name, Status, Tax Code, Company Type và nút Search (đã sửa theo UI) | — | — | — |
| UI-006 | 08 | Partner tồn tại | Mở View Partner Detail | 5 tab: General Info, Address, Contact, Financial Profile (con: Tax profile, AR configuration, AP configuration, Credit control), Operation Config (con: Contract Information, Compliance Information, Relationship, Network Membership) | `VIEAIRVNHAN` | — | — |
| PV-009 | 10 | Ops | Mở View Partner Detail | Cùng danh sách tab như UI-006 | `VIEAIRVNHAN` | — | — |
| BV-001 | 06 | Bộ lọc trống | Bấm Search | Trả Partner của mọi Status, sắp xếp mới nhất trước: cột Create on giảm dần (xem mục 2.2, cần tester xác nhận) | — | P1 | PASS |
| BV-007 | 06 | Bộ lọc trống | Bấm Search | Thứ tự mới nhất trước: Create on giảm dần (xem BV-001) | — | P2 | PASS |
| BV-011 | 08 | — | Truy cập trực tiếp `/partner-management/partner-detail/NONEXISTENT999` | Form General Info rỗng; Partner Roles và Role Detail hiển thị "No results found" | `NONEXISTENT999` | — | — |
| BV-015 | 08 | Partner có dữ liệu Tax profile | Mở tab Financial Profile | 4 tab con: Tax profile, AR configuration, AP configuration, Credit control; Tax profile có bảng (Tax ID, Tax Residency, VAT / GST Rate, Billing Address, Country, Default Tax ID, Tax Exemption Certificate, Updated On, Updated By); AR configuration có 8 trường; AP configuration có 4 trường và bảng 7 cột; Credit control có bảng 6 cột (mở rộng 2026-11-21, chỉ kiểm tên trường/cột) | `P_2610_0001` | P2 | PASS |
| BV-016 | 08 | Partner bất kỳ | Mở tab Operation Config | 4 tab con: Contract Information, Compliance Information, Relationship, Network Membership; Contract Information có bảng (#, Beneficiary Name, Contract Type, Effective Date, Expiry Date, Auto-renewal, Scanned Document, Contract Status, Updated On, Updated By); Compliance Information có 5 trường (không kiểm 'LLC') và bảng License Details; Relationship có bảng 10 cột; Network Membership có bảng 11 cột (mở rộng 2026-11-21) | `P_2610_0001` | P2 | PASS |
| WV-001 | 09 | Có Partner Active | Lọc Status Active, chọn dòng Active, mở Change Status (chỉ xem, không chọn) | Partner có trong kết quả; View Detail và Edit Partner khả dụng; Change Status liệt kê Active, Inactive, Blacklisted | Status: Active | P2 | PASS |

### 4.2 Clarify (4) – chưa viết test, cần xác nhận

| Mã TC | Vấn đề phát hiện | Câu hỏi |
|---|---|---|
| BV-008 | Dựa vào `record_stat = 'O'`, "dòng đã xóa không hiển thị", có hình minh họa; Note: chưa có chức năng Xóa. Khó kiểm trên UI | CL-03 |
| BV-006 | UI không có bộ lọc Partner Role (tester chưa trả lời) | Bỏ TC hay đổi thành kiểm cột Partner Role ở bảng Partner Roles |
| PV-001 | Chưa có nguồn tham chiếu tổng số Partner để kết luận "thấy toàn bộ" (cần API hoặc DB). Tester Q8: hiện không test role | Chờ spec API hoặc bỏ |
| DI-004 | Partner Code/Name chỉ hiển thị ở tab General Info, các tab khác không lặp lại | Hỏi tester: "nhất quán trên mọi tab" kiểm bằng cách nào |

### 4.3 Blocked (9) – cần role khác Operation hoặc dữ liệu chưa có

| Mã TC | Role cần | Manual |
|---|---|---|
| PV-002 | Manager | PASS |
| PV-003 | Sales | **FAIL** (đồng thời Bug-known) |
| PV-004 | Finance/Billing | PENDING |
| PV-005 | Sales | **FAIL** (đồng thời Bug-known) |
| PV-006 | Sales | PENDING |
| PV-007 | Finance/Billing | PENDING |
| PV-008 | User không có quyền module Partner | PENDING |
| WV-002 | Dữ liệu Partner Inactive (chưa có: 52 Partner đều Status `A`; đổi trạng thái là thao tác ghi) | PASS |
| WV-003 | Dữ liệu Partner Blacklisted (như WV-002) | PASS |

### 4.4 Bug-known, Stale, Manual-only (3)

| Mã TC | Trạng thái | Lý do |
|---|---|---|
| FV-003 | Ready (hết Bug-known 2026-11-21: bảng hiện nhãn trên oxenone-admin; còn lỗi ở View Detail và Blacklisted, xem CS-009) | Tester xác nhận (Q2, Q3): cột Status phải hiện "Active" nhưng UI hiện `A`; tương tự Company Type hiện `CORPORATION` thay vì "Corporation", ở cả bảng Search và General Info. Viết test với kết quả mong đợi đúng và gắn `test.fail()` kèm annotation. Chưa có BugID. Cũng chưa có Partner Inactive/Blacklisted để kiểm lọc |
| BV-009 | Stale | Tester trả lời Q1: để trống Status thì trả tất cả, mâu thuẫn với "mặc định chỉ Active". Đề nghị tester xóa hoặc sửa TC |
| DI-003 | Manual-only | Tester trả lời Q5: bỏ qua, xem tại audit log |

## 5. Dữ liệu và tiền điều kiện

| Dữ liệu | Dùng bởi | Nguồn | Đã xác nhận tồn tại? |
|---|---|---|---|
| Partner `VIEAIRVNHAN` (Vietnam Airlines JSC, Tax Code `0100107518`, Company Type Corporation, Status `A`, 1 role Airline) | FV-001, FV-004, BV-010 | UI TEST 2026-11-16 (thay `P_2606_0001` không tồn tại) | ✔ 2026-11-16 |
| Partner `P_2606_0042` (Active, tên 'Toan Pro') | BV-002 | TC | ❓ |
| Partner `P_2606_0004` | UI-006 | TC | ❓ (UI-006 đang Clarify) |
| Mã số thuế `0100107518` | FV-004 | UI TEST 2026-11-16 (thay `Tax-0909123`) | ✔ 2026-11-16 |
| Partner `P_2610_0001` (3 vai trò; Tax profile có dữ liệu) | BV-012, BV-015, BV-016 | Tester Q9; UI TEST 2026-11-18 | ✔ 2026-11-18 (P_2610_0002..0006 chưa xem) |
| Partner có Status Inactive / Blacklisted | WV-002, WV-003 | Cần xác định | ❓ |
| Partner có nhiều role / địa chỉ / liên hệ | BV-012..014 | Cần xác định | ❓ |
| Loại công ty `LLC` có dữ liệu | FV-005 | TC | ❓ |

Dữ liệu trên phải khai báo trong `test-data/partner/partner.json`; nếu thiếu → `test.skip` kèm lý do (Constitution #8).

## 6. Làm rõ (CLARIFY)

| Mã | Câu hỏi | TC | Trả lời | Người / ngày |
|---|---|---|---|---|
| CL-01 | Bộ lọc thật trên UI gồm những trường nào? (Mã, Tên, Status, Loại công ty, Mã số thuế, Partner Role…) | UI-001, FV-004, BV-006 | Đã quan sát: 5 bộ lọc (Partner Code, Partner Name, Status, Tax Code, Company Type); không có Partner Role. Cần quyết định BV-006 | Mục 2.2, 2026-11-16 |
| CL-02 | Cấu trúc tab chi tiết thực tế: 12 tab phẳng hay nhóm Financial Profile / Operation Config? UI tiếng Việt hay tiếng Anh? Credit control đã có chưa? | UI-006, PV-009, BV-015, BV-016 | Ngôn ngữ cố định English. Đã quan sát 5 tab và 8 tab con (Financial Profile gồm cả Credit control; Operation Config); cấu trúc là nhóm, không phải 12 tab phẳng. Chưa kiểm nội dung tab con khi có dữ liệu | Chủ dự án + quan sát UI, 2026-11-16 |
| CL-03 | `record_stat='O'` quan sát được trên UI thế nào? Có thể bỏ TC này khỏi UI? | BV-008 | | |
| CL-04 | Mặc định khi trống Status: hiện tất cả hay chỉ Active? | BV-001, BV-009 | Trống Status = tất cả Status. BV-009 lỗi thời | Tester, 2026-11-18 |
| CL-05 | "Partner không tồn tại" trên UI hiển thị gì và truy cập bằng cách nào? | BV-011 | Truy cập trực tiếp URL; View Detail rỗng (đã quan sát) | Tester, 2026-11-18 |
| CL-06 | BV-004 ghi input 'NONEXISTENT1000' nhưng bước dùng 'NONEXISTENT999': dùng giá trị nào? (Đề xuất: sinh chuỗi ngẫu nhiên `AUTO_` không tồn tại) | BV-004 | Dùng một giá trị nhất quán; Excel v2 dùng `NONEXISTENT999` | 2026-11-18 |
| CL-07 | Cột "Role" của nhiều TC ghi "Operation, Manager, Sales, Finance": Ops chạy hợp lệ chứ? | nhiều TC | Chạy bằng Operation, hiện không test role | Tester, 2026-11-18 |
| CL-08 | "Không dùng được cho giao dịch mới / hạn chế giao dịch" kiểm trên UI bằng cách nào (nút nào bị ẩn/vô hiệu)? | WV-002, WV-003 | Không tạo được Quotation/Inquiry/Order cho Partner đó; Change Status: Active↔Inactive, Active→Blacklist, Inactive→Blacklist, Blacklist→Active/Inactive. Cần spec riêng (thao tác ghi) | Tester, 2026-11-18 |
| CL-09 | DI-002: nguồn dữ liệu chuẩn để so sánh là gì? (Đề xuất: giá trị Partner mẫu cố định trong `test-data`) | DI-002 | Dùng `VIEAIRVNHAN` làm Partner mẫu (Partner Name, Tax Code) | 2026-11-18 |
| CL-10 | Partner Role (BV-006) và Status 'Blacklisted' có tồn tại với đúng tên trên UI? | BV-006, FV-003 | Có Active/Blacklisted/Inactive. Partner Role không phải bộ lọc | Quan sát UI, 2026-11-16 |

## 7. Cần cập nhật TC (gửi tester)

| Mã TC | Vấn đề | Đề xuất |
|---|---|---|
| BV-004 | Input và bước dùng hai giá trị khác nhau | Thống nhất một giá trị |
| BV-015, BV-016 | Tiêu đề sao chép từ TC khác | Sửa tiêu đề cho đúng nội dung |
| BV-016 | Lỗi chính tả "Opertaion Config" | Sửa |
| BV-003..005 | Cùng một tiêu đề cho ba TC | Phân biệt bằng trường kiểm (Code/Name/Tax Code) |
| BV-011 | Bước dạng API trong sheet UI | Chuyển sang nhóm API hoặc viết lại bước UI |
| BV-008 | Diễn đạt "1 dòng" lặp (có thể do dịch máy), phụ thuộc DB | Viết lại hoặc chuyển Manual-only |
| UI-006 | Ghi chú cũ "test lại 26/06/2026" | Cập nhật kết quả test lại |
| Nhiều TC | Dùng nhãn tiếng Việt (tên tab, tên cột, nút) trong khi UI chạy English | Viết lại bằng nhãn English đúng như UI (xem mục 2.1) |
| FV-001 | Ghi Partner Code **khớp chính xác**; yêu cầu mới là chứa, không phân biệt hoa thường (chủ dự án xác nhận 2026-11-16) | Sửa TC theo FR-PS-04 |
| FV-004 | Tax Code khớp chính xác, đúng với UI; chỉ dữ liệu `Tax-0909123` không tồn tại | Chỉ đổi dữ liệu (mục 5) |
| BV-003..005 | Ghi "No records found"; UI hiện "No results found" | Sửa chuỗi trong TC |
| UI-003, BV-012..014 | Ghi 5/10/20/50/100 dòng mỗi trang; UI chi tiết có 10/20/30/40/50 | Kiểm tra màn Search rồi sửa TC |
| BV-006 | Dùng Partner Role làm bộ lọc, UI không có | Bỏ hoặc chuyển sang kiểm cột Partner Roles ở màn chi tiết |
| FV-001, BV-002, BV-010, DI-002 | Dữ liệu `P_2606_xxxx` không thấy trên TEST | Thay bằng Partner thật (xem mục 5) |
| UI-002 | Chỉ liệt kê 4 cột; UI có 10 cột | Cập nhật danh sách cột |
| UI-006, PV-009 | Liệt kê 12 màn hình con phẳng; UI gom thành 5 tab (Vai trò nằm trong General Info; Financial Profile và Operation Config mỗi tab có 4 tab con). Đủ 12 mục, chỉ khác cách gom; tên "Relationship network"/"Network" trên TC là "Relationship"/"Network Membership" trên UI | Viết lại danh sách theo cách gom và tên của UI |
| FV-003, UI-002, DI-002 | Bảng Search và General Info hiện mã `A`, `CORPORATION` | Mở bug (tester xác nhận Q2, Q3), gắn BugID cho FV-003 |
| BV-001, BV-007 | Ghi sắp xếp theo `partner_id` | Sửa thành Partner Code giảm dần (Q4) |
| BV-009 | Lỗi thời (mâu thuẫn Q1) | Xóa hoặc sửa |
| DI-003 | Cần created_by/at, updated_by/at ở General Info | Chuyển Manual-only, xem audit log (Q5) |
| WV-001..003 | Ghi nút "Vô hiệu hóa/Danh sách đen/Kích hoạt" | Dùng nút thật: View Detail, Edit Partner, Change Status (Active, Inactive, Blacklisted) |

## 8. Thống kê trạng thái (43 TC UI)

| Ready | Clarify | Blocked | Bug-known | Stale | Manual-only | Done |
|---|---|---|---|---|---|---|
| 27 | 4 | 9 (7 chờ tài khoản role, 2 chờ dữ liệu Inactive/Blacklisted) | 1 | 1 | 1 | 0 |

Thay đổi theo thời gian (số TC Ready / Clarify / Blocked):
- Bản 0.1 (chỉ đọc TC): 28 / 8 / 7.
- Bản 0.2 (đối chiếu UI 2026-11-16): 21 / 15 / 7.
- Bản 0.3 (sau trả lời tester 2026-11-18): 27 / 4 / 9, kèm 1 Bug-known, 1 Stale, 1 Manual-only.

Còn Clarify: BV-006 (bộ lọc Partner Role không có trên UI), BV-008 (record_stat), PV-001 (chưa có nguồn tham chiếu tổng số Partner), DI-004 (nhất quán code/name giữa các tab).

Ước lượng: 27 TC Ready cộng FV-003 (Bug-known, viết với `test.fail()`) là 28/43 viết được ngay (≈ 65%). Nếu có tài khoản role khác (Q10) thì thêm PV-002..008 (7 TC).

## 9. Tiêu chí hoàn thành

- [~] CL đã trả lời phần lớn (Q1–Q10, 2026-11-18); còn BV-006, BV-008, PV-001, DI-004.
- [ ] Dữ liệu mục 5 xác nhận tồn tại trên TEST.
- [ ] Mỗi TC `Ready` có test pass 5/5, tên `TC-PRS-xxx-nnn <mô tả>`.
- [ ] Danh sách "Cần cập nhật TC" đã gửi tester.
- [ ] Trạng thái từng TC trong mục 4 được cập nhật; process log ghi nhận.
