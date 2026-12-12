# A10 Document – bộ case P1 (bản nháp, 05/12)

Nguồn: "TestCase Document.xlsx" (202 case, 160 P1 theo file cũ) và "TestCase Document-Config.xlsx", chỉ tham khảo (Trinh: testcase cũ chưa đúng). Bộ dưới đây chọn theo rủi ro release và sẽ chỉnh theo màn thật trên TEST sau khi khảo sát. Case nào màn thật không có chức năng → ghi "Không áp dụng" kèm lý do, không ghi bug.

Ký hiệu: [F] cần gắn file thật (Trinh làm); [U2] cần user thứ hai (không phải Owner); [D] cần Trinh duyệt.

| # | Mã A10 | Màn | Nội dung | Ref cũ | Cần |
|---|---|---|---|---|---|
| 1 | DOC-CF-01 | Document Config | Admin mở Document Type Search, Create, Global Config | TC_CF_GEN_011, GLB_001 | |
| 2 | DOC-CF-02 | Document Config | Tạo Document Type AUTO_ thành công, ID tự sinh | CF_META_001, 032 | |
| 3 | DOC-CF-03 | Document Config | Validation: Type Name trống, Category trống, trùng tên | CF_META_010, 011, 003 | |
| 4 | DOC-CF-04 | Document Config | Max File Size = 0 / âm / vượt Global Max bị chặn | CF_META_012..014 | |
| 5 | DOC-CF-05 | Document Global Config | Giá trị không hợp lệ (0, âm, rỗng) bị chặn | CF_GLB_013, 016 | |
| 6 | DOC-CF-06 | Document Config | Disable Document Type, không còn chọn được khi upload | CF_LIST_022, 040 | |
| 7 | DOC-WS-01 | Workspace | Mở màn, lưới đủ cột, tìm trống ra danh sách | GW_001, 007 | |
| 8 | DOC-WS-02 | Workspace | Tìm theo Shipment No / tên file; không có kết quả → empty state | GW_004, 006 | |
| 9 | DOC-WS-03 | Workspace | Click dòng → Document Detail, metadata + preview bản Active | GW_020, 025 | |
| 10 | DOC-WS-04 | Workspace | Preview PDF / ảnh / Office | GW_021 | F |
| 11 | DOC-WS-05 | Workspace | URL chứng từ ngoài quyền → "Không có quyền" | GW_016 | U2 |
| 12 | DOC-UL-01 | Upload | Upload 1 file hợp lệ, loại mặc định Unspecified, tạo V1 Active | UL_001 | F |
| 13 | DOC-UL-02 | Upload | Upload nhiều file (≤10) một lần | UL_004 | F |
| 14 | DOC-UL-03 | Upload | File thứ 11 bị chặn (tối đa 10) | (mới) | F |
| 15 | DOC-UL-04 | Upload | File sai định dạng bị chặn | UL_022 | F |
| 16 | DOC-UL-05 | Upload | File vượt Max File Size bị chặn | UL_023 | F |
| 17 | DOC-UL-06 | Upload | File rỗng 0 byte bị chặn | UL_030 | F |
| 18 | DOC-UL-07 | Upload | Upload trùng → cảnh báo; Continue / Cancel | UL_010..012 | F |
| 19 | DOC-UL-08 | Upload | Upload từ tab Documents trên Shipment / Job, hiện trên Workspace sau refresh | UL_028 | F |
| 20 | DOC-UL-09 | Upload | Upload Version mới: V2 Active, V1 Archived; Change Log trống bị chặn | UL_014, 018 | F |
| 21 | DOC-UL-10 | Upload | Upload vào entity Locked/Completed bị chặn | UL_006 | F |
| 22 | DOC-DL-01 | Download | Tải 1 file → file gốc | DL_005 | |
| 23 | DOC-DL-02 | Download | Tải ≥2 file → ZIP đúng tên | DL_006 | |
| 24 | DOC-DL-03 | Download | Không chọn file → nút tải disabled | DL_002 | |
| 25 | DOC-DL-04 | Download | Download Full Set từ Shipment | DL_009 | |
| 26 | DOC-VH-01 | Version/Audit | Version History đủ phiên bản, mới nhất trên cùng | VH_001, 003 | |
| 27 | DOC-VH-02 | Version/Audit | Audit Trail ghi upload / download / lock | VH_006, 013 | |
| 28 | DOC-LK-01 | Lock | Owner Lock 1 chứng từ | LK_001 | |
| 29 | DOC-LK-02 | Lock | Chứng từ Locked: chặn Upload Version / sửa metadata | LK_010 | |
| 30 | DOC-LK-03 | Lock | Owner Unlock trực tiếp | LK_012 | |
| 31 | DOC-LK-04 | Lock | Non-owner không Lock/Unlock được | LK_005, 015 | U2 |
| 32 | DOC-UR-01 | Unlock Request | Non-owner gửi Unlock Request (có/không lý do) → Pending | UR_001, 004, 005 | U2 |
| 33 | DOC-UR-02 | Unlock Request Approval | Owner thấy request, Accept → mở khóa | UR_008, 009 | U2 |
| 34 | DOC-UR-03 | Unlock Request Approval | Owner Reject → vẫn Lock | UR_010 | U2 |
| 35 | DOC-UR-04 | Unlock Request Approval | Requester chỉ xem; người khác không duyệt được | UR_013, 014 | U2 |
| 36 | DOC-AP-01 | Pending Approval | Chứng từ cần duyệt xuất hiện trong Pending Document Approval | AP_001 | F |
| 37 | DOC-AP-02 | Pending Approval | Approve → Active, bản cũ Archived | AP_010 | F, D |
| 38 | DOC-AP-03 | Pending Approval | Reject bắt buộc comment; Reject → Rejected, bản Active giữ nguyên | AP_012, 013 | F, D |
| 39 | DOC-AP-04 | Pending Approval | Maker tự duyệt bị chặn | AP_002 | F |
| 40 | DOC-TR-01 | Transfer Ownership | Transfer 1 chứng từ sang user khác, Owner mới hiển thị | TR_001, 002 | U2 |
| 41 | DOC-TR-02 | Transfer Ownership | Chứng từ Locked không Transfer được | TR_005 | |
| 42 | DOC-TR-03 | Transfer Ownership | Transfer hàng loạt | TR_006 | U2 |
| 43 | DOC-TR-04 | Transfer Ownership | Owner cũ mất quyền Owner sau Transfer | TR_012 | U2 |

Không chọn đợt này: Visibility Public/Portal (Customer portal ngoài phạm vi), Auto Lock/Auto Handover/Escalation (cần job nền, cấu hình rule), So sánh diff nội dung, giới hạn 50/500 file ZIP, cronjob xóa file tạm, Master Document.
