# FMS – Mapping stage Inquiry ↔ Quotation (07/12)

Dec 7, 2026 · @Trinh

> Bản Markdown của Claude Doc "FMS – Mapping stage Inquiry ↔ Quotation (07/12)" (https://claude.ai/artifact/T4bBqoo8VDnKVsQy3VWSmY). Bản gốc là Doc; bản này chép lại để lưu vết trong repo.

Theo file thiết kế **inquiry status.xlsx** của Trinh, Inquiry có ba lớp: **Inquiry status** (NEW, REVIEWING, PRICING, QUOTING, WON, LOST, REJECTED, CANCELLED) → **Stage** → **Status chi tiết**, và không có stage Closed. Tạo Quotation từ Inquiry trên TEST đưa Inquiry status về PRICING (đúng thiết kế) nhưng **Stage vẫn Reviewing** (đúng ra là Pricing Preparation) và mất status chi tiết. Sau đó Inquiry đứng yên dù Quotation đi tới ACCEPTED, WON hay EXPIRED, và Quotation không lên WON khi đã có Order + Shipment. Tài liệu tách rõ app đang làm gì, mapping đề xuất, và các gap cần log bug hoặc hỏi BA.

## Hiện trạng trên TEST (kiểm 07/12, tài khoản test1)

**Tạo thử:** Inquiry `INQ-2612-0021` (AUTO\_SMOKE\_LCL, Reviewing/ACCEPTED, chưa có Quotation) → bấm Create Quotation ở Inquiry Management → API `quotation/create-by-inq` trả về `Q-2612-0068`, NEW/DRAFT, `inquiry_status_updated = Y`. Inquiry sau đó: **Stage = Reviewing (không đổi), Status = PRICING**. Màn hình tạo ngay, không có popup xác nhận.

**Inquiry NEW:** `INQ-2612-0042` (NEW) → nút Create Quotation vẫn bấm được, server chặn với thông báo "chưa được duyệt, chưa tạo được Quotation". Không có dữ liệu nào bị tạo.

**Master data (code-define) đang khai báo:**

| Đối tượng | Stage | Status thuộc stage |
| --- | --- | --- |
| Inquiry | Inquiry | NEW |
| Inquiry | Reviewing | REVIEWED, PENDING\_INFO, REJECTED, ACCEPTED, RISK\_REVIEW |
| Inquiry | PricingPreparation | COST\_REQUESTED, COST\_PENDING, COST\_RECEIVED, COST\_UPDATED, PRICING\_REJECTED, PRICING\_ACCEPTED |
| Inquiry | Quoting | APPROVAL\_PENDING, APPROVED, APPROVAL\_REJECTED, QUOTED |
| Inquiry | Negotiation | NEGOTIATING, WON, LOST |
| Quotation | NEW | DRAFT |
| Quotation | PRICING | COSTING, PRICING\_PREPARE |
| Quotation | QUOTATION | QUOTING, QUOTED |
| Quotation | NEGOTIATION | NEGOTIATION, ACCEPTED |
| Quotation | CLOSED | WON, LOST, CUSTOMER\_REJECT, EXPIRED |

Master TEST chưa có lớp Inquiry status, chưa có CANCELLED và FAIL. Bản ghi Inquiry chỉ có hai trường `inquiry_stage` và `inquiry_status`; trường status đang lẫn hai lớp (Inquiry NEW lưu NEW, Inquiry đã duyệt lưu ACCEPTED, sau khi tạo Quotation lưu PRICING).

**Thiết kế Inquiry status (file inquiry status.xlsx, Trinh 07/12):**

| Inquiry status | Stage | Status chi tiết |
| --- | --- | --- |
| NEW | Inquiry | NEW |
| REVIEWING | Reviewing | REVIEWED, PENDING\_INFO, ACCEPTED, RISK\_REVIEW |
| PRICING | Pricing Preparation | COST\_REQUESTED đến PRICING\_REJECTED |
| QUOTING | Quoting | APPROVAL\_PENDING, APPROVED, QUOTED (Sheet2 thêm APPROVAL\_REJECTED) |
| QUOTING | Negotiation | NEGOTIATING (Sheet2 thêm FAIL) |
| WON | Negotiation | WON |
| LOST | Quoting hoặc Negotiation | LOST |
| REJECTED | Reviewing | REJECTED (Sheet1 thêm Quoting / APPROVAL\_REJECTED) |
| CANCELLED | Stage lúc hủy | CANCELLED |

Quy tắc trong file: Lost chỉ từ Quoting/QUOTED hoặc Negotiation/NEGOTIATING (Sheet2 thêm FAIL); Cancel từ NEW, REVIEWING, PRICING, QUOTING; Delete chỉ khi NEW.

**Đối chiếu toàn bộ dữ liệu TEST (60 Inquiry, 156 Quotation, 122 Order):**

| Trạng thái Quotation (có Inquiry) | Số Quotation | Inquiry liên kết đang ở |
| --- | --- | --- |
| NEW/DRAFT | 11 | Reviewing/PRICING |
| PRICING/COSTING, PRICING\_PREPARE | 15 | Reviewing/PRICING |
| NEGOTIATION/ACCEPTED | 37 | Reviewing/PRICING |
| CLOSED/WON | 1 | Reviewing/PRICING |
| CLOSED/EXPIRED | 1 | Reviewing/PRICING |

- 50/60 Inquiry đang ở Reviewing/PRICING; 9 ở Inquiry/NEW; 1 ở Reviewing/ACCEPTED (nay đã thành PRICING sau lần tạo thử).
- 57 Order CONFIRMED đã có Shipment nhưng Quotation vẫn **ACCEPTED**. Chỉ 4 Quotation WON, đều tạo tháng 10/2026.
- Header Quotation có thanh 5 bước NEW → PRICING → QUOTATION → NEGOTIATION → CLOSED (WON · LOST), khớp master Quotation.

## Đề xuất mapping Inquiry theo Quotation

Nguyên tắc: sau khi Inquiry đã ACCEPTED, mỗi sự kiện của Quotation tự đẩy Inquiry sang đủ ba lớp Inquiry status / Stage / Status chi tiết theo file thiết kế. Cột "App hôm nay" là kết quả kiểm trên TEST 07/12 (stage / status đang lưu).

| # | Sự kiện | Quotation (Stage / Status) | Inquiry đề xuất (Inquiry status / Stage / Status) | App hôm nay (Inquiry) |
| --- | --- | --- | --- | --- |
| 1 | Tạo Quotation từ Inquiry ACCEPTED | NEW / DRAFT | PRICING / Pricing Preparation / COST\_REQUESTED | Reviewing / PRICING |
| 2 | Lưu Costing, đang chờ giá mua | PRICING / COSTING | PRICING / Pricing Preparation / COST\_PENDING | Reviewing / PRICING |
| 3 | Validate Costing + Send to Pricing | PRICING / PRICING\_PREPARE | PRICING / Pricing Preparation / COST\_RECEIVED | Reviewing / PRICING |
| 4 | Send to Quoting, margin dưới ngưỡng, chờ duyệt | PRICING / PRICING\_PREPARE (Approval = Pending) | QUOTING / Quoting / APPROVAL\_PENDING | Reviewing / PRICING |
| 5 | Quản lý từ chối giá | PRICING / PRICING\_PREPARE (Approval = Rejected) | QUOTING / Quoting / APPROVAL\_REJECTED theo Sheet2; Sheet1 xếp vào REJECTED (xem BA-08) | Reviewing / PRICING |
| 6 | Được duyệt, hoặc không cần duyệt | QUOTATION / QUOTING | QUOTING / Quoting / APPROVED | Reviewing / PRICING |
| 7 | Confirm Quotation, Send to customer / Mark as sent | QUOTATION / QUOTED | QUOTING / Quoting / QUOTED | Reviewing / PRICING |
| 8 | Khách phản hồi, đang đàm phán | NEGOTIATION / NEGOTIATION | QUOTING / Negotiation / NEGOTIATING | Reviewing / PRICING |
| 9 | Khách Accept (Record Customer Response) | NEGOTIATION / ACCEPTED | QUOTING / Negotiation / NEGOTIATING (chưa WON) | Reviewing / PRICING |
| 10 | Khách Request Adjustment hoặc Rework Pricing (version mới) | PRICING / DRAFT, version + 1 | PRICING / Pricing Preparation / COST\_UPDATED | Reviewing / PRICING |
| 11 | **Shipment đầu tiên được tạo** từ Order của Quotation | CLOSED / WON | WON / Negotiation / WON | Quotation vẫn ACCEPTED; Inquiry Reviewing / PRICING |
| 12 | Tạo thêm Shipment từ Quotation đã WON | CLOSED / WON (giữ nguyên) | WON (giữ nguyên) | chưa kiểm |
| 13 | Khách Reject | CLOSED / CUSTOMER\_REJECT | LOST / Negotiation / LOST | chưa có dữ liệu Quotation có Inquiry |
| 14 | Sales đánh dấu Lost (chỉ khi Inquiry ở Quoting/QUOTED hoặc Negotiation/NEGOTIATING) | CLOSED / LOST | LOST / giữ stage hiện tại (Quoting hoặc Negotiation) / LOST | chưa có dữ liệu Quotation có Inquiry |
| 15 | Quá Validity Date, chưa có Shipment | CLOSED / EXPIRED | Không tự đổi; chờ BA chốt (xem BA-04) | Reviewing / PRICING |
| 16 | Cancel Inquiry (từ NEW, REVIEWING, PRICING, QUOTING) | Quotation đang mở: chờ BA-10 | CANCELLED / giữ stage lúc hủy / CANCELLED | chưa có CANCELLED trong master |

Ghi chú cho bảng:

- Dòng 11 theo yêu cầu của Trinh 07/12: Quotation và Inquiry WON khi được tạo Shipment. Testcase cũ (Quotation 2, TC\_QB\_078) lấy mốc là tạo Order đầu tiên, nên cần sửa testcase theo mốc mới.
- Order đã tạo nhưng chưa có Shipment: Quotation giữ ACCEPTED, Inquiry giữ QUOTING / Negotiation / NEGOTIATING.
- Không có stage Closed: WON nằm dưới Negotiation, LOST nằm dưới Quoting hoặc Negotiation theo file thiết kế.
- Mỗi lần Inquiry đổi trạng thái phải ghi một dòng ở tab Processing (thời gian, hành động, status, người làm, mã Quotation).

## Khi một Inquiry có nhiều Quotation

Trên TEST một Inquiry có thể có nhiều Quotation (ví dụ INQ-2611-0003 có 6, INQ-2612-0047 có 2). Đề xuất:

1. Inquiry lấy trạng thái của Quotation đang mở đi xa nhất theo thứ tự bảng trên (dòng số lớn hơn thắng).
2. Chỉ cần một Quotation WON thì Inquiry WON, và không lùi lại khi Quotation khác LOST hoặc EXPIRED.
3. Inquiry chỉ LOST khi mọi Quotation của nó đã đóng và không có cái nào WON.
4. Sau khi Inquiry đã WON, LOST hoặc CANCELLED thì không tạo thêm Quotation từ Inquiry đó.

## Gap: bug và câu hỏi BA

**Bug đề xuất log** (team cập nhật Jira từ bảng này):

| Mã | Mức | Mô tả | Bằng chứng |
| --- | --- | --- | --- |
| BUG-IQ-01 | High | Tạo Quotation từ Inquiry đưa Inquiry status về PRICING (đúng thiết kế) nhưng Stage vẫn Reviewing, đúng ra là Pricing Preparation / COST\_REQUESTED. App chưa có lớp Inquiry status: trường `inquiry_status` lẫn hai lớp, master và bộ lọc Current Status không có PRICING nên 50/60 Inquiry không lọc được theo status. | INQ-2612-0021 → Q-2612-0068 (07/12) |
| BUG-IQ-02 | High | Inquiry không đổi theo Quotation sau khi tạo: Quotation ACCEPTED, WON, EXPIRED đều để Inquiry ở Reviewing/PRICING. Testcase cũ TC\_QB\_069, TC\_QB\_078 ghi PASS (Inquiry LOST/WON), nên đây có thể là lỗi hồi quy. | Q-2610-0007 WON → INQ\_2610\_0001 Reviewing/PRICING; 37 Quotation ACCEPTED |
| BUG-IQ-03 | High | Quotation không lên WON khi Order đã có Shipment: 57 Order CONFIRMED có Shipment, Quotation vẫn ACCEPTED. Chỉ 4 Quotation WON, đều từ 10/2026. | ORD\_2612\_0052 → SHP\_2612\_0043, Q-2612-0065 ACCEPTED |
| BUG-IQ-04 | Medium | Tab Processing của Inquiry chỉ có dòng CREATE INQUIRY, không ghi Accept và Create Quotation. | INQ-2612-0021 |
| BUG-IQ-05 | Low | Nút Create Quotation vẫn bật với Inquiry NEW (server chặn bằng thông báo); tạo từ Inquiry hợp lệ không có bước xác nhận. | INQ-2612-0042 |
| BUG-IQ-06 | Medium | Master INQUIRY\_STATUS thiếu CANCELLED (và FAIL của Sheet2) dù Cancel Inquiry nằm trong phạm vi theo file thiết kế. | code-define INQUIRY\_STATUS (07/12) |

**Câu hỏi cho BA:**

- **BA-01 (mở):** Mốc WON là Shipment đầu tiên (theo Trinh 07/12) hay Order đầu tiên (spec A04 §6.10 cũ)? Nếu Shipment bị Cancel và không còn Shipment nào, Quotation/Inquiry có lùi về ACCEPTED/NEGOTIATING không?
- **BA-02 (đã chốt):** Không có stage Closed; WON dưới Negotiation, LOST dưới Quoting hoặc Negotiation (file inquiry status.xlsx).
- **BA-03 (đã chốt):** PRICING là Inquiry status hợp lệ ở lớp trên; stage đi kèm là Pricing Preparation (file inquiry status.xlsx).
- **BA-04 (mở):** Quotation EXPIRED (không còn Quotation mở) thì Inquiry LOST với lý do hết hạn, hay giữ nguyên chờ Sales xử lý?
- **BA-05 (mở):** PRICING\_REJECTED và PRICING\_ACCEPTED của Inquiry phát sinh từ thao tác nào? Quotation hiện không có bước tương ứng.
- **BA-06 (mở):** Inquiry đã PRICING vẫn có nút Edit. Sau khi có Quotation, Inquiry còn được sửa không, và sửa có đẩy sang Quotation không?
- **BA-07 (đã chốt):** Cancel Inquiry nằm trong phạm vi, cho phép từ NEW, REVIEWING, PRICING, QUOTING; master thiếu CANCELLED nên ghi BUG-IQ-06.
- **BA-08 (mở):** APPROVAL\_REJECTED thuộc QUOTING (Sheet2) hay REJECTED (Sheet1)?
- **BA-09 (mở):** Status FAIL (Sheet2, dưới Negotiation) phát sinh từ thao tác nào, và khác LOST thế nào?
- **BA-10 (mở):** Cancel Inquiry khi còn Quotation đang mở thì Quotation xử lý ra sao (chặn Cancel, hay đóng Quotation kèm theo)?

## Dữ liệu test và nguồn

- Môi trường TEST https://oxenone-admin.alfinac.com/, tài khoản test1, kiểm 07/12 khoảng 11:00 giờ Việt Nam.
- Dữ liệu tạo mới: Q-2612-0068 (từ INQ-2612-0021, AUTO\_SMOKE\_LCL), để ở NEW/DRAFT làm bằng chứng.
- API đọc: inquiry/search, quotation/search, order/search, master-data/code-define (INQUIRY\_STAGE, INQUIRY\_STATUS, QUOTATION\_STAGE, QUOTATION\_STATUS); API ghi: quotation/create-by-inq.
- File thiết kế của Trinh: inquiry status.xlsx (Sheet1, Sheet2), cập nhật vào doc 07/12.
- Testcase cũ: Testcase Inquiry - v2.xlsx (TC-Change Status, TC-Search), Testcase Quotation 2.xlsx (TC\_QC\_003/004/011, TC\_QB\_066/069/073/077–080).
- Chưa kiểm trực tiếp: Reject/Lost Quotation có Inquiry, Cancel Shipment sau WON, tạo thêm Shipment từ Quotation WON.
