# Kiểm tính đúng chi phí trên FMS TEST, 04/12/2026

- Môi trường: `https://oxenone-admin.alfinac.com/` (TEST), giao diện English. Chạy 16:02–16:20 ngày 04/12/2026.
- Bảng kỳ vọng: `docs/qa-release-0812/chi-phi-ky-vong.md`.
- Tài khoản: sale01 (Inquiry), operator01 (Reviewing, Ops, Consol, AR/AP), test1 (Costing, Pricing, Order). Không ghi mật khẩu vào file nào.
- Dữ liệu tạo mới đều gắn tiền tố `AUTO_COST_…` (Remark, Commodity, Description, Note phân bổ).
- Cách đo: chạy lại smoke `tests/smoke/e2e-fcl.spec.ts` và `e2e-lcl.spec.ts` với `SMOKE_PREFIX=AUTO_COST SKIP_BILLABLE=1` (bỏ bước Mark Billable vì không kiểm chuyển trạng thái), bật ghi API (`RECORD_API_DIR`) rồi đọc số trong request/response. Bổ sung 4 script trong `tests/cost/`.
- Bằng chứng: `evidence/` (file JSON chính, trích từ raw), `raw-fcl/`, `raw-lcl/`, `raw-followup/`, `raw-arvat/`, `raw-air/` (toàn bộ request/response nghiệp vụ, không có header/token), `run-fcl.log`, `run-lcl.log`, `followup-notes.json`, `ar-vat-notes.json`, `ar-air-notes.json`, ảnh `lcl-allocate-reopen.png`, `air-review.png`.

Quy ước số: dấu chấm là phân cách nghìn, dấu phẩy là thập phân (theo bảng kỳ vọng).

## Tóm tắt

| Sample | Đúng | Sai | Không kiểm được |
|---|---|---|---|
| FCL C00001193 | AR 4 phí local khớp DN từng đồng; AP khớp Costing; quy đổi ở AR/AP Job đúng | Total Buying Cost và selling_price cộng USD không quy đổi; Grand Total Order ra số USD gắn nhãn VND; cước 1.150 thành 1.149,98; Creditor AP = Vạn Hải; Equipment 40HC trên dòng giá | |
| LCL C00001224 | Cargo của Job và lưới Cargo Consol đúng; chi phí Consol 3.255 USD và quy đổi đúng; OTHC, Handling, DOC, ESD khớp DN | W/M tự tính ×1.000; CFS lệch +20/+36 VND; cước đại lý lệch −0,06/−0,07 USD; lưới Job của Consol nhân số kiện; phân bổ By CBM ra số By KG; mở lại Allocate hiện By KG; Quantity dòng AP phân bổ sai; sửa Unit Price Consol không lưu Amount mới | |
| Air C00001266 | Phép nhân 1.576,5 × 6,60 = 10.404,90 USD đúng (thử trên dòng AR tay) | Inquiry Air không Accept được (không có assessment), nên chặn cả luồng Air; USCMH chỉ là cảng biển trong master | Chargeable weight; tổng 11.514,90 USD; cost airfreight 261.304.875 VND |
| Air import C00001240 | VAT theo dòng: DO 800.000 + 64.000 = 864.000 VND; 41,67 + 3,33 và 46,30 + 3,70 → 95,00 USD | | Không có Job Air thật (thử trên Job FCL AUTO_COST) |

## 1. FCL C00001193 (VNSGN → GBSOU, 1 x 20GP, 368 CTN, 4.500 KG, 20 CBM)

Chứng từ: INQ-2612-0039 → Q-2612-0047 → DANASGN-ORD_2612_0031 → BC_2612_0030 → SHP_2612_0031 → Freight Job SEA-2612-0037. Tỷ giá USD trên TEST: 26.300.
Dữ liệu cost dùng giả định của smoke: phí local cost = 80% giá bán (sample không có cost local), cước cost 990 USD, bán 1.150 USD (VAT 0).

| Bước | Phí | Kỳ vọng | Thực tế | Lệch | Kết luận |
|---|---|---|---|---|---|
| Costing (`quotation/cost/upsert`) | ESD (Flat/BL) | Qty 1, 678.440, Amount gồm VAT 732.715 | Qty 1, 678.440, amount 732.715 | 0 | Đúng |
| Costing | OTHC (Per 20GP) | 1 × 2.000.000, gồm VAT 2.160.000 | 2.160.000 | 0 | Đúng |
| Costing | DOC (Flat/BL) | 1 × 775.360, gồm VAT 837.389 | 837.389 | 0 | Đúng |
| Costing | SEAL (Per 20GP) | 1 × 193.840, gồm VAT 209.347 | 209.347 | 0 | Đúng |
| Costing | SEA_FREIGHT (Per 20GP, USD) | 990 USD, quy đổi 26.037.000 VND | amount 990, **amount_eq 990** (không nhân tỷ giá) | −26.036.010 VND | **Sai** |
| Costing | Total Buying Cost (VND) | 26.037.000 + 3.939.451 = **29.976.451** | **3.940.441** (= 990 + 3.939.451) | −26.036.010 | **Sai** (BUG-SMOKE-03 còn) |
| Costing | Equipment trên dòng giá | 20GP (Quotation chỉ có 1 x 20GP) | `equipment: "40HC"` ở cả 5 dòng (Costing, Pricing, Order) | | **Sai** (lỗi mới NEW-COST-03) |
| Pricing (`pricing/selling/upsert`) | SEA_FREIGHT giá bán | 1.150,00 USD | Gửi `rate: 1150, margin: 16.16`; máy chủ trả `rate: 1149.98`, `amount_eq: 1150` | −0,02 USD | **Sai** (1.149,98 còn) |
| Pricing | ESD / OTHC / DOC / SEAL giá bán | 848.050 / 2.500.000 / 969.200 / 242.300 | Đúng đơn giá; amount gồm VAT 915.894 / 2.700.000 / 1.046.736 / 261.684 | 0 | Đúng |
| Pricing (`pricing/action/confirm`) | selling_price | 30.245.000 + 4.924.314 = **35.169.314 VND** | **4.925.464** (= 1.150 + 4.924.314) | −30.243.850 | **Sai** (BUG-SMOKE-08 còn) |
| Pricing | Margin/Profit | | actual_margin 25%, profit 985.023, tính trên số gồm VAT và cước chưa quy đổi | | Sai theo các dòng trên |
| Order (`order/detail`) | Dòng BUY/SELL | amount_eq theo VND của Order | VND: amount_eq = amount ÷ 26.300 (vd ESD bán 848.050 → 32); USD: amount_eq = số USD (1.150) | | **Sai** (gốc của BUG-SMOKE-04, NEW-COST-04) |
| Order | Grand Total | ≈ 35.169.314 VND | `grand_total: 1337`, `order_currency: VND`; summary buying_cost 1.139, selling 1.323, VAT 14 (đều là số USD) | | **Sai** (BUG-SMOKE-04 còn) |
| Order | Amount dòng giá | Thống nhất với Quotation | Quotation: amount gồm VAT (732.715); Order: amount không gồm VAT (678.440) | | Ghi chú (không thống nhất) |
| Job AR (`ar/charge-search`) | ESD | 1 × 848.050, VAT 67.844, 915.894 | 848.050 / 67.844 / 915.894 | 0 | Đúng |
| Job AR | OTHC | 1 × 2.500.000, VAT 200.000, 2.700.000 | 2.500.000 / 200.000 / 2.700.000 | 0 | Đúng |
| Job AR | DOC | 1 × 969.200, VAT 77.536, 1.046.736 | 969.200 / 77.536 / 1.046.736 | 0 | Đúng |
| Job AR | SEAL | 1 × 242.300, VAT 19.384, 261.684 | 242.300 / 19.384 / 261.684 | 0 | Đúng |
| Job AR | Tổng 4 phí local | 4.559.550 / 364.764 / **4.924.314** | 4.559.550 / 364.764 / **4.924.314** | 0 | Đúng |
| Job AR | SEA_FREIGHT | 1.150,00 USD | **1.149,98 USD**, tỷ giá 26.300 | −0,02 USD | **Sai** (kế thừa từ Pricing) |
| Job AR (`ar/financial-summary`) | Total revenue (VND, chưa VAT) | 4.559.550 + 1.150 × 26.300 = 34.804.550 | 34.804.024 (= 4.559.550 + 1.149,98 × 26.300) | −526 | Quy đổi **đúng**, lệch do 1.149,98 |
| Job AP (`ap/charge-search`) | 4 phí local | Bằng cost Costing, VAT 8% | ESD 678.440 + 54.275; OTHC 2.000.000 + 160.000; DOC 775.360 + 62.029; SEAL 193.840 + 15.507 | 0 | Đúng |
| Job AP | SEA_FREIGHT | 990 USD | 990 USD, tỷ giá 26.300 | 0 | Đúng |
| Job AP | Tổng quy đổi | 29.976.451 VND | by_category total 29.976.451 | 0 | Đúng |
| Job AP | Creditor (vendor) tự điền | Hãng tàu/ONE hoặc để trống chờ chọn | **VANHAIDAD – CÔNG TY TNHH THƯƠNG MẠI VÀ DỊCH VỤ VẠN HẢI** trên cả 5 dòng (dù Parties của Job đã chọn Creditor = ONE) | | **Sai** (Vạn Hải còn) |

JSON: `evidence/fcl-0214-test1-quotation_cost_upsert.json`, `fcl-0247-…selling_upsert.json`, `fcl-0250-…pricing_calculate.json`, `fcl-0252-…pricing_action_confirm.json`, `fcl-0284-test1-order_save.json`, `fcl-0288-…order_detail.json`, `fcl-0430-…order_search.json`, `fcl-0518-…ar_financial-summary.json`, `fcl-0520-…ar_charge-search.json`, `fcl-0532-…ap_charge-search.json`.

## 2. LCL C00001224 (VNSGN → GBSOU, ONE, 2 HBL gom 1 Consol)

Chứng từ: FGL INQ-2612-0040 → Q-2612-0048 → FASGARBHA-ORD_2612_0032; Danavi INQ-2612-0041 → Q-2612-0049 → DANASGN-ORD_2612_0033; Schedule SCH_2612_0006 → BATCH_2612_0010 → **CSL_2612_0010** → BC_2612_0031/0032, SHP_2612_0032/0033, Job **SEA-2612-0039 (FGL)** và **SEA-2612-0038 (Danavi)**. Thử W/M hàng nặng: INQ-2612-0043 → Q-2612-0050.

| Bước | Phí | Kỳ vọng | Thực tế | Lệch | Kết luận |
|---|---|---|---|---|---|
| Costing, chọn Unit "(W/M) Weight or measurement" | Qty tự tính FGL (20,8 CBM; 5.482,5 KG) | 20,8 | **20.800** (CFS, HANDLING, OTHC) | ×1.000 | **Sai** (BUG-SMOKE-11 còn) |
| Costing W/M | Qty tự tính Danavi (35,7 CBM; 8.860,4 KG) | 35,7 | **35.700** | ×1.000 | **Sai** |
| Costing W/M | Qty tự tính hàng nặng (3 CBM; 5.000 KG) | max(3; 5) = 5 | **5.000** | ×1.000 | **Sai**: app ra max(CBM×1.000; KG), không chia lại 1.000 |
| Costing (sau khi gõ tay 20,8 / 35,7) | Lưu Qty | 20,8 / 35,7 | `quantity: 20.8` / `35.7`, unit W/M | 0 | Đúng (gõ tay thì lưu đúng) |
| Pricing (`selling/upsert`) | CFS đơn giá | 226.197 | Gửi 226.197, máy chủ trả **226.198** (tính lại từ cost 180.958 × 1,25) | +1 VND/W/M | **Sai** (NEW-COST-01, cùng gốc 1.149,98) |
| Pricing | Handling / OTHC / DOC / ESD đơn giá | 50.266 / 175.931 / 1.005.320 / 879.655 | Giữ nguyên | 0 | Đúng |
| Pricing | Cước đại lý FGL / Danavi | 1.329,33 / 2.270,67 USD | **1.329,27 / 2.270,60** | −0,06 / −0,07 USD | **Sai** |
| Pricing (`action/confirm`) | selling_price FGL | 12.198.353 + 1.329,33 × 26.300 = 47.159.732 | **12.199.703** (= 12.198.374 + 1.329 USD chưa quy đổi) | | **Sai** (BUG-SMOKE-08) |
| Pricing | selling_price Danavi | 19.478.277 + 2.270,67 × 26.300 = 79.196.898 | **19.480.586** | | **Sai** |
| Order | Grand Total FGL / Danavi | VND | `1792` / `3011` VND (số USD) | | **Sai** (BUG-SMOKE-04) |
| Job AR FGL SEA-2612-0039 | CFS (20,8 W/M) | 4.704.898 + 376.392 | **4.704.918 + 376.393** | +20 / +1 | **Sai** (do đơn giá 226.198) |
| Job AR FGL | Port Handling | 1.045.533 + 83.643 | 1.045.533 + 83.643 | 0 | Đúng |
| Job AR FGL | DOC | 1.005.320 + 80.426 | 1.005.320 + 80.426 | 0 | Đúng |
| Job AR FGL | OTHC (20,8 W/M) | 3.659.365 + 292.749 | 3.659.365 + 292.749 | 0 | Đúng |
| Job AR FGL | ESD | 879.655 + 70.372 | 879.655 + 70.372 | 0 | Đúng |
| Job AR FGL | Subtotal / VAT / Total | 11.294.771 / 903.582 / **12.198.353** | 11.294.791 / 903.583 / **12.198.374** | +20 / +1 / +21 | **Sai** (lệch nhỏ, do CFS) |
| Job AR Danavi SEA-2612-0038 | CFS (35,7 W/M) | 8.075.233 + 646.019 | **8.075.269 + 646.022** | +36 / +3 | **Sai** |
| Job AR Danavi | Handling / DOC / OTHC / ESD | 1.794.496 + 143.560; 1.005.320 + 80.426; 6.280.737 + 502.459; 879.655 + 70.372 | Khớp từng số | 0 | Đúng |
| Job AR Danavi | Subtotal / VAT / Total | 18.035.441 / 1.442.836 / **19.478.277** | 18.035.477 / 1.442.839 / **19.478.316** | +36 / +3 / +39 | **Sai** (lệch nhỏ) |
| Job AR | Doanh thu quy đổi (`financial-summary` FGL) | 11.294.791 + 1.329,27 × 26.300 | 46.254.592 | 0 | Đúng (quy đổi đúng) |
| Job AR | `ar/charge-search` summary.total_amount | Không cộng lẫn tiền tệ | FGL 12.199.703,27 (= VND 12.198.374 + 1.329,27 USD) | | **Sai** nhỏ (NEW-COST-06) |
| Job cargo (`freight-job/cargo/detail`) | FGL / Danavi | 425 kiện, 5.482,5 KG, 20,8 CBM / 424, 8.860,4, 35,7 | Khớp | 0 | Đúng |
| Consol tab Cargo (`consol/cargo/list`) | Tổng | 849 kiện, 14.342,9 KG, 56,5 CBM | 849 / 14.342,9 / 56,5 | 0 | Đúng |
| Consol lưới Job (`consol/job/list`) | FGL | 20,8 CBM; 5.482,5 KG | **8.840 CBM; 2.330.062,5 KG** (×425 kiện) | ×số kiện | **Sai** (BUG-SMOKE-09 còn) |
| Consol lưới Job | Danavi | 35,7 CBM; 8.860,4 KG | **15.136,8 CBM; 3.756.809,6 KG** (×424) | ×số kiện | **Sai** |
| Consol General | Số Job (quick_kpi.total_jobs) | 2 | 0 | −2 | **Sai** (BUG-SMOKE-09) |
| Consol AP (`consol/charge/create`) | SEA_FREIGHT / OTHC / BL / SEAL | 3.000 / 200 / 45 / 10 USD; quy đổi ×26.300 | amount 3.000 / 200 / 45 / 10; equivalent 78.900.000 / 5.260.000 / 1.183.500 / 263.000 | 0 | Đúng |
| Consol AP | Tổng | 3.255 USD = 85.606.500 VND | 3.255 USD; 85.606.500 VND | 0 | Đúng |
| Allocate (`allocation-init` → `preview-allocation` → `allocated-jobs`) | Method gửi lên | CBM | Mở màn gọi init với **KG**, chọn By CBM gọi init lại với CBM, preview gửi `allocation_method: "CBM"` | | Đúng ở request |
| Allocate | Số phân bổ đã lưu, Danavi | 3.255 × 35,7 / 56,5 = **2.056,70 USD** | **2.008,98** (1.851,60 + 123,44 + 27,77 + 6,17) | −47,72 | **Sai** (BUG-SMOKE-15 còn) |
| Allocate | Số phân bổ đã lưu, FGL | 3.255 × 20,8 / 56,5 = **1.198,30 USD** | **1.246,02** (1.148,40 + 76,56 + 17,23 + 3,83) | +47,72 | **Sai** |
| Allocate | Nguyên nhân (mới tìm ra) | Amount tính lại theo Method mới | Khi đổi sang By CBM, `system_amount` đổi theo CBM (1.893,90 / 1.106,10…) nhưng ô `amount` giữ số của lần init By KG (61,72% / 38,28%) và bị coi là sửa tay (`amend_amount` −42,30 / +42,30). Lưu theo `amount` → ra số By KG | | **Sai** (NEW-COST-02) |
| Allocate | Tỷ lệ By CBM của chính app | 63,186% / 36,814% | 63,13% / 36,87%, vì dùng CBM × số kiện (15.136,8 / 8.840). Nếu amount được tính lại thì vẫn ra Danavi 2.054,88 / FGL 1.200,12 | ±1,82 USD | **Sai** (do BUG-SMOKE-09) |
| Mở lại màn Allocate | Method hiện lại | By CBM (đã lưu) | `allocation-init` gửi KG, ô Method hiện **By KG** | | **Sai** (BUG-SMOKE-15 còn) |
| Job AP dòng ALLOCATED | Quantity | 35,7 / 20,8 (hoặc 1) | **15.136,8 / 8.840**; unit_price = số tiền phân bổ (vd 1.851,6), estimated_amt 0 → Qty × đơn giá ≠ Amount | | **Sai** (NEW-COST-07) |
| Job AP | Cước trùng | Một nguồn cost cước | Mỗi Job có SEA_FREIGHT MANUAL từ Order (1.198,30 / 2.056,70) **và** 4 dòng ALLOCATED từ Consol → AP USD FGL 2.444,32, Danavi 4.065,68 | | Ghi chú (đã biết: bộ phí 2 phải để trống cước ở Costing) |
| Job AP | Creditor dòng kế thừa từ Order | ONE | VANHAIDAD (Vạn Hải) trên 6 dòng MANUAL của mỗi Job | | **Sai** |
| Sửa chi phí Consol (BUG-SMOKE-12) | Sửa Unit Price 10 → 11 (dòng tạm charge 70) | Gửi và lưu amount 11, equivalent 289.300 | Form vẫn hiện Amount 10; gửi `unit_price: 11, amount: 10, equivalent_amount: 263000`; máy chủ lưu unit_price 11, **amount 10** | −1 USD | **Sai** (BUG-SMOKE-12 còn). Đã sửa lại 10 rồi **xóa dòng tạm**; Consol còn đúng 4 dòng 3.255 USD |

JSON: `evidence/0212-…cost_upsert.json`, `0457-…cost_upsert.json`, `0245-…`, `0490-…selling_upsert.json`, `0250-`, `0495-…action_confirm.json`, `0283-`, `0527-…order_detail.json`, `0703-`, `0747-…cargo_detail.json`, `0876-…consol_cargo_list.json`, `0879-…consol_job_list.json`, `0862-…consol_general_detail.json`, `0812-…consol_charge_create.json`, `0882-…consol_charge_list.json`, `0884-`, `0886-…allocation-init.json`, `0887-…preview-allocation.json`, `0888-…allocated-jobs.json`, `0927-`, `0969-…ap_charge-search.json`, `0106-`, `0135-…consol_charge_update.json`, `0111-…allocation-init.json` (mở lại), `0163-…consol_charge_delete.json`. AR của 2 Job: `raw-followup/0034-…` và `0072-…ar_charge-search.json`.

## 3. Air export C00001266 (VNHAN → USCMH, 105 CTN, 1.576,5 KG, 8,738 CBM)

| Bước | Phí | Kỳ vọng | Thực tế | Lệch | Kết luận |
|---|---|---|---|---|---|
| Master location | Điểm đến USCMH | Sân bay Columbus (Air) | USCMH chỉ có loại SEA_PORT; không có sân bay Columbus. Thay bằng USJFK | | Chặn một phần (dữ liệu master) |
| Inquiry Air (INQ-2612-0042) | Tạo | NEW | Tạo được, `service_type: AIR`, Shipping Type để trống (ô bị khóa) | | Đúng |
| Manual Reviewing | Accept | Accept được | `retrieve-manual-assessment` trả `assessments: []`, màn báo "This inquiry has no assessment data", nút Accept/Reject/Send Request Info đều tắt (đã thử lại sau vài phút) | | **Bị chặn** (NEW-COST-08) |
| Create Quotation | Từ Inquiry chưa duyệt | | `INQUIRY_NOT_READY` "Inquiry INQ-2612-0042 chưa được duyệt, chưa tạo được Quotation." | | Chặn đúng quy tắc, nhưng vì bước trên nên luồng Air dừng ở đây |
| Costing/Pricing | Chargeable weight | max(1.576,5; 1.456,33) = 1.576,5 | Không tới được | | Không kiểm được |
| Pricing | Tổng AR Asmara | 11.514,90 USD | Không tới được | | Không kiểm được |
| Cost | Airfreight 1.576,5 × 165.750 | 261.304.875 VND | Không tới được | | Không kiểm được |
| Thử thay thế: dòng AR tay trên Job AUTO_COST SEA-2612-0037 | International Freight 1.576,5 × 6,60 USD | 10.404,90 | `estimated_amt 10404.9`, total 10.404,90 (charge 817, mô tả "AUTO_COST Air freight CW 1576.5") | 0 | Đúng (phép nhân số lẻ) |

JSON: `raw-air/0025-sales-inquiry_create.json`, `raw-air/0033-…retrieve-manual-assessment.json`, `followup-notes.json` (create-by-inq), `ar-air-notes.json`.

## 4. Air import C00001240 (thử trên dòng AR tay, không có Job Air)

Job Air không tạo được (mục 3), nên thêm dòng AR tay trên Job AUTO_COST SEA-2612-0037 để kiểm VAT và làm tròn (charge 814–816, mô tả "AUTO_COST … (C00001240)"):

| Bước | Phí | Kỳ vọng | Thực tế | Lệch | Kết luận |
|---|---|---|---|---|---|
| AR tay (`ar/charge-create`) | DO – Delivery Order, khách DANASGN, VND | 800.000 + VAT 8% 64.000 = **864.000** | 800.000 / 64.000 / 864.000 | 0 | Đúng |
| AR tay | Đại lý EWL, USD, 41,67 VAT 8% | VAT 3,33, total 45,00 | 3,33 / 45,00 | 0 | Đúng |
| AR tay | Đại lý EWL, USD, 46,30 VAT 8% | VAT 3,70, total 50,00 | 3,70 / 50,00 | 0 | Đúng |
| AR tay | Tổng đại lý | 87,97 + 7,03 = **95,00 USD** (VAT làm tròn theo dòng) | 87,97 + 7,03 = 95,00 | 0 | Đúng (không ra 95,01 kiểu tính VAT trên tổng) |
| AR tay | Tiền tệ dòng VND | Gửi VND | Form gửi `currency: null`, máy chủ tự đặt VND | | Ghi chú |

Các dòng này ở lại trên Job SEA-2612-0037 (AUTO_COST), nên tổng AR của Job này đã khác số ở mục 1. JSON: `ar-vat-notes.json`, `raw-arvat/`.

## 5. Danh sách lỗi

### Lỗi cũ: còn hay đã sửa

| Mã | Nội dung | Trạng thái 04/12 16:00 | Bằng chứng |
|---|---|---|---|
| BUG-SMOKE-03 | Total Buying Cost (VND) cộng USD không quy đổi | **Còn**: 3.940.441 thay vì 29.976.451. Gốc: `cost/upsert` trả `amount_eq` của dòng USD = số USD | Q-2612-0047 |
| BUG-SMOKE-04 | Grand Total Order sai đơn vị | **Còn**: 1.337 / 1.792 / 3.011 "VND". Gốc: `order/detail` tính `amount_eq` = amount ÷ order_exrate (26.300) cho Order VND | DANASGN-ORD_2612_0031, FASGARBHA-ORD_2612_0032, DANASGN-ORD_2612_0033 |
| BUG-SMOKE-08 | selling_price ở `pricing/action/confirm` cộng USD không quy đổi | **Còn**: 4.925.464; 12.199.703; 19.480.586 | Q-2612-0047/0048/0049 |
| BUG-SMOKE-09 | CBM/KG của Job bị nhân số kiện | **Một phần**: Job cargo và tab Cargo Consol đúng; lưới Job của Consol, màn Allocate và Quantity dòng AP phân bổ vẫn nhân số kiện; Consol báo 0 Job | CSL_2612_0010 |
| BUG-SMOKE-11 | W/M tự tính ×1.000 | **Còn**: 20.800; 35.700; hàng nặng 3 CBM/5.000 KG ra 5.000 (đúng là 5) | Q-2612-0048/0049/0050 |
| BUG-SMOKE-12 | Sửa Unit Price chi phí Consol không lưu Amount mới | **Còn**: sửa 10 → 11 vẫn lưu amount 10 | CSL_2612_0010 charge 70 (đã xóa) |
| BUG-SMOKE-15 | Allocate By CBM ra số khác | **Còn**: FGL 1.246,02 / Danavi 2.008,98 thay vì 1.198,30 / 2.056,70; mở lại hiện By KG. Đã tìm ra gốc (NEW-COST-02) | CSL_2612_0010 |
| Làm tròn 1.149,98 | Pricing đổi giá bán đã nhập | **Còn**, và rộng hơn: 1.150 → 1.149,98; 1.329,33 → 1.329,27; 2.270,67 → 2.270,60; CFS 226.197 → 226.198 (NEW-COST-01) | Q-2612-0047/0048/0049 |
| Creditor Vạn Hải | AP kế thừa từ Order tự gán VANHAIDAD | **Còn** ở cả FCL và LCL, kể cả khi Parties của Job chọn Creditor = ONE | SEA-2612-0037/0038/0039 |
| BUG-SMOKE-13 | ETD/ETA không vào Job | Đã đúng ở lần này (Job FCL và LCL đều có 2026-12-11 / 2027-01-15) | SEA-2612-0037/0038/0039 |

### Lỗi mới

| Mã | Mức | Mô tả | Chứng từ |
|---|---|---|---|
| NEW-COST-01 | Trung bình | Pricing lưu Margin làm tròn 2 số lẻ rồi tính lại Selling Rate từ cost × (1 + margin), nên giá bán đã nhập bị đổi (1.150 → 1.149,98; 1.329,33 → 1.329,27; 226.197 → 226.198). AR của Job lệch DN: FGL +21 VND, Danavi +39 VND, cước −0,02 đến −0,07 USD. Nên giữ Selling Rate người dùng nhập và tính Margin từ đó | Q-2612-0047/0048/0049 |
| NEW-COST-02 | Cao | Gốc của BUG-SMOKE-15: màn Allocate gọi `allocation-init` By KG khi mở; đổi sang By CBM thì chỉ `system_amount` đổi, ô `amount` giữ số By KG và bị tính là sửa tay (`amend_amount` ±42,30), Save lưu số By KG | CSL_2612_0010 |
| NEW-COST-03 | Thấp | Dòng giá Costing/Pricing/Order gán `equipment: "40HC"` dù Quotation chỉ có 1 x 20GP (Unit vẫn 20GP) | Q-2612-0047, DANASGN-ORD_2612_0031 |
| NEW-COST-04 | Trung bình | `order/detail` tính `amount_eq` sai: dòng VND chia cho 26.300, dòng USD giữ số USD; summary Order (buying_cost, selling_price, vat, grand_total, profit) đều là số USD nhưng gắn VND. Đây là gốc của BUG-SMOKE-04 | DANASGN-ORD_2612_0031 |
| NEW-COST-05 | Trung bình | `quotation/cost/upsert` và `pricing/selling/upsert` trả `amount_eq` của dòng USD bằng số USD (990, 1.150), không nhân `charge_exrate` 26.300. Đây là gốc của BUG-SMOKE-03 và 08 | Q-2612-0047 |
| NEW-COST-06 | Thấp | `ar/charge-search` summary.total_amount cộng thẳng VND và USD (12.199.703,27). Từng tiền tệ thì `total_amt_lcy` đúng | SEA-2612-0039 |
| NEW-COST-07 | Trung bình | Dòng AP phân bổ từ Consol: Quantity = CBM × số kiện (15.136,8 / 8.840), Unit price = số tiền phân bổ, Estimated = 0, nên Qty × Unit price ≠ Amount | SEA-2612-0038/0039 |
| NEW-COST-08 | Cao (chặn luồng Air) | Inquiry Air không có kết quả Cargo Acceptance (`assessments: []`), Manual Reviewing tắt Accept/Reject, không tạo được Quotation (`INQUIRY_NOT_READY`). Thêm: USCMH (Columbus) chỉ là SEA_PORT trong master, không có sân bay để chọn cho tuyến Air | INQ-2612-0042 |
| NEW-COST-09 | Thấp (ngoài phạm vi chi phí) | `consol/general/detail`: tên Consignee, Notify, Agent, Carrier, Shipping line đều hiện "POWER FREIGHT VIETNAM" dù mã là EDGWORMNC / OCENETEXPVIEVNSGN | CSL_2612_0010 |
| Ghi chú | | Quotation lưu amount gồm VAT, Order lưu amount chưa VAT cho cùng dòng giá; Margin/Profit Pricing tính trên số gồm VAT | Q-2612-0047, DANASGN-ORD_2612_0031 |

## 6. Ghi chú thực hiện

- Không test chuyển trạng thái: chạy smoke với `SKIP_BILLABLE=1`. Các chuyển trạng thái do smoke tự làm để tới được Job (Accept, Send to Pricing, Mark as Sent, Receive, Confirm BC, Convert) không được đánh giá trong báo cáo này.
- Trong lúc chạy, `test-data/smoke-e2e.ts` đã được sửa ở commit c801a02 (kỳ vọng phân bổ 1.198,30 / 2.056,70), nên cost cước ở Costing LCL là 1.198,30 / 2.056,70.
- Thay đổi tạm trên máy (chưa commit): `fixtures/index.ts` thêm ghi API khi có `RECORD_API_DIR`; `test-data/smoke-e2e.ts` cho phép đổi tiền tố bằng `SMOKE_PREFIX`; `pages/fms/QuotationPage.ts` in Qty W/M tự tính; 2 smoke thêm `SKIP_BILLABLE`; script mới `tests/cost/` (air-export, lcl-followup, ar-vat-rounding, explore-*).
- Script chạy lại:
  - `SMOKE_PREFIX=AUTO_COST SKIP_BILLABLE=1 RECORD_API_DIR=results/<dir>/raw-fcl npx playwright test tests/smoke/e2e-fcl.spec.ts --project=chromium --no-deps --trace off`
  - `CSL=<CSL_…> JOBS=<job>,<job> npx playwright test tests/cost/lcl-followup.spec.ts --project=chromium --no-deps`
