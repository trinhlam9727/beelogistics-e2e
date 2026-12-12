# Khảo sát lại Document Management (A10) — 12/12/2026

Đối chiếu bộ BRD mới (18 file: Module tổng quan, BRD 1–8, 9, 9.1–9.8) với TEST https://oxenone-admin.alfinac.com/ (user test1, built-in browser trên máy Trinh) và kết quả A10 ngày 05/12, 08/12. Chỉ xem, không lưu dữ liệu mới trên TEST.

## 1. Thay đổi trên TEST so với lần test 08/12
| Màn | Thay đổi |
|---|---|
| Menu | Thêm nhóm "Base Request", "Report Management > Print Report" (RPT_OP_01..04) |
| Workspace | 398 chứng từ. Linked Entity Type 18 loại (BRD 7 nhóm), có Document ID filter, checkbox "Include Soft-Deleted" |
| Document Detail | Mới: nút "Add link" và tag "Primary" ở Linked Entity |
| Document Type Config | Tab "Template Config" ở màn chi tiết (System=Y): template theo Report dùng chung, Format "At generation", watermark theo trạng thái, QR chống giả. Form Create không có tab này |
| Document Type Config | Không còn thấy lối vào Global Settings (05/12 có) |
| Pending Approval | Có dữ liệu: APR_2612_0002 (DOC_2612_0105, approver test1, hạn 12/12, escalation 1) |
| Unlock Request | ULR_2612_0001..0004 của operator01 (REJECTED/APPROVED/APPROVED/PENDING) |

## 2. Lệch giữa BRD mới và TEST
| # | Chủ đề | BRD | TEST 12/12 | Xử lý |
|---|---|---|---|---|
| 1 | Workspace tìm kiếm | Ô Keyword ≥ 2 ký tự (Shipment No, HBL, MBL...) | Không có ô Keyword | BUG-DOC-14 / Q-DOC-10 |
| 2 | Cột lưới Workspace | Có Uploaded By, File Size, File Format, Valid Until, Custom Fields, Shipment Status | Không có 6 cột này | BUG-DOC-14 / Q-DOC-10 |
| 3 | Mở chi tiết | Tab mới | Cùng tab | Q-DOC-11 |
| 4 | Preview lỗi | Thông báo + nút Retry | Chỉ "Failed to load PDF document" | BUG-DOC-12 |
| 5 | Chứng từ tự sinh | Owner = System, Active + Locked, Unlock/Upload Version disabled | DOC_2612_0118: Owner test1, Unlock, Unlock Request, Upload New Version đều bật | BUG-DOC-11 |
| 6 | Banner bản lưu trữ | Chỉ khi xem bản Archived | Hiện trên bản Active duy nhất | BUG-DOC-10 |
| 7 | Chứng từ Locked | Nút Upload Version hiện disabled | Bị ẩn | Ghi chú TC_LK_023 |
| 8 | Visibility | Internal Only / Public / Private, mặc định Internal Only (9.4); BRD 1 dùng "Personal" | Internal / Public / Private, bắt buộc chọn | Q-DOC-04 |
| 9 | Định dạng file | PDF, JPG, PNG, XLSX, DOCX | PDF, DOCX, XLSX | Q-DOC-06 |
| 10 | Global Settings | MaxFilesPerZip 50, MaxTotal 500, MaxRowPerUpload 10 | 5, 50, không có MaxRowPerUpload; thêm HOUSE_DOCUMENT, DocumentHybridModeEnabled, BL/AWB Terms; không thấy lối vào | Q-DOC-05, BUG-DOC-16 |
| 11 | Workflow & Lock | Manual Lock mặc định bật, Auto-Lock, AutoLockRuleSet, SystemDocAlwaysLocked | Chỉ Manual Lock + Non-owner upload, mặc định tắt | Q-DOC-08 |
| 12 | Notification | Email disabled tới phase sau | "Email Alert (Configurable)" bật được | Q-DOC-09 |
| 13 | Template (9.6) | Upload mẫu, khai báo biến, Output Format theo từng Document Type | Template theo Report dùng chung, Format chọn lúc sinh | Q-DOC-07 |
| 14 | Master Document (9.8) | Có màn quản lý | Không có trong menu | Q-DOC-13 |
| 15 | Unlock Request | Reason không bắt buộc (BRD 6) / bắt buộc (Module) | Bắt nhập | Q-DOC-01 |
| 16 | Transfer Locked | BRD 8 tự mâu thuẫn (cho / không cho) | Mở được popup | Q-DOC-02 |
| 17 | Reject version | Về Draft (Module) / giữ Rejected (9.2) | Chưa chạy | Q-DOC-03 |
| 18 | Thông báo trùng tên Type | "Tên loại chứng từ đã tồn tại trong Category này" | "Duplicate type name." | Q-DOC-14 |
| 19 | Danh sách Unlock Request | Có Document Type, File Name, Owner | Thiếu 3 cột | TC_UR_019 |
| 20 | Linked Entity Type | 7 nhóm | 18 loại, nhãn "AP_INVOICE", "Đề nghị" chưa chuẩn | BUG-DOC-13 |

## 3. Bug cũ chạy lại 12/12
- BUG-DOC-03 (Uploaded By trống): còn lỗi.
- BUG-DOC-05 (Lock trên dòng mở popup rỗng): còn lỗi (DOC_2612_0117).
- BUG-DOC-07 (New Owner trống): còn lỗi.
- BUG-DOC-09 (Owner Name trống ở Transfer): còn lỗi.
- BUG-DOC-06 (tải nhiều file), 01, 02, 04, 08: chưa chạy lại.

## 4. Bug mới (BUG-DOC-10..16) — chi tiết trong docs/bugs/2026-12-08-A10-document.md

## 5. Rà 3 file testcase
Xem 3 file "... - ra-soat-1212.xlsx" cùng thư mục. Mỗi file có cột Rà soát 12-12 / Nội dung sửa / Đối chiếu TEST 12-12, sheet "Thay đổi 12-12", "Coverage BRD 12-12", "Câu hỏi cần chốt"; Precondition, Steps, Input, Expected, Note đã xuống dòng đánh số.
- TestCase Document: 202 → 218 TC (16 mới, 16 sửa, 6 cần chạy lại, 5 chờ BA).
- TestCase Document-Config: 181 → 185 TC (4 mới, 7 sửa, 1 cần chạy lại, 19 chờ BA).
- Document Template: 63 → 67 TC (4 mới, 2 sửa, 20 chờ BA vì TEST đổi thiết kế template theo Report). Sheet TestSuite cũ chép nhầm từ bộ Tariff, đã dựng lại.
- Sheet Tổng hợp: sửa công thức đếm lệch vùng (vd TC-Upload PASS chỉ đếm O2:O10), thêm cột Bypass và cột rà soát.
