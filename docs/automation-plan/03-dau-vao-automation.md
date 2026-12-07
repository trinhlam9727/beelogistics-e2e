# Đầu vào automation (07/12/2026)

Bản Markdown của tab "Đầu vào automation" trong Claude Doc https://claude.ai/artifact/KvydfuUGRK6hbiuGU9rLXX. Doc là nguồn sự thật.

## 1. Mapping Inquiry – Quotation

Theo tài liệu mapping 07/12 (`docs/qa-release-0812/mapping-stage-inquiry-quotation.md`): Inquiry có 3 lớp (status, stage, status chi tiết), không có stage Closed. Quotation và Inquiry chuyển WON khi Shipment đầu tiên được tạo (Trinh chốt 07/12). Các bảng này là đầu vào cho `rules/state-machine.xlsx` (TC-IQ).

## 2. Smoke 117 màn hình

- Màn đã biết là Coming soon, ghi known-issue để không báo fail giả: Payment Proposal Search, Payment Voucher (Search, Create). Payment request từ SOA mở được nhưng Save báo "API not available yet".
- Lần quét đầu (SMOKE-MENU-01) chạy chế độ ghi baseline: màn 403, 500, Coming soon được ghi lại để Trinh duyệt thành known-issue.
- Role: GĐ1 quét bằng test1; GĐ4 quét theo từng role (sales, ops, finance, admin) khi có tài khoản riêng.

## 3. E2E FCL, LCL, Air

| Sample | Luồng | Tuyến, hàng | Trạng thái đầu vào |
| --- | --- | --- | --- |
| C00001193 | FCL xuất | VNSGN → GBSOU, 1 x 20GP, 368 CTN, 4.500 KG, 20 CBM; khách DANASGN, carrier ONE | Đủ, đang chạy trong smoke |
| C00001224 | LCL xuất | VNSGN → GBSOU, 1 x 40GP gom 2 HBL (FGL 20,8 CBM, Danavi 35,7 CBM), ONE | Đủ, đang chạy trong smoke |
| C00001240 | Air nhập | LKCMB → VNSGN, 62 PKG, 181 KG, CW 181 | Đủ số kỳ vọng, chưa chạy trên TEST |
| C00001266 | Air xuất (sample chuẩn đề xuất) | VNHAN → USCMH (TEST dùng USIND), 105 CTN, GW 1.576,5 KG, 8,738 CBM, CW 1.576,5 | Đã chạy tay 05/12 tới Job AIR-2612-0008 |
| C00001272, PRE ALERT | Chưa rõ | Chưa đọc | Chờ Trinh chọn |

**Luồng LCL đang chạy được trên TEST:** từng Order LCL đi Inquiry → Quotation → Order → Receive (Ready) → Consol Schedule (ETD + transit, ETA tự tính) → Consol Batch attach các Order → Convert thành Consol, sinh BC, Shipment, Job → Parties → phí Consol → Allocation AP By CBM → Mark Billable. Carrier Booking (`/booking/carrier-booking`, bắt buộc đính file) tạo riêng và gắn vào Consol sau khi có Consol; vị trí trong luồng chuẩn chờ Trinh chốt.

**Air C00001266:** MAWB 006-25303773, Vietnam Airlines trên TEST; AP 1.576,5 KG × 165.750 VND = 261.304.875 VND; AR Asmara Americas 11.514,90 USD (6 phí). Luồng: Inquiry → Cargo Acceptance → Accept → Quotation → Order → BC → Shipment → Job.

**Cargo Acceptance:** rule ở System Administration › Sales Config › Cargo Acceptance (`/sale-management/cargo-acceptance`), phải có rule Air; đánh giá từng Inquiry ở Manual Reviewing (`/sale-management/reviewing-inquiry`) trước Accept. Thiếu bước này app báo INQUIRY_NOT_READY.

## 4. Billing

- Tỷ giá: mọi quy đổi khác loại tiền dùng **Selling** trong master tỷ giá theo ngày chứng từ / Value date (Trinh chốt 07/12), cả thu chéo tiền.
- Làm tròn (đề xuất cho oracle): quy đổi từng dòng rồi cộng; VND tới đồng, USD tới 0,01; VAT theo dòng.
- Chênh lệch tỷ giá khi thu chéo tiền (Trinh duyệt 07/12 23:29): cho override tỷ giá Value date, mặc định khóa, chỉ Accountant sửa, bắt buộc lý do, chỉ ở Draft, chặn lệch quá ±2% so với Selling, ghi audit log.

| Màn hình | Tình trạng trên TEST 07/12 | Sample | Automation |
| --- | --- | --- | --- |
| AR/AP Invoice | Có, Issue được | AR USD INV-2611-0007, INV-2612-0003; AR VND INV-2612-0002; AP INV-00897 (chưa có AP USD) | GĐ3 |
| SOA | Có; Create payment request Save báo "API not available yet" | SOA-2611-0011, SOA-2611-0006 | GĐ3 |
| Receipt | Có; cần Bank account (test1: "12121234 - Cty TNHH VAN HAI - bankvanhai"); Post receipt USD còn lỗi CORS/401 | RCP-2612-0003, RCP-2612-0004 | GĐ3 |
| VAT Invoice | Có; BUG-VAT-01 (tỷ giá USD), BUG-VAT-03 (ngày VAT) | VAT-DRAFT-2612-0002 | GĐ3 |
| Payment Proposal Search, Payment Voucher | Coming soon, ngoài release | | Không làm |
| Bút toán | Không có, theo thiết kế | | Không làm |

## 5. Trạng thái mong đợi Shipment, Consol, Job, Task, Event

| Đối tượng | Trạng thái | Chuyển hợp lệ | Ghi chú, bug |
| --- | --- | --- | --- |
| Shipment | Status NEW, CANCELLED; Stage CREATED → EXECUTING → DELIVERED → BILLING → CLOSED | Cancel cần lý do; Stage đi theo tiến độ Job | Stage không tự chuyển (BUG-STS-02); Cancel detach Job, Job đó add được vào Shipment khác (Trinh chốt 07/12; app chưa detach, BUG-STS-08) |
| Consol | DRAFT → LOCKED → CLOSED (có SI_SUBMITTED) | Close chỉ từ LOCKED (BR-CSL-03) | Close được từ DRAFT (BUG-STS-01); LOCKED, CLOSED vẫn sửa được (BUG-STS-07) |
| Consol Batch | OPEN, EXPIRED, CONVERTED | Convert từ OPEN; Cancel có trong release | Thiếu Cancel (BUG-CSL-01); Cancel Batch không cascade |
| Job | NEW | Close, Reopen, Cancel có trong release (Trinh chốt 07/12) | Hiện chỉ có NEW (BUG-STS-04) |
| Task | PENDING ↔ COMPLETED | Deadline = ngày tạo + 2 | |
| Event | NEW, PENDING, COMPLETED | Milestone theo Event chính; COMPLETED không bắt buộc Event date (Trinh chốt 07/12) | BUG-STS-05 đã loại |

## 6. Còn chờ Trinh

1. Sample thêm cho FCL, LCL (C00001272, PRE ALERT hay sample khác).
2. Role quét menu: test1 ở GĐ1, theo role ở GĐ4.
3. Vị trí Carrier Booking trong luồng LCL.
4. Chốt C00001266 là sample Air chuẩn.
5. Ma trận quyền nhóm P2 (Tariff, Document, Rate & Cost, System Admin): chưa có file; nếu không có, GĐ4 dựng nháp từ kết quả quét menu theo role.

## 7. Chỗ lấy dữ liệu cho các spec (cập nhật 07/12 23:50)

| Cần cho | Nằm ở | Ghi chú |
| --- | --- | --- |
| `e2e-air.spec.ts`: 6 dòng AR + partner của C00001266 | `test-data/smoke-e2e.ts` → `AIR_C00001266` (`ar`, `ap`, `apAgentUsd`, `parties`, `arExpected`) | AR tổng 11.514,90 USD, Zero rated. Mã đã thấy trên TEST: AIR_FREIGHT, HANDLING, CUSTOMS_CLEARANCE; Trucking, Pallet, Import Service để `code: ''`, spec tìm theo `search` và ghi lại mã thật ở lần chạy đầu |
| `e2e-air.spec.ts`: partner và phí C00001240 | `test-data/smoke-e2e.ts` → `AIR_C00001240` | Khách FASGARBHA; đại lý Power Freight Lanka chưa có trên TEST nên dùng proxy EDGWORMNC (`proxy: true`) |
| Billing UI | `docs/qa-release-0812/billing-0712/` (TC_RECEIPT-cap-nhat-0712.xlsx, TC-Receipt-VAT-PaymentProposal-Voucher-0712.xlsx, doi-chieu-TC_RECEIPT-vs-TC_RCP.xlsx) và mục 4 ở trên | Đã có trên main |
| Nhóm P2 (Tariff, Document, Rate & Cost, System Admin) | `docs/qa-release-0812/plan-test-toan-dien-A6.md`, `docs/qa-release-0812/ket-qua-vai/ket-qua-tariff-0712.md` | Chưa có ma trận quyền P2; GĐ4 dựng nháp từ kết quả quét theo role |
| Known-issue màn hình | `results/menu-baseline-test1.json` | Chỉ có sau lần chạy SMOKE-MENU-01 đầu tiên trên máy Trinh (cloud không vào được TEST). Chạy xong commit file này để Claude duyệt thành known-issue |
