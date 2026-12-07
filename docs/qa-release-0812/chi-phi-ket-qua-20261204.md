# Kết quả kiểm tính đúng chi phí trên TEST (04/12/2026)

Chạy trên máy của Trinh (Playwright, dữ liệu tiền tố AUTO_COST). Kỳ vọng: `chi-phi-ky-vong.md`.
Báo cáo chi tiết và JSON bằng chứng: trên máy Trinh, `results/cost-audit-20261204/report.md` (chưa đưa lên repo).

## FCL C00001193 — Q-2612-0047, DANASGN-ORD_2612_0031, SEA-2612-0037

| Bước | Phí / chỉ số | Kỳ vọng | Thực tế | Lệch | Kết luận |
|---|---|---|---|---|---|
| Job AR | ESD, OTHC, DOC, SEAL (VND, VAT 8%) | 4.559.550 + 364.764 = 4.924.314 | 4.924.314 | 0 | Đúng |
| Job AP | Tổng quy đổi VND (cước USD + phí local) | 29.976.451 | 29.976.451 | 0 | Đúng |
| Pricing | Total Buying Cost (VND) | 29.976.451 | 3.940.441 | −26.036.010 | Sai (BUG-SMOKE-03) |
| Pricing → Send | selling_price (pricing/action/confirm) | 35.169.314 | 4.925.464 | −30.243.850 | Sai (BUG-SMOKE-08) |
| Order | Grand Total | VND | "1.337 VND" (là số USD) | sai đơn vị | Sai (BUG-SMOKE-04) |
| Pricing → Job AR | International Freight | 1.150,00 USD | 1.149,98 USD | −0,02 | Sai (làm tròn) |
| Job AP | Creditor tự điền | hãng tàu/đại lý của tuyến | CÔNG TY TNHH TM VÀ DV VẠN HẢI | — | Sai |

## LCL C00001224 — CSL_2612_0010, SEA-2612-0039 (FGL), SEA-2612-0038 (Danavi)

| Bước | Phí / chỉ số | Kỳ vọng | Thực tế | Lệch | Kết luận |
|---|---|---|---|---|---|
| Costing | Qty W/M tự tính, FGL / Danavi | 20,8 / 35,7 | 20.800 / 35.700 | ×1.000 | Sai (BUG-SMOKE-11) |
| Costing | Qty W/M hàng nặng 3 CBM / 5.000 KG | 5 | 5.000 | ×1.000 | Sai (BUG-SMOKE-11) |
| Pricing | Đơn giá CFS | 226.197 | 226.198 | +1 | Sai (mới, Pricing tự đổi giá) |
| Job AR | Tổng FGL | 12.198.353 | 12.198.374 | +21 | Sai (do đơn giá CFS) |
| Job AR | Tổng Danavi | 19.478.277 | 19.478.316 | +39 | Sai (do đơn giá CFS) |
| Job AR | OTHC, Handling, DOC, ESD | theo DN | khớp | 0 | Đúng |
| Job | Cargo của Job, tab Cargo của Consol | 425/5.482,5/20,8 và 424/8.860,4/35,7 | khớp | 0 | Đúng |
| Consol | Lưới Job: CBM; Number of freight jobs | 20,8 / 35,7; 2 | 8.840 CBM; 0 | — | Sai (BUG-SMOKE-09) |
| Consol | Chi phí 3.255 USD và quy đổi | 3.255 USD | 3.255 USD | 0 | Đúng |
| Consol | Sửa Unit Price 10 → 11 | Amount 11 | Amount 10 | −1 | Sai (BUG-SMOKE-12) |
| Allocate By CBM | FGL / Danavi | 1.198,30 / 2.056,70 USD | 1.246,02 / 2.008,98 | +47,72 / −47,72 | Sai (BUG-SMOKE-15) |
| Allocate | Method khi mở lại | By CBM | By KG | — | Sai (BUG-SMOKE-15) |

Nguyên nhân BUG-SMOKE-15: màn Allocate tính số theo By KG lúc mở; đổi sang By CBM không tính lại, Save lưu số By KG. By CBM của app còn dùng CBM × số kiện.

## Air export C00001266 — bị chặn

Inquiry Air INQ-2612-0042 không có kết quả Cargo Acceptance nên Accept/Reject bị tắt, Create Quotation báo `INQUIRY_NOT_READY`. TEST không có sân bay Columbus (USCMH chỉ là cảng biển). Chưa kiểm được Chargeable weight (kỳ vọng 1.576,5 KG), tổng 11.514,90 USD và cost 261.304.875 VND. Phép nhân 1.576,5 × 6,60 = 10.404,90 trên dòng AR nhập tay: đúng.

## Air import C00001240 — kiểm bằng dòng AR nhập tay trên SEA-2612-0037

| Phí | Kỳ vọng | Thực tế | Kết luận |
|---|---|---|---|
| Delivery Order Fee VND + VAT 8% | 800.000 + 64.000 = 864.000 | 864.000 | Đúng |
| DN đại lý USD (Relabeling 41,67; Profit Share 46,30; VAT 8% từng dòng) | 87,97 + 7,03 = 95,00 | 95,00 | Đúng |

## Bug cũ: trạng thái sau retest

| Mã | Trạng thái 04/12 chiều |
|---|---|
| BUG-SMOKE-03 Total Buying Cost không quy đổi USD | Còn |
| BUG-SMOKE-04 Grand Total Order sai đơn vị | Còn |
| BUG-SMOKE-08 selling_price không quy đổi | Còn |
| BUG-SMOKE-09 Lưới Job Consol nhân số kiện, đếm 0 Job | Còn |
| BUG-SMOKE-11 W/M ×1.000 | Còn |
| BUG-SMOKE-12 Amount chi phí Consol lưu giá trị cũ | Còn |
| BUG-SMOKE-13 ETD/ETA vào Job | Đã đúng |
| BUG-SMOKE-15 Allocation By CBM ra By KG | Còn |
| Làm tròn 1.150 → 1.149,98 | Còn |
| Creditor AP tự gán Vạn Hải | Còn |

## Lỗi mới (NEW-COST-01..09, chi tiết trong báo cáo trên máy)

Nổi bật:
- Pricing tự đổi đơn giá bán đã nhập (CFS 226.197 → 226.198), làm tổng AR lệch vài chục đồng.
- Order chia số tiền VND cho tỷ giá: đây là gốc của BUG-SMOKE-04.
- `amount_eq` của dòng USD ở Quotation không nhân tỷ giá: gốc của BUG-SMOKE-03 và 08.
- Dòng AP phân bổ từ Consol có Quantity = CBM × số kiện.
- Equipment 40HC gán sai trên các dòng giá.

## Dữ liệu kỳ vọng của smoke cần sửa

`test-data/smoke-e2e.ts` kỳ vọng phân bổ 1.204,23 / 2.050,77 USD; By CBM đúng là 1.198,30 / 2.056,70.
