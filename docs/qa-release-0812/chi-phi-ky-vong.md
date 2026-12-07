# Bảng kỳ vọng chi phí theo bộ sample (kiểm tính đúng chi phí, 04/12/2026)

Nguồn: thư mục "sample Demo" Trinh gửi 04/12 (DN, HBL, hóa đơn cost). Số đọc trực tiếp từ PDF bằng pdftotext.
Quy tắc dùng để tính kỳ vọng:

- Sea LCL: W/M = max(CBM, KG/1.000). Air: Chargeable weight = max(GW, CBM × 1.000.000 / 6.000) (BR-JOB-04, 1:6000).
- Amount = Qty × Unit price, làm tròn VND tới đồng, USD tới 0,01. VAT tính và làm tròn **theo từng dòng**, Total = Subtotal + tổng VAT dòng (DN của sample làm như vậy).
- Quy đổi: số tiền gốc × tỷ giá của dòng; tổng VND phải quy đổi dòng USD trước khi cộng.
- Phân bổ chi phí Consol By CBM: phần Job = tổng × CBM Job / tổng CBM các Job.

## 1. FCL C00001193 (VNSGN → GBSOU, 1 x 20GP, 368 CTN, 4.500 KG, 20 CBM)

AR khách DA NA VI (DN S00001197, VND, VAT 8%):

| Phí | Calc | Qty | Đơn giá | Amount | VAT | Có VAT |
|---|---|---|---|---|---|---|
| Entry Summary Declaration (ESD) | Flat / BL | 1 | 848.050 | 848.050 | 67.844 | 915.894 |
| Origin Terminal Handling (OTHC) | Per 20GP | 1 | 2.500.000 | 2.500.000 | 200.000 | 2.700.000 |
| Origin Documentation Fee (DOC) | Flat / BL | 1 | 969.200 | 969.200 | 77.536 | 1.046.736 |
| Seal Fee (SEAL) | Per 20GP | 1 | 242.300 | 242.300 | 19.384 | 261.684 |
| **Tổng** | | | | **4.559.550** | **364.764** | **4.924.314** |

AR đại lý EWL (DN S00001197/A, USD, Zero rated): International Freight 1 x 20GP × 1.150,00 = **1.150,00 USD**.
Cost (file Test luồng): cước 990 USD/20GP. Sample không có cost phí local.

## 2. LCL C00001224 (VNSGN → GBSOU, ONE ONEYSGNE66931900, 1 x 40GP gom 2 HBL, tổng 56,5 CBM)

| HBL | Khách | Kiện | KG | CBM | W/M đúng |
|---|---|---|---|---|---|
| S00001228 | FASHION GARMENTS 2 (FGL) | 425 | 5.482,5 | 20,8 | max(20,8; 5,4825) = **20,8** |
| S00001229 | DA NA VI | 424 | 8.860,4 | 35,7 | max(35,7; 8,8604) = **35,7** |

Đơn giá W/M suy ra từ DN (giống nhau cho 2 HBL): CFS 226.197, Port Handling 50.266, OTHC 175.931 VND/W/M.

| Phí (VND, VAT 8%) | FGL Amount | FGL VAT | Danavi Amount | Danavi VAT |
|---|---|---|---|---|
| CFS Charge (W/M) | 4.704.898 | 376.392 | 8.075.233 | 646.019 |
| Port Handling (W/M) | 1.045.533 | 83.643 | 1.794.496 | 143.560 |
| Origin Documentation Fee (BL) | 1.005.320 | 80.426 | 1.005.320 | 80.426 |
| Origin Terminal Handling (W/M) | 3.659.365 | 292.749 | 6.280.737 | 502.459 |
| Entry Summary Declaration (BL) | 879.655 | 70.372 | 879.655 | 70.372 |
| **Subtotal / VAT / Total** | **11.294.771** | **903.582** → **12.198.353** | **18.035.441** | **1.442.836** → **19.478.277** |

AR đại lý EWL (USD, Zero rated): FGL 1.329,33; Danavi 2.270,67.

Chi phí Consol thật (AP):
- ONE (DN ONEYSGNE66931900, tỷ giá 24.940): OFT 1.700 USD = 42.398.000; OBS 404 USD = 10.075.760; ESD 35 USD = 872.900; PSS 1.000 USD = 24.940.000; THC 4.000.000; DOC 800.000; Seal 200.000 VND. Cộng **83.286.660 VND**, VAT 263.150, tổng 83.549.810.
- CFS kho ECU: 56,5 W/M × 225.630 = **12.748.095** + Handling 1.504.200/BL, VAT 8%, tổng 15.392.479.

Phân bổ By CBM (FGL 20,8/56,5 = 36,814%; Danavi 35,7/56,5 = 63,186%):

| Tổng cần chia | FGL | Danavi |
|---|---|---|
| Bộ smoke 3.255 USD (3.000 + 200 + 45 + 10) | **1.198,30 USD** | **2.056,70 USD** |
| ONE 83.286.660 VND | 30.661.284 | 52.625.376 |
| CFS ECU 12.748.095 VND | 4.693.104 | 8.054.991 |

> Lưu ý: test-data/smoke-e2e.ts đang kỳ vọng 1.204,23 / 2.050,77 USD. Hai số này **không** khớp tỷ lệ CBM (20,8/56,5); By CBM đúng phải là 1.198,30 / 2.056,70. Cần sửa dữ liệu kỳ vọng của smoke.
> App hiện ra 1.246,02 / 2.008,98 = tỷ lệ (KG × số kiện): 5.482,5×425 / (5.482,5×425 + 8.860,4×424). Xem BUG-SMOKE-09, BUG-SMOKE-15.

## 3. Air import C00001240 (LKCMB → VNSGN, MAWB 738-59136383, HAWB OLEXP0004-24, 62 PKG, 181 KG, CW 181)

- AR khách FGL (DN S00001245, VND): Delivery Order Fee 800.000 + VAT 8% 64.000 = **864.000**.
- AR đại lý Power Freight Lanka (DN S00001245/A, USD, VAT 8%): Relabeling 41,67 + 3,33; Profit Share 46,30 + 3,70 → Subtotal 87,97, VAT 7,03, **Total 95,00 USD**.
- AP: Vạn Hải phí dịch vụ làm hàng 800.000 + 64.000 = 864.000; TCS phí tách HAWB 272.500/HAWB (+8%); TCS 186.000 + 14.880 = 200.880.

## 4. Air export C00001266 (VNHAN → USCMH, MAWB 006-25303773, 105 CTN, GW 1.576,5 KG, 8,738 CBM)

Chargeable weight = max(1.576,5; 8,738 × 1.000.000 / 6.000 = 1.456,33) = **1.576,5 KG**.

AR Asmara Americas (DN S00001271/A, USD, Zero rated):

| Phí | Qty | Đơn giá | Amount |
|---|---|---|---|
| International Freight | 1.576,5 KG | 6,60 | 10.404,90 |
| Trucking charge | 1 | 475,00 | 475,00 |
| Pallet Fee | 1 | 245,00 | 245,00 |
| Customs Clearance | 1 | 95,00 | 95,00 |
| Import Service Charge | 1 | 230,00 | 230,00 |
| Handling Fee | 1 | 65,00 | 65,00 |
| **Total** | | | **11.514,90 USD** |

AP:
- Airline/co-loader (Bee HAN, VND): Airfreight 1.576,5 KG × 165.750 (6,5 USD × 25.500) = **261.304.875** (VAT 0); XRAY 1.576,5 × 433,5 = 683.413 + 8% 54.673 = 738.086; AWB 637.500 + 51.000 = 688.500. Tổng **262.731.461 VND**.
- Đại lý Connected (USD): Trucking 450, Handling 65, tổng hóa đơn 965,00 USD.
