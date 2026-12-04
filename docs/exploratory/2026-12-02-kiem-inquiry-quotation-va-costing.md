# Kiểm Inquiry ↔ Quotation và số tính ở Costing (2026-12-02)

Môi trường `https://oxenone-admin.alfinac.com/`, tài khoản `operator01`. Dữ liệu: `INQ-2612-0003` (ACCEPTED rồi PRICING) và `Q-2612-0004` (DRAFT, version 1). Nguồn số liệu nhập: `Bang-nhap-lieu-theo-luong-C00001224.md` và `Bang-nhap-lieu-theo-man-hinh-C00001224-bo-phi-2.md` (mục 1.3 Costing, 1.4 Pricing). Phần Costing chỉ gõ trên màn, **không Save**: mọi lệnh ghi bị bộ chặn hủy.

## 1. Inquiry so với Quotation (đọc API `inquiry/detail`, `quotation/detail`, form)

| Thông tin | Inquiry | Quotation | Kết quả |
|---|---|---|---|
| Customer / Name | `AUTCUSSGN` / `AUTO_CUSTOMER_01` | giống | Đúng |
| Email liên hệ | `auto_contact_01@example.com` | giống | Đúng |
| Contact Person | `PC_2611_0012` | không có trường (chỉ email) | Thiếu |
| Phone | rỗng | null | Đúng |
| Sale Owner / Team | `sale01` / `SGN_SALES_01` | giống | Đúng |
| Type of Inquiry | Shipment | Shipment | Đúng |
| Term of Service | PTP | PTP | Đúng |
| Remark | `AUTO_LINK_01 - ...` | giống | Đúng |
| Dịch vụ | Sea | Sea (`is_sea=Y`) | Đúng |
| Tuyến | SEA FCL VNSGN → GBSOU | giống | Đúng |
| Cargo | 1 dòng `AUTO_LINK_01_CARGO`, 1 cái, 100 KG | giống, tổng 100,00 KG | Đúng |
| Container | 20GP x1, 5898 x 2352 x 2393 mm | giống | Đúng |
| Currency | không có | VND, tỷ giá 26.370 | Mặc định của Quotation |
| Trạng thái Inquiry | ACCEPTED → PRICING | | Đúng SRS A01 bước 14 |

Kết luận: dữ liệu Inquiry sang Quotation khớp, trừ Contact Person không mang sang.

## 2. Dữ liệu nhập cho Costing và Pricing Prepare (theo file C00001224)

- **Costing: để trống** theo quy tắc đã chốt (bộ phí 2: cost nhập ở Consol rồi phân bổ, nhập cả hai nơi sẽ tính trùng AP). Tài liệu hỏi (câu 13) Validate Costing có cho Costing trống không. Trên TEST, ở stage NEW nút **Validate Costing và Send to Pricing đang tắt** khi Costing chưa có dòng hợp lệ; chưa thử sau Save.
- **Pricing Prepare**: tab **không bấm được** ở stage NEW. Chỉ mở sau khi đi qua Costing và Send to Pricing (stage PRICING).
- Dòng Pricing (USD, mỗi dòng Sea, Origin VNSGN, Destination GBSOU, Exchange Rate 25.880 theo file):

| Charge | Calc Method | Unit x Qty | Rate USD | Tax | FGL | Danavi |
|---|---|---|---|---|---|---|
| Ocean freight (`INT_S`) | Per Unit | CBM x 20,8 / 35,7 | 80 | 0 | 1.664,00 | 2.856,00 |
| THC (`OTHC`) | Per Unit | CBM x 20,8 / 35,7 | 15 | 8 | 312,00 | 535,50 |
| Handling (`INT_HF`) | Per Unit | CBM x 20,8 / 35,7 | 10 | 8 | 208,00 | 357,00 |
| BL fee (`INT_BOL`) | Flat rate | BL x 1 | 45 | 8 | 45,00 | 45,00 |
| Cộng chưa VAT | | | | | 2.229,00 | 3.793,50 |

- Target Margin: FGL 85,10%, Danavi 84,98%. Commission: bỏ trống.

Chênh lệch giữa file và TEST:
- Master TEST **không có** `INT_S`, `INT_HF`, `INT_BOL`. Có `SEA_FREIGHT`, `OTHC`, `HANDLING`, `BL`, `DOC`, `SEAL`, `CFS`... nên cần chốt mã tương ứng (đề xuất `SEA_FREIGHT`, `OTHC`, `HANDLING`, `BL`).
- Quotation TEST có Currency VND (file dùng USD), tuyến FCL (file là LCL), khách `AUTCUSSGN` (file là FGL, Danavi). Số 20,8 và 35,7 CBM chỉ dùng làm số thử, không khớp Cargo 100 KG của Quotation.
- Flat rate: ô Qty và Unit bị khóa (Qty = 1), nên "Unit BL x 1" trong file không nhập được.

## 3. Kiểm số nhảy ở Costing (gõ trên dòng 1, chưa Save)

Tỷ giá tự điền 26.370 khi chọn Currency USD (ô Exchange Rate khóa).

| Case | Calc Method, Qty, Rate, Tax | Amount trên màn | Kỳ vọng | Kết quả |
|---|---|---|---|---|
| C1 | Per Unit, 20,8 x 80, Tax 0 | 1.664,00 USD / 43.879.680 VND | 1.664,00 / 43.879.680 | Đúng |
| C2 | Per Unit, 20,8 x 15, Tax 8 | 336,96 USD / 8.885.635 VND | 336,96 / 8.885.635 | Đúng |
| C3 | Per Unit, 35,7 x 10, Tax 8 | 385,56 USD / 10.167.217 VND | 385,56 / 10.167.217 | Đúng (lần chạy đầu; lần hai script không chọn được Calc Method, lỗi của script) |
| C4 | Flat rate, Qty 1, 45, Tax 8 | 48,60 USD / 1.281.582 VND | 48,60 / 1.281.582 | Đúng |
| C5 | Flat rate, thử Qty 5 | Qty khóa ở 1, Amount 48,60 | không nhân Qty | Đúng, nhưng không nhập được Qty |
| C6 | Per Unit, 35,7 x 80, Tax 0 | 2.856,00 USD / 75.312.720 VND | 2.856,00 / 75.312.720 | Đúng |

**Lỗi:** dòng **Total Buying Cost (VND)** dưới bảng không đổi sang VND. Cùng dòng C1 hiện `1.664,00 VND` (đúng phải là 43.879.680 VND); C2 hiện `337,00 VND`, C4 `49,00 VND`, C6 `2.856,00 VND`. Tổng đang lấy số USD rồi làm tròn và gắn nhãn VND, trong khi chú thích dưới bảng nói tổng quy đổi theo tỷ giá từng dòng.

Lưu ý khi nhập: ô Charge Code chỉ lọc khi gõ từng phím; thao tác điền nhanh (`fill`) không ra gợi ý.

## 4. Chưa làm (cần duyệt riêng từng lệnh ghi)

Save dòng Costing, Validate Costing, Send to Pricing, nhập Pricing Prepare rồi Calculate, kiểm Target Margin và Actual Margin.
