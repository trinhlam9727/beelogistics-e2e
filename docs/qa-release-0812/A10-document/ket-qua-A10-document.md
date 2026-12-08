# A10 Document – kết quả chạy (đợt 1: 05/12, đợt 2: 08/12 11:58–12:10)

Môi trường: TEST https://oxenone-admin.alfinac.com/, user test1, trình duyệt app Claude trên máy Trinh. Bộ case: [chon-case-P1-A10.md](chon-case-P1-A10.md).

## Thông tin màn thật (khảo sát 05/12)

- Document Workspace `/document/doc-management`: lọc Document ID, Linked Entity Type, Reference ID, Document Type, Status, Upload Date, Owner, Include Soft-Deleted Files. Nút: Download Document, Upload Document, Unlock, Unlock Request, Lock, Transfer Ownership. 328 chứng từ lúc 17:10. Dòng có nút Lock / Upload Version (Unlocked) hoặc Unlock / Unlock Request (Locked).
- Upload Document = popup "Upload New Document (Grid Batch)": Linked Entity (Type) gồm 15 loại (Shipment, Job, Booking, SI Document, Partner, Quotation, Freight job, Manifest document consol, Carrier Booking, Freight, Communication log, Consol batch, SOA, AP_INVOICE, AR Invoice), Linked Entity (ID), kéo thả tối đa 10 file, 10MB/file, loại mặc định **Unknown** (không phải "Unspecified").
- Document Detail mở cùng tab: nút Download Newest Version, Upload New Version Document; chọn Version; preview PDF; tab Metadata & General, Version History, Audit Log List (có Export Report).
- Pending Document Approval: cột Request ID, Document ID, Document Type Code, File Name, Version, Uploader, Assigned Approver, Due Date, Escalation Level, Status. Đang trống.
- Unlock Request Approval: Accept / Reject, lọc Requester (For Owner), "Display request list only (I'm requester)". Đang trống.
- Transfer Ownership: chọn Document (chỉ chứng từ mình sở hữu) rồi mới hiện form.
- Document Type Config: 4 tab General (Type Name, Category, Mandatory, System Generated, Allowed File Types chỉ có PDF/DOCX/XLSX, Max File Size, Service Scope, Applicable Module, Custom Fields), Workflow & Lock (Enable Manual Lock, Allow Non-owner upload version, Require Approval + Approval Matrix), Sharing & Access (Visibility Default bắt buộc: Internal/Public/Private; Public Audience), Notification.
- Document Global Settings: MaxFilesPerZip = 5, MaxTotalFilesPerDownload = 50, MaxZipSizeMB = 500, TempFileTTL = 15, EnableAutoHandover = false, RestrictToOwnerAndManager = true, TransferReasonRequired = true, DocumentHybridModeEnabled = true.

## Kết quả

| Mã | Kết quả | Ghi chú |
|---|---|---|
| DOC-CF-01 | Pass | Mở được Type Search, Create, Global Settings. Danh sách Type trống tới khi bấm Search |
| DOC-CF-02 | Pass | Tạo AUTO_A10_DOCTYPE01 (mã A), AUTO_A10_DOCTYPE02 (mã A_1): mã tự sinh, không trùng |
| DOC-CF-03 | Pass có lỗi | Type Name, Category báo "This field is required"; trùng tên báo "Duplicate type name.". Lỗi BUG-DOC-01, BUG-DOC-02 |
| DOC-CF-04 | Pass | Max File Size 0 và -5 bị chặn "Value must be a positive integer". Vế "vượt Global Max": không áp dụng (Global Settings không có biến max file size) |
| DOC-CF-05 | Chưa chạy | Global Settings dùng chung, chỉ thử validation không lưu |
| DOC-CF-06 | Chưa chạy | Disable AUTO_A10_DOCTYPE02 rồi kiểm tra dropdown Upload |
| DOC-WS-01 | Pass | Lưới đủ cột, tìm trống ra 328 dòng |
| DOC-WS-03 | Pass có lỗi | DOC_2612_0045 mở detail, preview PDF đúng. BUG-DOC-03 |
| DOC-VH-01 | Pass | Version History hiện "Version 1 (ACTIVE), Uploaded By test1" |
| DOC-VH-02 | Đang chạy | Audit Log có DOCUMENT_CREATED; còn kiểm tra download/lock |
| DOC-CF-06 | Pass một nửa | 08/12: tắt AUTO_A10_DOCTYPE02 → "Disable document type config successful", trạng thái Disable. Phần "không chọn được khi upload" cần file. BUG-DOC-08 |
| DOC-WS-02 | Pass | Lọc Reference ID CBN_2612_0004 → 1 dòng; Document ID DOC_2612_0040 → 1 dòng; SHP_2612_0042 → "No results found" |
| DOC-DL-01 | Pass | Detail DOC_2612_0056 "Download Newest Version" → Audit DOWNLOAD_PREPARE, batch DLB_2612_0004 (file tải về: Trinh xác nhận trong thư mục Downloads) |
| DOC-DL-02 | Fail | Chọn 2 file (DOC_2612_0055, 0056) bấm Download Document: không popup, không toast, Audit không có dòng tải. BUG-DOC-06 |
| DOC-DL-03 | Pass | Không chọn dòng nào → Download, Lock, Unlock, Unlock Request, Transfer đều disabled |
| DOC-LK-01 | Pass có lỗi | Chọn DOC_2612_0045, Lock → popup, Confirm → SUCCESS, lưới LOCKED, Audit DOCUMENT_LOCKED. Nút Lock trên dòng mở popup rỗng: BUG-DOC-05 |
| DOC-LK-02 | Một phần | Chứng từ Locked: nút Upload Version trên dòng bị ẩn; nhưng trên Detail "Upload New Version Document" vẫn mở form (chặn khi Submit chưa kiểm được, cần file). Form Version: file và change log trống → "This field is required" |
| DOC-LK-03 | Pass | Owner Unlock DOC_2612_0045 → SUCCESS, về UNLOCKED |
| DOC-LK-04 | Pass (chứng từ tự sinh) | test1 Unlock DOC_2612_0046 (SOA, operator01) → FAILED, lý do SYSTEM_DOCUMENT_LOCKED. Non-owner với chứng từ upload tay: cần user 2 |
| DOC-UR-01 | Pass một phần | Owner gửi Unlock Request chứng từ của mình → chặn "Document owner cannot create unlock request."; lý do bắt buộc (*). Chứng từ tự sinh → chặn "System generated document cannot be locked/unlocked." Non-owner gửi request cho chứng từ thường: cần chứng từ của user khác |
| DOC-TR-02 | Chưa kết luận | Transfer chứng từ Locked: popup vẫn mở, chưa thử Confirm (dropdown New Owner trống, BUG-DOC-07) |
| DOC-TR-01 | Blocked | New Owner không có lựa chọn nào (gõ "oper", "a" → No results found). BUG-DOC-07. New Owner và Reason bắt buộc: Pass |
| DOC-TR (non-owner) | Pass | Chọn chứng từ của operator01: Transfer Ownership disabled |
| DOC-VH-02 | Pass | Audit ghi DOCUMENT_LOCKED, DOCUMENT_DETAIL, PREVIEW_DOCUMENT, DOWNLOAD_PREPARE, VERSION_APPROVED |
| Còn lại | Chưa chạy | Xem mục Việc còn lại |

## Bug (nháp, chưa vào log tổng)

| Mã | Mức | Mô tả |
|---|---|---|
| BUG-DOC-01 | Thấp | Create Document Type: Allowed File Types và Max File Size có dấu * nhưng để trống không báo lỗi tại ô, chỉ hiện toast chung "Request data is required" |
| BUG-DOC-02 | Thấp | Create Document Type: lỗi bắt buộc ở tab Sharing & Access (Visibility Default) không đánh dấu trên tab, người dùng đứng ở tab General không biết vì sao không lưu được |
| BUG-DOC-03 | Thấp | Document Detail tab Metadata & General: "Uploaded By" trống (Version History vẫn hiện test1) |
| BUG-DOC-04 | Thấp | Document Type mới tạo: Updated By / Updated Date trống trên danh sách, bản ghi mới nằm cuối trang 2 thay vì đầu (sau khi sửa trạng thái thì có) |
| BUG-DOC-05 | Trung bình | Workspace: nút Lock trên từng dòng mở popup "Lock Document" rỗng (No results found), không khóa được; phải tick dòng rồi bấm Lock trên thanh công cụ |
| BUG-DOC-06 | Cao | Workspace: chọn ≥2 chứng từ bấm Download Document không có phản hồi (không ZIP, không thông báo, Audit không ghi). Tải từng file ở Detail thì được. Cần Trinh xem thư mục Downloads để chắc không có ZIP |
| BUG-DOC-07 | Cao | Transfer Ownership: dropdown New Owner không có user nào, không chuyển được quyền sở hữu |
| BUG-DOC-08 | Thấp | Document Type Config: công tắc Enable/Disable trên lưới đổi trạng thái ngay, không hỏi xác nhận (bấm nhầm là tắt loại tài liệu đang dùng) |
| BUG-DOC-09 | Thấp | Popup Unlock Request và Transfer Ownership: cột Owner Name trống; popup Lock: cột Lock Status vẫn UNLOCKED sau khi SUCCESS |

## Sự cố dữ liệu khi test

- 08/12 12:05:24 mình bấm nhầm tắt loại tài liệu **AR RECEIPT** (AR) trong Document Type Config; đã bật lại lúc 12:05:56. Trong 32 giây đó upload Receipt có thể không chọn được loại AR RECEIPT.

## Thông tin thêm 08/12

- DOC SHIPMENT WAREHOUSE có luồng duyệt: DOC_2612_0056 được sale01 duyệt (VERSION_APPROVED 11:02 08/12). Người duyệt hiện là sale01.
- DOC_2612_0053 (SHP_2612_0043) không có Document Type trên lưới: cần xem.

## Cần xác nhận

- Chứng từ Locked do chính test1 sở hữu (vd DOC_2612_0040) vẫn hiện nút "Unlock Request"; chứng từ của operator01 (DOC_2612_0046) hiện nút "Unlock" cho test1. Cần biết test1 có vai Manager/Admin không trước khi ghi bug.

## Tổng kết (08/12 14:45)

Trinh 08/12 14:43: "bỏ qua upload". Các case cần gắn file đánh dấu **Bỏ qua (Trinh 08/12)**: DOC-UL-01..10, DOC-WS-04, DOC-AP-01..04 (Pending Approval cần chứng từ mới upload), phần 2 của DOC-CF-06 và DOC-LK-02.

| Nhóm | Số case |
|---|---|
| Đã chạy | 22 (Pass 15, Pass có lỗi/một phần 6, Fail 1) |
| Blocked do bug | 1 (DOC-TR-01, BUG-DOC-07) |
| Bỏ qua theo Trinh (upload) | 15 |
| Chưa chạy, cần user thứ hai | 5 (DOC-WS-05, DOC-LK-04 non-owner, DOC-UR-02..04) và DOC-TR-03, 04 |
| Chưa chạy | DOC-CF-05 |

Bug: 9 (Cao 2: BUG-DOC-06 tải nhiều file, BUG-DOC-07 Transfer không chọn được New Owner; Trung bình 1: BUG-DOC-05; Thấp 6).

Đề xuất cho Go/No-Go: Document chưa đạt tiêu chí P1 (chạy < 90%, có 2 bug Cao). Upload, duyệt chứng từ và Unlock Request Approval chưa được kiểm trên TEST đợt này.
