# A10 Document – kết quả chạy (tạm dừng 05/12 17:25, chạy tiếp 06/12)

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
| Còn lại | Chưa chạy | Xem mục Việc còn lại |

## Bug (nháp, chưa vào log tổng)

| Mã | Mức | Mô tả |
|---|---|---|
| BUG-DOC-01 | Thấp | Create Document Type: Allowed File Types và Max File Size có dấu * nhưng để trống không báo lỗi tại ô, chỉ hiện toast chung "Request data is required" |
| BUG-DOC-02 | Thấp | Create Document Type: lỗi bắt buộc ở tab Sharing & Access (Visibility Default) không đánh dấu trên tab, người dùng đứng ở tab General không biết vì sao không lưu được |
| BUG-DOC-03 | Thấp | Document Detail tab Metadata & General: "Uploaded By" trống (Version History vẫn hiện test1) |
| BUG-DOC-04 | Thấp | Document Type mới tạo: Updated By / Updated Date trống trên danh sách, bản ghi mới nằm cuối trang 2 thay vì đầu |

## Cần xác nhận

- Chứng từ Locked do chính test1 sở hữu (vd DOC_2612_0040) vẫn hiện nút "Unlock Request"; chứng từ của operator01 (DOC_2612_0046) hiện nút "Unlock" cho test1. Cần biết test1 có vai Manager/Admin không trước khi ghi bug.

## Việc còn lại (06/12)

1. DOC-CF-05, DOC-CF-06.
2. Cần Trinh gắn file thật (gom hỏi một lần): 1 PDF nhỏ, 1 DOCX, 1 XLSX, 1 file sai định dạng (.txt/.png), 1 file > 10MB, 1 file 0 byte, 11 file để thử giới hạn 10; gắn vào Shipment AUTO_ của A8. Phục vụ DOC-UL-01..10, DOC-WS-04, DOC-AP-01..04.
3. Sau khi có chứng từ AUTO_: Download (DL-01..04, MaxFilesPerZip = 5 nên thử 6 file ra 2 Part), Lock/Unlock (LK-01..03), Transfer (TR-01..04), Audit (VH-02).
4. Cần user thứ hai (operator01) cho LK-04, UR-01..04, TR, WS-05: hỏi Trinh tài khoản.
5. Approval: tạo Document Type có Require Approval + Approval Matrix, upload, gửi Trinh mã chứng từ để duyệt.
