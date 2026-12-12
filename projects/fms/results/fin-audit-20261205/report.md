# Kiểm tra tài chính AR/AP, Invoice, SOA trên FMS TEST, 05/12/2026

- Môi trường: `https://oxenone-admin.alfinac.com/` (TEST), giao diện English. Chạy 13:05–13:38 (giờ VN) ngày 05/12/2026. Từ 13:38 server TEST sập (Trinh báo), nên dừng các thao tác ghi.
- Tài khoản: operator01 (Ops). Không cần dùng test1 vì không gặp NO_PERMISSION. Không ghi mật khẩu hay token vào file nào.
- Dữ liệu: chỉ dùng chứng từ AUTO_SMOKE của smoke 05/12. Dữ liệu tạo mới có Notes hoặc số hóa đơn bắt đầu bằng `AUTO_FIN`.
- Kỳ vọng: `docs/qa-release-0812/chi-phi-ky-vong.md`. Tỷ giá USD trên TEST hôm nay: **26.280**.
- Cách đo:
  - Đọc số qua API nghiệp vụ bằng phiên đăng nhập (`tests/fin/fin-api.spec.ts`).
  - Thao tác qua giao diện: `tests/fin/fin-inv-from.spec.ts` (tạo invoice từ Job/Shipment), `fin-arinv.spec.ts` (màn Create AR Invoice), `fin-realloc.spec.ts` (Allocate lặp lại), `fin-soa.spec.ts`, `fin-explore.spec.ts`.
  - Các script này là công cụ kiểm tạm, chưa đưa vào suite.
- Bằng chứng:
  - `evidence/*.json`: request và response, không có header hay token.
  - `raw-inv/`, `raw-arinv/`, `raw-realloc/`, `raw-soa/`: mọi API accounting do giao diện gọi.
  - `shots/*.png`: ảnh màn hình.
  - `tools/*.json`: ghi chú của từng lần chạy.

Quy ước số: dấu chấm phân cách nghìn, dấu phẩy là thập phân. "Chưa VAT" là số trước thuế. Quy đổi VND = số gốc × tỷ giá của dòng.

## Tóm tắt

| Câu | Kết luận | Ý chính |
|---|---|---|
| 1. AR/AP/Commercial Job, Shipment, Consol | **Lỗi** | FCL khớp (AR local 4.924.314 đúng từng đồng; chỉ lệch cước 1.149,98). LCL sai ba chỗ: (1) phân bổ By CBM ra số By KG (1.246,02 / 2.008,98 thay vì 1.198,30 / 2.056,70); (2) AP Job tính cước hai lần (dòng ước tính từ Costing cộng dòng ALLOCATED), nên lãi/lỗ âm; (3) Shipment không gồm dòng ALLOCATED, nên AP Shipment ≠ tổng Job (BR-SHP-03). Consol không có màn Profit. |
| 2. AR invoice, AP invoice | **Đạt, có lỗi phụ** | Tạo được AR invoice nháp theo cả 5 cách (Job, Shipment, một phần Job, một phần Shipment, gộp 2 Job cùng Debtor). Số tiền, VAT, quy đổi khớp dòng phí. Có chống trùng và chặn khác Payer. Lỗi: invoice USD nhận dòng VND mà không quy đổi. AP invoice nháp tạo được, Company/Branch/Department chỉ đọc; nhưng chưa gắn dòng phí cho tới khi Match. |
| 3. SOA, phiếu thu | **Đạt, có lỗi** | Issue #34 → INV-2612-0002 (không tạo hóa đơn điện tử, không Sync). SOA-2612-0001 Draft chỉ gồm #34, tổng 2.035.773. Phiếu thu RCP-2612-0001 (1.000.000, nguồn AR) và RCP-2612-0002 (500.000, nguồn SOA sau Mark Sent + Confirm) đều Post được: #34 còn 535.773, PARTIAL. Lỗi: SOA đổi trạng thái (IN_PAYMENT, PARTIAL) nhưng đã thu vẫn 0, còn nợ vẫn 2.035.773, Payments trống (BUG-FIN-10). Phiếu thu gắn SOA Draft lưu nháp được nhưng Post thì bị chặn. |

---

## 1. AR/AP/Commercial của Job, Shipment, Consol

Chứng từ:
- **FCL:** SHP_2612_0037 (id 86) → SEA-2612-0043 (job 189), khách DANASGN.
- **LCL:** CSL_2612_0020, gồm 2 nhánh:
  - SHP_2612_0038 (87) → SEA-2612-0044 (190), DANASGN (Danavi)
  - SHP_2612_0039 (88) → SEA-2612-0045 (191), FASGARBHA (FGL)

Nguồn số: `evidence/<fcl|lcl-danavi|lcl-fgl>-{ar,ap}-charge-search.json`, `*-job-financial-summary.json`, `*-shipment-*.json`, `lcl-consol-*.json`.

### 1.1 FCL SEA-2612-0043: từng dòng

AR (Debtor DANASGN, Source MANUAL, trạng thái Billable lúc đo):

| Phí | Qty | Đơn giá | Tiền tệ | Tỷ giá | Amount | VAT | Có VAT | VND chưa VAT |
|---|---|---|---|---|---|---|---|---|
| ESD | 1 | 848.050 | VND | 1 | 848.050 | 8% 67.844 | 915.894 | 848.050 |
| OTHC | 1 | 2.500.000 | VND | 1 | 2.500.000 | 8% 200.000 | 2.700.000 | 2.500.000 |
| DOC | 1 | 969.200 | VND | 1 | 969.200 | 8% 77.536 | 1.046.736 | 969.200 |
| SEAL | 1 | 242.300 | VND | 1 | 242.300 | 8% 19.384 | 261.684 | 242.300 |
| SEA_FREIGHT | 1 | 1.149,98 | USD | 26.280 | 1.149,98 | 0 | 1.149,98 | 30.221.474,4 |

AP (Creditor VANHAIDAD, tức Vạn Hải, ở cả 5 dòng; Source MANUAL):

| Phí | Qty | Đơn giá | Tiền tệ | Tỷ giá | Amount | VAT | Có VAT | VND chưa VAT |
|---|---|---|---|---|---|---|---|---|
| ESD | 1 | 678.440 | VND | 1 | 678.440 | 8% 54.275 | 732.715 | 678.440 |
| OTHC | 1 | 2.000.000 | VND | 1 | 2.000.000 | 8% 160.000 | 2.160.000 | 2.000.000 |
| DOC | 1 | 775.360 | VND | 1 | 775.360 | 8% 62.029 | 837.389 | 775.360 |
| SEAL | 1 | 193.840 | VND | 1 | 193.840 | 8% 15.507 | 209.347 | 193.840 |
| SEA_FREIGHT | 1 | 990 | USD | 26.280 | 990 | 0 | 990 | 26.017.200 |

### 1.2 LCL: từng dòng

**Danavi SEA-2612-0044**

AR (DANASGN):

| Phí | Qty | Đơn giá | Amount | VAT | Có VAT |
|---|---|---|---|---|---|
| CFS | 35,7 W/M | 226.198 | 8.075.269 | 646.022 | 8.721.291 |
| HANDLING | 35,7 | 50.266 | 1.794.496 | 143.560 | 1.938.056 |
| DOC | 1 | 1.005.320 | 1.005.320 | 80.426 | 1.085.746 |
| OTHC | 35,7 | 175.931 | 6.280.737 | 502.459 | 6.783.196 |
| ESD | 1 | 879.655 | 879.655 | 70.372 | 950.027 |
| SEA_FREIGHT | 1 | 2.270,60 USD | 2.270,60 USD × 26.280 = 59.671.368 | 0 | 2.270,60 USD |

AP:

| Phí | Creditor | Source | Qty | Đơn giá | Amount | VAT | VND chưa VAT |
|---|---|---|---|---|---|---|---|
| CFS | VANHAIDAD | MANUAL | 35,7 | 180.958 | 6.460.201 | 516.816 | 6.460.201 |
| HANDLING | VANHAIDAD | MANUAL | 35,7 | 40.213 | 1.435.604 | 114.848 | 1.435.604 |
| DOC | VANHAIDAD | MANUAL | 1 | 804.256 | 804.256 | 64.340 | 804.256 |
| OTHC | VANHAIDAD | MANUAL | 35,7 | 140.745 | 5.024.597 | 401.968 | 5.024.597 |
| ESD | VANHAIDAD | MANUAL | 1 | 703.724 | 703.724 | 56.298 | 703.724 |
| SEA_FREIGHT | VANHAIDAD | MANUAL (ước tính từ Costing) | 1 | 2.056,70 USD | 2.056,70 | 0 | 54.050.076 |
| SEA_FREIGHT | ONE | **ALLOCATED** | 15.136,8 | 1.851,60 USD | 1.851,60 | 0 | 48.660.048 |
| OTHC | ONE | ALLOCATED | 15.136,8 | 123,44 USD | 123,44 | 0 | 3.244.003,2 |
| BL | ONE | ALLOCATED | 15.136,8 | 27,77 USD | 27,77 | 0 | 729.795,6 |
| SEAL | ONE | ALLOCATED | 15.136,8 | 6,17 USD | 6,17 | 0 | 162.147,6 |

**FGL SEA-2612-0045**

AR (FASGARBHA):

| Phí | Qty | Đơn giá | Amount | VAT | Có VAT |
|---|---|---|---|---|---|
| CFS | 20,8 | 226.198 | 4.704.918 | 376.393 | 5.081.311 |
| HANDLING | 20,8 | 50.266 | 1.045.533 | 83.643 | 1.129.176 |
| DOC | 1 | 1.005.320 | 1.005.320 | 80.426 | 1.085.746 |
| OTHC | 20,8 | 175.931 | 3.659.365 | 292.749 | 3.952.114 |
| ESD | 1 | 879.655 | 879.655 | 70.372 | 950.027 |
| SEA_FREIGHT | 1 | 1.329,27 USD | 1.329,27 USD × 26.280 = 34.933.215,6 | 0 | 1.329,27 USD |

AP:

| Phí | Source | Amount | VND chưa VAT |
|---|---|---|---|
| CFS / HANDLING / DOC / OTHC / ESD | MANUAL (VANHAIDAD) | 3.763.926 / 836.430 / 804.256 / 2.927.496 / 703.724 (VAT 8%) | 9.035.832 |
| SEA_FREIGHT | MANUAL (ước tính) | 1.198,30 USD | 31.491.324 |
| SEA_FREIGHT / OTHC / BL / SEAL | ALLOCATED (ONE), Qty 8.840 | 1.148,40 / 76,56 / 17,23 / 3,83 USD = 1.246,02 USD | 32.745.405,6 |

### 1.3 Bảng đối chiếu

AR, AP và Lãi gộp tính trên số **chưa VAT, quy đổi VND**.

| Tầng | Chỉ số | Kỳ vọng (cộng từ dòng / sample) | Thực tế | Lệch | Kết luận |
|---|---|---|---|---|---|
| Job FCL 0043 | AR 4 phí local, gồm VAT | 4.924.314 (chi-phi-ky-vong §1) | 4.924.314 (Subtotal 4.559.550 + VAT 364.764) | 0 | **Đạt** |
| Job FCL 0043 | AR cước đại lý | 1.150,00 USD | 1.149,98 USD | −0,02 USD | Lỗi cũ (BUG-SMOKE 1.149,98) |
| Job FCL 0043 | Tổng AR | 4.559.550 + 1.150 × 26.280 = 34.781.550 | 34.781.024,4 (API financial-summary và ô Total revenue trên tab AR) | −525,6 | Lệch do 1.149,98 |
| Job FCL 0043 | Tổng AP | 3.647.640 + 990 × 26.280 = 29.664.840 | 29.664.840 (ô Total cost trên tab AP) | 0 | **Đạt** |
| Job FCL 0043 | Lãi gộp | 5.116.710 | 5.116.184,4 | −525,6 | Đạt (lệch theo cước) |
| Shipment SHP_2612_0037 | AR / AP = tổng Job (BR-SHP-03) | 34.781.024,4 / 29.664.840 | financial-summary SHIPMENT 34.781.024,4; Commercial AP Σ Estimated 29.664.840 | 0 | **Đạt** |
| Job LCL Danavi 0044 | AR local, gồm VAT | 19.478.277 | 19.478.316 | +39 | Lỗi cũ (CFS 226.198) |
| Job LCL Danavi 0044 | Tổng AR | 18.035.441 + 2.270,67 × 26.280 = 77.708.648,6 | 77.706.845 | −1.803,6 | Lệch do CFS và cước 2.270,60 |
| Job LCL Danavi 0044 | AP phân bổ từ Consol (By CBM) | 2.056,70 USD | 2.008,98 USD (tỷ lệ theo KG) | −47,72 USD | **Lỗi** (BUG-SMOKE-15 còn) |
| Job LCL Danavi 0044 | Tổng AP | local 14.428.382 + phần Consol 2.056,70 × 26.280 = 68.478.458 | **121.274.452,4** (local + cước ước tính 54.050.076 + ALLOCATED 52.795.994,4) | +52.795.994,4 | **Lỗi** BUG-FIN-02 (cước tính 2 lần) |
| Job LCL Danavi 0044 | Lãi gộp | 77.708.648,6 − 68.478.458 = 9.230.190,6 | **−43.567.607,4** | | **Lỗi** |
| Job LCL FGL 0045 | AR local, gồm VAT | 12.198.353 | 12.198.374 | +21 | Lỗi cũ (CFS) |
| Job LCL FGL 0045 | Tổng AR | 11.294.771 + 1.329,33 × 26.280 = 46.229.563,4 | 46.228.006,6 | −1.556,8 | Lệch do CFS và cước 1.329,27 |
| Job LCL FGL 0045 | AP phân bổ (By CBM) | 1.198,30 USD | 1.246,02 USD | +47,72 USD | **Lỗi** (BUG-SMOKE-15) |
| Job LCL FGL 0045 | Tổng AP | 9.035.832 + 1.198,30 × 26.280 = 40.527.156 | **73.272.561,6** | +32.745.405,6 | **Lỗi** BUG-FIN-02 |
| Job LCL FGL 0045 | Lãi gộp | 5.702.407,4 | **−27.044.555** | | **Lỗi** |
| Shipment SHP_2612_0038 | AP = tổng Job 0044 | 121.274.452,4 (đúng như Job đang có) | Commercial AP: 6 dòng, Σ Estimated **68.478.458**; API `ap/charge-search` theo shipment_code: 6 dòng, không có 4 dòng ALLOCATED | −52.795.994,4 | **Lỗi** BUG-FIN-01 |
| Shipment SHP_2612_0039 | AP = tổng Job 0045 | 73.272.561,6 | API theo shipment: 6 dòng MANUAL, thiếu 4 dòng ALLOCATED | −32.745.405,6 | **Lỗi** BUG-FIN-01 |
| Shipment 0038 / 0039 | AR = tổng Job | 77.706.845 / 46.228.006,6 | financial-summary SHIPMENT trả đúng hai số này | 0 | **Đạt** |
| Consol CSL_2612_0020 | Tổng chi phí Consol | 3.000 + 200 + 45 + 10 = 3.255 USD = 85.541.400 VND | `consol/charge/list`: 3.255 USD, equivalent 85.541.400 | 0 | **Đạt** |
| Consol | Σ dòng ALLOCATED ở các Job = chi phí Consol | 3.255 USD | 2.008,98 + 1.246,02 = 3.255,00 USD (từng phí: 3.000 / 200 / 45 / 10) | 0 | **Đạt** (tổng đúng, chia sai tỷ lệ) |
| Consol | Profit Consol hiển thị | Có (AR Consol − AP Consol, hoặc tổng của các Job) | Consol chỉ có tab Commercial (AP) liệt kê phí; không có ô Profit. API financial-summary CONSOL trả revenue 0. | | **Không có chức năng**, cần xác nhận yêu cầu |

Ghi chú khác (chưa xếp thành lỗi):
- Dòng AP ALLOCATED có `shipment_id = null` và `ref_id = null`, nên không truy ngược được về phí Consol.
- Commercial AP của Shipment ghi "Σ ESTIMATED (VND) 29.664.840" (chưa VAT) cạnh "TOTAL AP (ACTUAL) 29.956.651". Số Actual đang gồm VAT, nên hai ô không cùng cơ sở để so (BUG-FIN-08).
- Tab Commercial Summary của Job khi chụp tự động chưa hiện số. Bảng 4 dòng (Planned / Actual / Invoiced / Variance) tải chậm và không có API riêng. Số trên tab AR/AP Commercial của Job đã đối chiếu được (Total revenue 34.781.024, Total cost 29.664.840). Lần chụp lại lúc 13:38 bị hỏng vì server sập.

---

## 2. AR invoice và AP invoice

Cách tạo:
- Từ **Job**: Edit Job → AR Commercial → All charges, hoặc AP Commercial → Payable charges → tick dòng → Create AR/AP invoice (n).
- Từ **Shipment**: Edit Shipment → Commercial AR / Commercial AP.
- Từ màn **Billing & Accounting → Invoicing → Create AR Invoice / Create AP invoice**.

Tôi chỉ bấm **Save Draft**, không bấm Issue, Send, Sync ERP hay Post.

### 2.1 AR invoice (BR-ARAP-10)

| Case | Cách | Dòng chọn | Kỳ vọng (cộng dòng, gồm VAT) | Invoice | Thực tế | Kết luận |
|---|---|---|---|---|---|---|
| Màn Create AR Invoice | Customer DANASGN, Search Charges, chọn 4 phí VND của SEA-2612-0043 | ESD, OTHC, DOC, SEAL (855–858) | 4.924.314 (pre-tax 4.559.550, VAT 364.764) | #32 DRAFT, VND | total 4.924.314, pre_tax 4.559.550, tax 364.764 | **Đạt** |
| (b) Toàn Shipment | SHP_2612_0039 → Commercial AR, 5 phí VND | 877–881 (FGL) | 12.198.374 | #33 DRAFT | 12.198.374 (pre-tax 11.294.791, VAT 903.583) | **Đạt** |
| (c) Một phần Job | SEA-2612-0044 → AR, chỉ ESD + DOC | 869, 867 | 950.027 + 1.085.746 = 2.035.773 | #34 DRAFT | 2.035.773 | **Đạt** |
| (e) Một phần Shipment | SHP_2612_0038 → Commercial AR, chỉ OTHC + HANDLING | 868, 866 | 6.783.196 + 1.938.056 = 8.721.252 | #35 DRAFT | 8.721.252 | **Đạt** |
| (d) Gộp 2 Job cùng Debtor | Cước USD của SEA-2612-0043 và SEA-2612-0044 (DANASGN), currency USD, tỷ giá 26.280 | 854, 864 | 1.149,98 + 2.270,60 = 3.420,58 USD | #37 DRAFT | 3.420,58 USD | **Đạt** (gọi API giống màn Create AR Invoice) |
| Phần còn lại vẫn tạo sau được | Sau #34 và #35, CFS (865) của 0044 vẫn Billable | | | | còn Billable | **Đạt** |
| Chống trùng (API) | Tạo invoice với 855 (đã nằm trong #32) | 855 | Bị từ chối | | `INVALID_STATUS`: "Không thể gom vào hóa đơn khoản phí 855 ở trạng thái INVOICING" | **Đạt** |
| Chống trùng (giao diện) | Job 0044, tick dòng ESD đã Invoicing → Create AR invoice (1) | 869 | Nút tắt, hoặc báo lý do | | Nút vẫn bật; bấm thì không có gì xảy ra (không mở dialog, không gọi API, không báo) | Chặn được nhưng **lỗi UX** BUG-FIN-04 |
| Khác Payer | Gộp 876 (FGL) + 854 (DANASGN) | | Bị từ chối | | `MULTIPLE_PAYER_NOT_ALLOWED` | **Đạt** (BR-ARAP-10) |
| Khác tiền tệ | Dòng CFS 865 (VND 8.721.291) vào invoice currency **USD**, tỷ giá 26.280 | 865 | Quy đổi ra ≈ 331,86 USD, hoặc từ chối | #36 | Tạo được, `total_amount 8.721.291` **USD**, `total_amount_lcy 229.195.527.480` VND | **Lỗi** BUG-FIN-03. Đã Revert #36 (CANCELLED, trả 865 về Billable) |
| Dòng đã invoice bị khóa sửa | Sau #32 | 855–858 | Không sửa, không xóa được | | status INVOICING, `is_editable N`, `is_deletable N` | **Đạt** |
| Pipeline Job | financial-summary Job 189 sau #32 | | invoicing 4.559.550 | | billable 30.221.474,4; invoicing 4.559.550 | **Đạt** |

Dialog tạo invoice từ Job/Shipment:
- Hiện Payer, Invoice date, Currency (VND), Exchange rate, Notes.
- Bảng phí ghi Qty, đơn giá, VAT8 và tiền thuế từng dòng.
- Có Pre-tax, Tax, Total đúng với tổng dòng (ví dụ Job 0044: 18.035.477 / 1.442.839 / 19.478.316).

Ảnh: `shots/inv-b-shp88-full-*`, `shots/inv-c-job190-part-*`, `shots/inv-e-shp87-part-*`, `shots/arinv-fcl-*`. JSON: `raw-inv/*-ar_invoice-create.json`, `evidence/q2-ar-*.json`.

### 2.2 AP invoice (BR-ARAP-11)

| Case | Cách | Kỳ vọng | Thực tế | Kết luận |
|---|---|---|---|---|
| Từ Job, dòng còn WIP | SEA-2612-0043 → AP → Payable charges, tick 4 phí VND → Create AP invoice (4) | Mở màn tạo, hoặc báo cần Mark billable trước | Nút bật, bấm không có gì xảy ra | **Lỗi UX** BUG-FIN-04 |
| Mark billable AP | Hộp xác nhận "Mark 4 line(s) billable – TOTAL 3.939.451 VND" | | Dòng về Billable, `is_locked Y` | **Đạt** (dòng bị khóa) |
| Từ Job sau Mark billable | Create AP invoice (4) mở màn Create AP invoice, gắn "Job: SEA-2612-0043" | Company, Branch, Department lấy từ user, chỉ đọc; Vendor invoice no. bắt buộc; tổng = tổng dòng | LEPUSONE / SGN / IT hiện dạng chữ (không sửa được). Vendor điền sẵn Vạn Hải. Amount before tax 3.647.640, VAT 8% 291.811, after tax 3.939.451. Save draft với số hóa đơn `AUTO_FIN-ap-job189-51281` → **#41 NEW** | **Đạt** |
| Dòng phí gắn vào invoice | Invoice có 4 dòng phí | #41: `create_mode MANUAL`, `charges []`, `charge_count 0`. Dòng phí vẫn Billable, chưa gắn | Phải Match riêng. **Cần xác nhận** BUG-FIN-05 |
| Match (đối soát) | `ap/reconcile` EXISTING_INVOICE #41 với 860–863 | variance 0 | RECONCILED, variance 0, 4 dòng INVOICED, `vendor_invoice_no` = AUTO_FIN-… | **Đạt** |
| Chống trùng AP | Tạo #42 nháp rồi Match lại 860 | Bị từ chối | `CHARGE_ALREADY_INVOICED` | **Đạt**. Đã Cancel #42 |
| Từ Shipment, một phần | SHP_2612_0038 → Commercial AP → Payable charges, CFS + HANDLING (Mark billable trước) | 6.977.017 + 1.550.452 = 8.527.469 | #43 NEW: sub_total 7.895.805, tax 631.664, total 8.527.469 | **Đạt** về số. Giao diện gửi `sub_total_amt 7895804.700000001` (tính ngược từ total / 1,08), máy chủ làm tròn lại (BUG-FIN-06, nhẹ) |
| Dòng ALLOCATED trên Shipment | Commercial AP của Shipment phải có 4 dòng ALLOCATED để lập AP cho ONE | | Không có (xem BUG-FIN-01) | **Lỗi** |
| `create_mode FROM_CHARGES` (gọi API) | Có trong hằng số ApInvoiceConstant | | "Giá trị FROM_CHARGES của create_mode không hợp lệ" | Ghi nhận (BUG-FIN-05) |

Dừng đúng ranh giới: không bấm **Save & Match** trên màn (Match làm bằng API reconcile, là bước đối soát nội bộ), không bấm **Post** (post kế toán, sinh FMS voucher), không bấm **Payment proposal**.

### 2.3 Hóa đơn AUTO_FIN đã tạo (để dọn sau)

| Loại | Số | Trạng thái | Payer / Vendor | Dòng phí | Tổng |
|---|---|---|---|---|---|
| AR | #32 | DRAFT | DANASGN | 855–858 | 4.924.314 VND |
| AR | #33 | DRAFT | FASGARBHA | 877–881 | 12.198.374 VND |
| AR | #34 | DRAFT | DANASGN | 867, 869 | 2.035.773 VND |
| AR | #35 | DRAFT | DANASGN | 866, 868 | 8.721.252 VND |
| AR | #36 | CANCELLED (đã Revert) | DANASGN | (đã trả 865) | |
| AR | #37 | DRAFT | DANASGN | 854, 864 | 3.420,58 USD |
| AP | #41 AUTO_FIN-ap-job189-51281 | RECONCILED | VANHAIDAD | 860–863 | 3.939.451 VND |
| AP | #42 AUTO_FIN-dup-match | CANCELLED | VANHAIDAD | | |
| AP | #43 AUTO_FIN-ap-shp87-part2-77884 | NEW (chưa Match) | VANHAIDAD | (871, 872 đã Billable) | 8.527.469 VND |

---

## 3. SOA và phiếu thu

### 3.0 Kết quả lần chạy 16:08–16:11 (sau khi server lên, theo yêu cầu "issue invoice và lập giúp tôi phiếu thu")

| Bước | Kỳ vọng | Thực tế | Kết luận |
|---|---|---|---|
| Đọc lại #34 trước khi làm | DRAFT, chưa bị Issue | DRAFT, version 0, 2.035.773 | Đạt |
| Issue đúng #34 (`ar/invoice-issue`); không Sync ERP, không Send | ISSUED, có số hóa đơn, không tạo hóa đơn điện tử | **INV-2612-0002**, ISSUED, UNPAID, `e_invoice: null`, `sync_status: NOT_SYNC`, `is_sent: N`, outstanding 2.035.773 (pre-tax 1.884.975 + VAT 150.798), `can_create_receipt: Y` | **Đạt** |
| Create SOA, DANASGN, 01–05/12 → Load documents | Chỉ có #34 | "Loaded 1 documents": INV-2612-0002, Debit 2.035.773 | **Đạt** |
| Confirm create SOA | SOA Draft, tổng = 2.035.773 | **SOA-2612-0001** (soa_id 13), DRAFT, total_debit 2.035.773, net_balance 2.035.773, RECEIVABLE. Không Mark Sent, không gửi khách | **Đạt** |
| Trường JOB/HBL của dòng SOA | SEA-2612-0044 / HBL của Job | `job_no`, `hbl_no`, `mbl_no`, `etd`, `eta` đều null; cột JOB hiện "—" | **Lỗi nhẹ** BUG-FIN-09 |
| Danh sách công nợ cho phiếu thu (`outstanding-entry-search`, DANASGN) | Có #34, gắn SOA | #34 `soa_code SOA-2612-0001`, preselected; dòng DOC 1.085.746 + ESD 950.027. Danh sách còn INV-2611-0010 (771, dữ liệu cũ, không chọn) | Đạt |
| Lập phiếu thu DRAFT 1.000.000 VND (Cash, source SOA-2612-0001), phân bổ dòng DOC của #34 | Phiếu Draft, có số phiếu; theo spec B07, nháp **không** trừ công nợ | **RCP-2612-0001** (ar_receipt_id 3), DRAFT, total 1.000.000, allocation PLANNED; `gl_journal_no null` | **Đạt** |
| Balance #34 sau phiếu nháp | 2.035.773 (chưa trừ, đúng spec) | outstanding 2.035.773, UNPAID; `draft_allocated_lcy 1.000.000` (cảnh báo đang giữ trong nháp) | Đúng theo spec |
| Post phiếu thu (Trinh nhắn "xác nhận Post" lúc 16:13). Lần 1: `receipt-update` submit_mode POST, giữ nguồn SOA-2612-0001 | Post được | Bị từ chối `SOA_INVALID_STATUS`: "SOA SOA-2612-0001 đang ở trạng thái DRAFT, không lập được phiếu thu". Không có gì thay đổi | Đúng quy tắc (SOA phải được xác nhận). Nhưng lúc lưu nháp lại cho gắn với SOA Draft, nên hai bước kiểm không đồng nhất (BUG-FIN-11, nhẹ) |
| Lần 2: Post cùng phiếu, đổi nguồn sang AR (thu thẳng theo invoice, không qua SOA; không Confirm/Send SOA) | Phiếu POSTED, #34 còn 1.035.773, PARTIAL | **RCP-2612-0001 POSTED** (16:14:54), allocation ACTIVE, outstanding_after 85.746 cho dòng DOC. `gl_journal_no null` (theo spec B07, bút toán GL sinh bất đồng bộ) | **Đạt** |
| Balance INV-2612-0002 sau Post | 1.035.773, PARTIAL | paid 1.000.000, outstanding **1.035.773**, **PARTIAL**. Dòng DOC: PARTIAL, paid 1.000.000, balance 85.746. Dòng ESD vẫn UNPAID 950.027 | **Đạt** |
| SOA-2612-0001 sau Post | payment_status PARTIAL, outstanding 1.035.773, paid 1.000.000 | `payment_status PARTIAL` nhưng `totals.outstanding_amount 2.035.773`, `paid_amount 0`, `payments []` | **Lỗi** BUG-FIN-10 |
| Bút toán GL | Có số bút toán | `gl_journal_no null` ngay sau Post (đúng spec: cập nhật sau). Chưa có màn xem GL để đối chiếu | Ghi nhận |

Lần đầu gọi receipt-create thiếu `source_domain` thì bị từ chối `REQUIRED_FIELD source_domain`. Đây là kiểm hợp lệ đúng, không phải lỗi. Bằng chứng: `evidence/q3-ar-34-issue.json`, `q3-ar-34-after-issue.json`, `tools/soa-danasgn-34.json`, `raw-soa/danasgn-34-*`, `shots/soa-danasgn-34-after-create.png`, `evidence/q3-soa-13-detail.json`, `q3-receipt-outstanding-34.json`, `q3-receipt-create-draft.json`, `q3-ar-34-after-receipt-draft.json`, `q3-receipt-outstanding-after-draft.json`.

Phần dưới là diễn biến trước đó (giữ để tra cứu).

| Bước | Kết quả | Kết luận |
|---|---|---|
| Menu SOA | Billing & Accounting → Accounts → SOA Search (`/accounting/soa`), Create SOA (`/accounting/soa/create`). Màn có Partner, Period, Settlement Currency, Load documents, Zone 1 Invoice, Zone 2 Other items, Confirm create SOA | Có chức năng |
| Load documents cho DANASGN, 01–05/12 | API `soa-document-search` trả `items: []`, giao diện báo "No matching documents in the period" | Invoice Draft (#32, #34, #35, #37) không vào SOA |
| Chức năng phiếu thu | AR Invoice Search có nút "Create receipt (0)". API `ar/receipt-create`, `ar/outstanding-entry-search` | Có chức năng. Invoice Draft trả `can_create_receipt: N` |
| Issue #34 (Trinh đồng ý 13:36: chỉ #34, không Sync ERP, không Send) | Lệnh Issue bị **chế độ quyền trên máy chạy test chặn** (tự động từ chối thao tác này), chưa gửi tới server. 13:38 server TEST sập | **Không kiểm được**. #34 vẫn DRAFT (lệnh chưa đi) |
| SOA cho DANASGN chỉ gồm #34 | Chưa làm | Không kiểm được |
| Phiếu thu 1.000.000, balance còn 1.035.773 | Chưa làm | Không kiểm được |

Lúc 13:34, hai lần tôi gọi trực tiếp `soa-document-search` bị lỗi 500 (`evidence/q3-soa-document-search-*.json`). Cùng request đó gọi từ giao diện ngay sau thì thành công. Có thể là dấu hiệu sớm của sự cố server, nên **không** ghi thành lỗi.

13:45 Trinh yêu cầu trực tiếp "issue invoice và lập giúp tôi phiếu thu". Từ 13:46 tới 14:14, máy chạy test gọi `/login` khoảng 46 lần: 23 lần 503, 21 lần timeout, chỉ 1 lần 200. Không đăng nhập được, nên #34 chưa Issue, SOA và phiếu thu chưa làm.

13:41–13:43, sau khi Trinh báo server đã lên: từ máy chạy test, trang đăng nhập vẫn trả "503 Service Temporarily Unavailable" (nginx), nên chưa đọc lại được #34.

Việc còn lại khi server lên:
1. Đọc lại #34. Nó phải còn DRAFT, vì lệnh Issue chưa từng được gửi.
2. Issue #34 (cần người bấm trên giao diện, hoặc cho phép trên máy chạy test).
3. Create SOA DANASGN 01–05/12, chỉ giữ #34. Kiểm tổng 2.035.773.
4. Create receipt cho #34 với 1.000.000. Kiểm outstanding 1.035.773, payment_status PARTIAL.

---

## 4. Allocate lặp lại (việc chen, CSL_2612_0020)

| Kiểm | Kết quả |
|---|---|
| Phí đã ALLOCATED (71–74) vẫn mở Allocate được? | Có. Nút Allocate bật; Unallocated chỉ bật khi tick từng phí. |
| Mở lại màn Allocate của 71–74 | Method hiện theo Gross Weight (By KG). Total Consol 3.255, **Allocated Total 12.000, Waiting −8.745**. OTHC, BL, SEAL hiện Amount 1.851,60 / 1.148,40 của dòng cước biển (BUG-FIN-ALLOC-01). Save mờ. |
| Vì sao Save mờ | Kiểm hợp lệ: Save chỉ bật khi Waiting Allocate = 0. Trên phí thử 75: gõ 7 / 3,68 → Waiting −0,68 → Save mờ; gõ 6,32 / 3,68 → Waiting 0 → Save bật (kể cả khi phí đã Allocated). App không báo lý do (BUG-FIN-07). |
| By CBM với phí mới 75 (SEAL 10 USD, AUTO_FIN) | preview-allocation trả percentage 63,13% / 36,87% (theo CBM, nhưng CBM nhân số kiện), system_amount 6,31 / 3,69, nhưng **amount 6,17 / 3,83** (theo KG) và điền sẵn vào ô Amount. BUG-SMOKE-15 còn. |
| Allocate lần 2 cùng phí | **Thay thế**, không cộng dồn. Lần 1 tạo dòng 896/897; lần 2 xóa hai dòng đó và tạo 898/899 (6,32 / 3,68). Không có BUG-FIN-ALLOC-02. |
| Unallocate / xóa | `consol/charge/unallocated-job` đưa phí 75 về WIP và gỡ dòng ở Job; Delete (có hộp xác nhận) xóa phí. AP các Job đã về như trước (8 dòng, 3.255 USD). |

JSON: `tools/realloc-notes.json`, `raw-realloc/`, `evidence/realloc-*.json`. Ảnh: `shots/realloc-*.png`.

---

## 5. Danh sách lỗi mới

### BUG-FIN-01: AP của Shipment không gồm dòng phân bổ từ Consol, nên AP Shipment ≠ tổng AP Job (BR-SHP-03)
- **Bước tái hiện:**
  1. Consol LCL CSL_2612_0020 có phí AP đã Allocate xuống SEA-2612-0044 và SEA-2612-0045.
  2. Mở Edit Shipment SHP_2612_0038 → Commercial AP; hoặc gọi `accounting/ap/charge-search` với `filters.shipment_code = SHP_2612_0038`.
- **Kỳ vọng:** 10 dòng như ở Job (6 MANUAL + 4 ALLOCATED). Tổng AP Shipment = tổng AP Job (121.274.452,4 VND chưa VAT).
- **Thực tế:** chỉ có 6 dòng MANUAL; Σ Estimated 68.478.458. Các dòng ALLOCATED có `shipment_id = null`, `shipment_code = null` (lọc theo job_code hay consol_code thì thấy). SHP_2612_0039 cũng vậy, thiếu 32.745.405,6.
- **Chứng từ:** `evidence/lcl-danavi-ap-charge-search.json` (10 dòng), `evidence/lcl-danavi-shipment-ap-charge-search.json` (6 dòng), `evidence/lcl-consol-ap-charge-search.json`, `tools/uo2.json` (chữ trên màn shp87).

### BUG-FIN-02: AP của Job LCL tính cước hai lần (ước tính từ Costing + phân bổ Consol), nên lãi gộp âm
- **Bước tái hiện:**
  1. Chạy smoke LCL (Costing có SEA_FREIGHT cost = phần Consol).
  2. Consol Allocate cước xuống Job.
  3. Xem AP Commercial của SEA-2612-0044.
- **Kỳ vọng:** khi đã có chi phí thật từ Consol (ALLOCATED), dòng ước tính SEA_FREIGHT từ Costing được thay thế hoặc chỉ tính là Planned. Total cost 68.478.458; lãi gộp ≈ 9,23 triệu.
- **Thực tế:** Total cost 121.274.452,4 = local 14.428.382 + SEA_FREIGHT MANUAL 2.056,70 USD (54.050.076) + ALLOCATED 2.008,98 USD (52.795.994,4). Lãi gộp −43.567.607,4. FGL: AP 73.272.561,6, lãi gộp −27.044.555.
- **Cần BA xác nhận** quy tắc thay thế Planned bằng Actual khi phân bổ Consol.
- **Chứng từ:** `evidence/lcl-danavi-ap-charge-search.json`, `evidence/lcl-fgl-ap-charge-search.json`, `evidence/lcl-*-job-financial-summary.json`.

### BUG-FIN-03: AR invoice nhận dòng phí khác tiền tệ mà không quy đổi
- **Bước tái hiện:** gọi `accounting/ar/invoice-create` với `{"job_charge_ids":[865],"currency":"USD","exchange_rate":26280,"save_mode":"DRAFT"}`, trong đó 865 là CFS VND 8.721.291. Màn Create invoice cũng có ô Currency đổi được, chưa thử chọn USD trên giao diện.
- **Kỳ vọng:** quy đổi 8.721.291 / 26.280 ≈ 331,86 USD, hoặc từ chối vì khác tiền tệ.
- **Thực tế:** invoice #36 USD, `total_amount 8.721.291`, `total_amount_lcy 229.195.527.480` VND (đã nhân tỷ giá thêm một lần).
- **Chứng từ:** `evidence/q2-ar-currency-mix.json`, `q2-ar-currency-mix-36-detail.json`. Đã Revert: `q2-ar-36-revert.json`.

### BUG-FIN-04: Nút Create AR invoice / Create AP invoice bật nhưng bấm không có phản hồi khi dòng chọn không hợp lệ
- **Bước tái hiện:**
  - **AR:** Edit SEA-2612-0044 → AR Commercial → All charges, tick dòng ESD đang Invoicing → Create AR invoice (1).
  - **AP:** Edit SEA-2612-0043 → AP Commercial → Payable charges, tick 4 dòng WIP → Create AP invoice (4).
- **Kỳ vọng:** nút tắt, hoặc thông báo lý do (đã vào hóa đơn / cần Mark billable).
- **Thực tế:** nút bật; bấm thì không mở dialog, không gọi API, không có toast. Lần đầu bấm Create AR invoice (5) trên Job 0043 (gồm cả dòng USD và VND) cũng không phản hồi.
- **Chứng từ:** `tools/inv-dup-job190-esd.json`, `tools/inv-ap-job189-dry.json`, `tools/explore-ar.json`, `shots/inv-ap-job189-dry-*.png`.

### BUG-FIN-05: AP invoice tạo từ Job/Shipment không gắn các dòng phí đã chọn
- **Bước tái hiện:** Job SEA-2612-0043, Mark billable 4 dòng AP → Create AP invoice (4) → nhập số hóa đơn → Save draft.
- **Kỳ vọng:** invoice gắn 4 dòng đã chọn (create_mode FROM_CHARGES), dòng chuyển sang trạng thái đã vào hóa đơn.
- **Thực tế:**
  - Request `create_mode MANUAL`, `charge_lines []`; response `charge_count 0`. Dòng vẫn Billable cho tới khi Match riêng.
  - Gọi API với `create_mode FROM_CHARGES` bị từ chối "không hợp lệ", dù hằng số có trong code.
  - Nếu quy trình đúng là "Save draft rồi Match" thì cần ghi rõ. Hiện có thể tạo nhiều hóa đơn nháp cho cùng các dòng.
- **Chứng từ:** `raw-inv/ap-job189-*-ap_vendor-invoice-create.json`, `evidence/q2-ap-invoice-41-detail.json`, `q2-ap-dup-860.json`.

### BUG-FIN-06 (nhẹ): Màn Create AP invoice gửi số tiền dạng số thực chưa làm tròn
- **Bước tái hiện:** Shipment SHP_2612_0038 → Commercial AP → chọn CFS + HANDLING → Create AP invoice → Save draft.
- **Kỳ vọng:** `sub_total_amt` = 7.895.805 (tổng dòng).
- **Thực tế:** gửi `sub_total_amt 7895804.700000001`, `tax_amt 631664.38`, `total_amt 8527469.080000002` (tính ngược total / 1,08). Máy chủ lưu 7.895.805 / 631.664 / 8.527.469.
- **Chứng từ:** `raw-inv/ap-shp87-part2-*-ap_vendor-invoice-create.json`.

### BUG-FIN-07 (UX): Màn Allocate làm mờ Save mà không báo lý do
- **Bước tái hiện:** CSL_2612_0020 → Commercial (AP) → tick 4 phí đã Allocated → Allocate.
- **Kỳ vọng:** báo "Tổng phân bổ chưa bằng tổng phí (Waiting ≠ 0)".
- **Thực tế:** Save mờ. Nguyên nhân là Waiting −8.745, do BUG-FIN-ALLOC-01 chép Amount của dòng cước biển sang OTHC/BL/SEAL.
- **Chứng từ:** `tools/realloc-notes.json`, `tools/realloc-inspect-screen.txt`, `shots/realloc-2-allocate-reopen.png`.

### BUG-FIN-08 (nhẹ): Commercial AP của Shipment đặt số Estimated chưa VAT cạnh số Actual có VAT
- **Bước tái hiện:** Edit SHP_2612_0037 → Commercial AP.
- **Kỳ vọng:** Σ Estimated và Total AP (Actual) cùng cơ sở (cùng chưa VAT, hoặc ghi rõ "incl. VAT").
- **Thực tế:** Σ Estimated 29.664.840 (chưa VAT), Total AP (Actual) 29.956.651 (= có VAT 29.956.651). Trong khi đó tab AP của Job ghi Actual 29.664.840.
- **Chứng từ:** `tools/uo2.json` (mục shp86-sum, shp87-sum).

### BUG-FIN-09 (nhẹ): Dòng invoice trong SOA không có Job/HBL/MBL/ETD/ETA
- **Bước tái hiện:** Create SOA → DANASGN, 01–05/12 → Load documents → Confirm create SOA (SOA-2612-0001).
- **Kỳ vọng:** dòng INV-2612-0002 hiện JOB SEA-2612-0044, HBL/MBL và ETD/ETA của Shipment SHP_2612_0038 (các cột có sẵn trên Zone 1).
- **Thực tế:** `job_no`, `hbl_no`, `mbl_no`, `etd`, `eta` đều null, cột hiện "—". Invoice có `job_codes ["SEA-2612-0044"]`.
- **Chứng từ:** `evidence/q3-soa-13-detail.json`, `tools/soa-danasgn-34.json`.

### BUG-FIN-10: SOA không cập nhật số đã thu / còn nợ sau khi Post phiếu thu
- **Bước tái hiện:**
  1. SOA-2612-0001 (Draft) chỉ gồm INV-2612-0002, 2.035.773.
  2. Post phiếu thu RCP-2612-0001 1.000.000 cho INV-2612-0002.
  3. Mở SOA (`soa/soa-get` soa_id 13).
- **Kỳ vọng:** SOA paid_amount 1.000.000, outstanding 1.035.773, payment_status PARTIAL, có dòng Payments.
- **Thực tế:** payment_status PARTIAL (phản hồi Post cũng ghi `affected_soas: PARTIAL`), nhưng `totals.outstanding_amount 2.035.773`, `paid_amount 0`, `payments []`.
- **Chứng từ:** `evidence/q3-receipt-post-source-ar.json`, `evidence/q3-soa-13-after-receipt-post2.json`.
- **Ghi chú:** phiếu được Post với nguồn AR (không qua SOA) vì SOA đang Draft. Nếu quy tắc là SOA chỉ cập nhật Payments khi phiếu lập từ SOA, thì payment_status PARTIAL cũng không nên đổi. Hiện hai trường mâu thuẫn nhau.
- **Xác minh lại 16:30 (chỉ đọc), để trả lời câu hỏi "invoice có gắn với SOA này không":**
  - **Có gắn.** `outstanding-entry-search` trả INV-2612-0002 với `soa_code SOA-2612-0001`. SOA có đúng 1 chứng từ doc_id 34.
  - Phản hồi Post phiếu (dù nguồn AR) có `affected_soas: [{SOA-2612-0001, DRAFT, PARTIAL}]`, và `version_num` của SOA tăng 0 → 1. Nghĩa là app có chạm vào SOA.
  - Dòng chứng từ trên SOA vẫn ghi `paid_offset_amount 0`, `outstanding_amount 2.035.773`, `is_changed false`, trong khi invoice đã còn 1.035.773.
  - Đối chiếu spec M.19 `B02.SPEC-API-SOA-ACTION.md` mục 3: SOA `DRAFT` có `payment_status = null`. payment_status chỉ được tính từ khi CONFIRM (`[FNC-SOA-RECALC-PAYMENT]`). Snapshot "Còn lại" chỉ chụp lúc MARK-SENT, nên khi còn DRAFT, cột Current outstanding phải là số hiện tại của invoice.
  - **Kết luận:** lỗi thật, theo hai mặt. (1) SOA còn DRAFT mà đã đổi payment_status sang PARTIAL, sai spec. (2) Số đã thu / còn nợ của SOA không lấy số hiện tại của invoice, nên SOA vẫn báo còn 2.035.773.
  - Bằng chứng: `evidence/q3b-soa-13-recheck.json`, `q3b-ar-34-recheck.json`, `q3b-soa-search-danasgn.json`.
- **Luồng thu tiền qua SOA (chưa làm):** theo spec, SOA phải đi DRAFT → SENT (Mark Sent: "ghi nhận đã gửi đối tác ngoài hệ thống", không gửi mail, chụp snapshot, khóa danh sách chứng từ) → CONFIRMED (Confirm: "ghi nhận đối tác đồng ý số liệu") rồi mới lập phiếu thu nguồn SOA. Confirm không làm được khi SOA đang Draft. Bước Mark Sent không nằm trong phạm vi được giao (đã dặn không Mark Sent), nên dừng chờ Trinh.

- **Luồng thu tiền qua SOA, chạy 17:18–17:19 theo tin nhắn của Trinh "Mark Sent, Confirm SOA-2612-0001 và Post phiếu thu 500.000":**

| Bước | Kỳ vọng | Thực tế | Kết luận |
|---|---|---|---|
| Mark Sent (`soa-mark-sent`, kênh MANUAL, không gửi mail) | SENT. Số chụp "còn lại" của INV-2612-0002 = 1.035.773 (số thật lúc gửi) | SENT, send_log MANUAL, `to_emails []`. payment_status về null. Số chụp: `outstanding_amount 2.035.773`, `paid_offset_amount 0` | **Lỗi**: số chụp sai, phải là 1.035.773 |
| Confirm (`soa-confirm`) | CONFIRMED, payment_status tính từ dữ liệu thanh toán thật = PARTIAL (đã thu 1.000.000) | CONFIRMED, **UNPAID** | **Lỗi**: không tính lại theo số đã thu |
| Phiếu thu nháp 500.000, nguồn SOA-2612-0001, phân bổ dòng ESD | Tạo được khi SOA CONFIRMED | **RCP-2612-0002** DRAFT, allocation PLANNED | Đạt |
| Post RCP-2612-0002 | POSTED; invoice còn 535.773 | POSTED, allocation ACTIVE (ESD còn 450.027), `gl_journal_no null`. `affected_soas: IN_PAYMENT / PARTIAL` | Đạt |
| INV-2612-0002 sau 2 phiếu | paid 1.500.000, outstanding 535.773, PARTIAL | paid **1.500.000**, outstanding **535.773**, PARTIAL. DOC paid 1.000.000 còn 85.746; ESD paid 500.000 còn 450.027 | **Đạt** |
| SOA-2612-0001 sau phiếu nguồn SOA | IN_PAYMENT, PARTIAL; paid 500.000 (hoặc 1.500.000 nếu tính cả phiếu trước); outstanding 535.773 (hoặc 1.535.773 theo số chụp); Payments có RCP-2612-0002 | IN_PAYMENT, PARTIAL, nhưng `paid_amount 0`, `outstanding_amount 2.035.773`, `payments []`. Dòng chứng từ `paid_offset 0`, `payment_status UNPAID`. Danh sách SOA cũng ghi outstanding 2.035.773 | **Lỗi** BUG-FIN-10 (đúng luồng SOA vẫn sai) |

Bằng chứng: `evidence/q3c-soa-13-mark-sent.json`, `q3c-soa-13-after-sent.json`, `q3c-soa-13-confirm.json`, `q3c-soa-13-after-confirm.json`, `q3c-outstanding-by-soa.json`, `q3c-receipt2-create-draft.json`, `q3c-receipt2-post.json`, `q3c-ar-34-after-receipt2.json`, `q3c-soa-13-after-receipt2.json`, `q3c-soa-search-after-receipt2.json`, `q3c-job190-ar-after-receipt2.json`.

**Kết luận BUG-FIN-10 (cập nhật):** SOA chỉ đổi trạng thái (SENT → CONFIRMED → IN_PAYMENT, PARTIAL) mà không bao giờ cập nhật số tiền: đã thu luôn 0, còn nợ luôn 2.035.773, Payments trống, kể cả khi phiếu thu lập đúng từ SOA đã Confirmed. Thêm hai sai phụ: số chụp lúc Mark Sent bỏ qua 1.000.000 đã thu trước đó, và Confirm ra UNPAID dù invoice đã thu một phần.

### BUG-FIN-11 (nhẹ): Phiếu thu gắn SOA Draft lưu nháp được nhưng Post bị chặn
- **Bước tái hiện:**
  1. `receipt-create` submit_mode DRAFT, source_domain SOA, source_ref_no SOA-2612-0001 (SOA đang Draft): **thành công**.
  2. Post phiếu đó: `SOA_INVALID_STATUS` (SOA Draft).
- **Kỳ vọng:** chặn ngay từ lúc tạo nháp (hoặc chỉ cho chọn SOA đã Confirmed/Sent), để người dùng không lập phiếu rồi mới biết không Post được.
- **Thực tế:** chỉ chặn ở bước Post.
- **Chứng từ:** `evidence/q3-receipt-create-draft.json`, `evidence/q3-receipt-post.json`.

### Lỗi cũ còn thấy
- BUG-SMOKE-15: By CBM ra số By KG.
- BUG-FIN-ALLOC-01: chép Amount cước biển sang các phí khác khi mở lại Allocate.
- Cước 1.149,98 / 2.270,60 / 1.329,27 thay cho 1.150 / 2.270,67 / 1.329,33.
- CFS 226.198.
- Creditor AP mặc định Vạn Hải.
