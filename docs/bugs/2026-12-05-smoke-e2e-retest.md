# Chạy lại smoke E2E ngày 05/12/2026 (A1)

Môi trường TEST `https://oxenone-admin.alfinac.com/`, giao diện English. Lệnh: `npx playwright test tests/smoke --project=chromium --no-deps` trên máy Trinh. Dữ liệu tiền tố `AUTO_SMOKE`. Mã lỗi theo `docs/bugs/2026-12-04-smoke-e2e.md`.

## Kết quả

| Lượt | Giờ (VN) | Test | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2 | 12:25–12:31 | E2E-LCL-01 (chạy riêng) | Fail, chỉ ở bước 6 (assert mềm) | Chạy hết chuỗi tới Mark Billable; lệch duy nhất là phân bổ By CBM (BUG-SMOKE-15) |
| 1 | 12:21–12:24 | E2E-FCL-01 | Pass | Hết chuỗi tới Mark Billable, 5 dòng AR Billable |
| 1 | 12:21–12:24 | TC-AUTH-001 | Pass | |
| 1 | 12:21–12:24 | E2E-LCL-01 | Fail ở bước 0 | Tạo Inquiry Danavi báo thiếu Origin/Destination tuyến; chạy riêng thì qua. Nghi script chọn địa điểm chập chờn khi FCL và LCL chạy song song (2 worker), chưa phải lỗi app |

## Retest lỗi

| Mã | Kết quả 05/12 | Bằng chứng |
|---|---|---|
| BUG-SMOKE-11 (W/M ×1.000) | **Đã sửa trên TEST.** W/M Qty tự tính của CFS, HANDLING, OTHC = 20,8 (FGL) và 35,7 (Danavi), FCL = 20 | Q-2612-0054 (FCL), Q-2612-0055 (FGL), Q-2612-0056 (Danavi) |
| BUG-SMOKE-15 (By CBM tính theo KG) | **Còn lỗi, số y như 04/12.** Danavi 2.008,98 USD, FGL 1.246,02 USD; đúng phải 2.056,70 / 1.198,30 (3.255 × CBM / 56,5). Tổng 3.255 vẫn đúng | CSL_2612_0020 (SEA-2612-0044 Danavi, SEA-2612-0045 FGL) |
| BUG-SMOKE-13 (ETD/ETA không kế thừa vào Job) | Không tái hiện: Job FCL SEA-2612-0043 có ETD 2026-12-12 / ETA 2027-01-16; Job LCL có 2026-12-11 / 2027-01-15 | SEA-2612-0043..0045 |
| BUG-SMOKE-14 (Parties không kế thừa) | Không tái hiện: Job đủ Customer, Shipper, Consignee, Notify, Bill-to, HBL/Handling/Billing Agent, Carrier | SEA-2612-0043..0045 |
| BUG-SMOKE-09 (Job nhân CBM/KG với số kiện) | Cargo của Job đúng (425 / 5.482,5 / 20,8 và 424 / 8.860,4 / 35,7). Lưới Job của Consol trả rỗng ở các cột số nên chưa kết luận phần lưới | SEA-2612-0044/0045, CSL_2612_0020 |

## Ghi nhận khác

- AR SEA_FREIGHT của FGL = 1.329,27 USD, sample 1.329,33 USD (lệch 0,06); FCL 1.149,98 thay vì 1.150. Cùng hiện tượng làm tròn khi ô Margin tính lại (mục "Nghi lỗi" ngày 04/12).
- Số chứng từ lượt 1: INQ-2612-0044/0045, Q-2612-0053/0054, FASGARBHA-ORD_2612_0041, DANASGN-ORD_2612_0042, BC_2612_0041, SHP_2612_0037, SEA-2612-0043.
- Số chứng từ lượt 2: INQ-2612-0046/0047, FASGARBHA-ORD_2612_0043, DANASGN-ORD_2612_0044, SCH_2612_0007, BATCH_2612_0014, CSL_2612_0020, BC_2612_0044/0045, SHP_2612_0038/0039.
- Ảnh, trace của bước 6 LCL: `results/smoke-20261205/lcl-bug15-evidence/` trên máy Trinh (thư mục `results/` không vào Git).
