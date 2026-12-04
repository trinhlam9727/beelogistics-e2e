# Ma trận binding dữ liệu giữa các bước (TEST, 04/12/2026)

Mục đích: kiểm dữ liệu có được mang sang **đúng và đủ** khi tạo đối tượng sau từ đối tượng trước. Nguồn: các lần chạy smoke `tests/smoke/e2e-fcl.spec.ts`, `tests/smoke/e2e-lcl.spec.ts`, cộng kiểm tay qua API ngày 02/12 và 04/12. Dữ liệu theo sample C00001193 (FCL) và C00001224 (LCL).

Quy tắc chốt 04/12 (Trinh): Receive không tự sinh Booking confirm (Ops bấm Create); AR dùng Billable thay Lock/Unlock.

Ký hiệu: **OK** mang sang đúng · **Lệch** có mang nhưng sai giá trị · **Không mang** để trống, phải nhập lại · **Không hiện** có trong dữ liệu (API) nhưng màn không hiển thị · **—** không áp dụng · **Chưa kiểm**.

## Luồng FCL (Inquiry → Quotation → Order → Booking confirm → Shipment → Freight Job → AR/AP)

| Trường | Inquiry → Quotation | Quotation → Order | Order → Booking confirm | BC → Shipment | Shipment/BC → Freight Job | Order → AR/AP của Job |
|---|---|---|---|---|---|---|
| Khách (Customer) | OK | OK | OK | OK | OK | OK (Debtor = khách) |
| Người liên hệ | **Không mang** (chỉ email) | **Không mang**, phải chọn lại | OK | — | — | — |
| Shipper / Consignee / Notify / Bill-to | — | — | — | — | **Không mang** (chỉ có Customer), smoke nhập theo HBL | — |
| Sale owner / Team | OK | OK | OK | — | OK (Salesman) | — |
| Tuyến POL → POD | OK | OK | OK | OK | OK | — |
| Service / Shipping type | OK | OK | OK | OK (Direction EXPORT) | OK (SEA / FCL) | — |
| Container (20GP x1) | OK (kích thước tự điền) | Chưa kiểm | OK (BC có 1 dòng equipment) | — | Chưa kiểm | — |
| Cargo: số kiện / KG / CBM | OK | Chưa kiểm | OK (BC: 368 / 4.500 / 20) | — | OK trong API `cargo/detail`; tab Cargo phần Package hiện trống | — |
| CRD | — (Inquiry không bắt buộc) | **Không mang**, Order bắt buộc nhập | OK | — | — | — |
| Valid From–To | — | = hạn Quotation (04/12 → 04/01) | OK | — | — | — |
| ETD / ETA | — | Order nhập ETD/ETA ở dòng tuyến (bắt buộc từ chiều 04/12) | Sáng: **Không mang**; chiều: **OK** (BC nhận từ Order) | OK | Sáng: **Không mang** (Job FCL để trống); chiều: chờ lần chạy FCL kế | — |
| Carrier | — | — | **Không mang**, BC bắt buộc | — | **Không mang** (Creditor, Shipping line trống) | — |
| Link số chứng từ | OK (Quotation hiện INQ) | OK (Quotation ID) | OK (Order Code) | OK (BC No) | OK (Shipment No, BC No, Quotation No) | OK (Shipment ID, Job ID) |
| Dòng phí: mã, tiền tệ, đơn giá, VAT | — | Chưa kiểm trên màn Order | — | — | — | OK 4 phí local; cước USD **Lệch** 1.150 → 1.149,98 (làm tròn Margin) |
| Tổng tiền | — | **Lệch**: Grand Total 1.025,00 VND cho báo giá 27 triệu (BUG-SMOKE-04) | — | — | — | OK: 4 phí local 4.924.314 VND = DN S00001197 |
| Giá mua (AP) | — | — | — | — | — | OK số tiền; **Lệch** Creditor tự điền "CÔNG TY TNHH TM&DV VẠN HẢI" |
| Trạng thái kéo theo | Inquiry ACCEPTED → PRICING | — | Receive không sinh BC (đúng quy tắc chốt 04/12): Create BC (DRAFT) → Confirm BC, Order READY → CONFIRMED | — | — | AR WIP → Billable bằng Mark Billable (thay Lock/Unlock, chốt 04/12) |

## Luồng LCL (Schedule → Batch → Convert → Consol/Shipment/Job → Allocation AP)

| Trường | Schedule → Batch | Order → Batch (Attach) | Batch → Consol (Convert) | Convert → BC / Shipment / Job | Consol → Job (Allocation AP) | Order → AR/AP của Job |
|---|---|---|---|---|---|---|
| Tuyến POL → POD | OK | OK (lọc đúng tuyến) | OK | OK | — | — |
| ETD / ETA | OK (ETA = ETD + 35 ngày) | — | OK (ETD 11/12) | Sáng: **Không mang**; chiều: **OK** (SEA-2612-0027/0028 = 11/12 → 15/01) | — | — |
| Container / Max CBM / Max KGS | OK hiển thị, nhưng form báo bắt buộc tới khi gõ lại | — | OK (40GP) | — | — | — |
| Carrier | OK (ONE) | — | Chưa kiểm | — | — | — |
| Cargo: số kiện / KG / CBM | — | OK (Cargo Summary 425 / 5.482,5 / 20,80) | OK | Chiều: **OK** ở chi tiết Job; **Lệch** ở lưới Job của Consol và màn Allocate (KG, CBM nhân số kiện) — BUG-SMOKE-09 | **Lệch**: chọn By CBM nhưng ra tỷ lệ theo KG đã nhân (61,72 / 38,28%) — BUG-SMOKE-15 | **Lệch**: W/M 20,8 thành 20.800, gốc ở Costing (chọn Unit W/M tự tính ×1000) — BUG-SMOKE-11 |
| Khách / Parties | — | OK (Customer) | — | Job chỉ có Customer; Shipper/Consignee/Notify/Agent **Không mang** (smoke nhập theo HBL: SEA-2612-0027 Sanme → Sana Trading, SEA-2612-0028 FGL → Sana Trading, agent EWL) | — | — |
| Consol parties (MBL) | — | — | **Không mang** (Master Shipper/Consignee trống), smoke nhập theo MBL | — | — | — |
| Link số chứng từ | Batch hiện Linked Schedule | Order trong Order List | Consol hiện BATCH | API trả đủ BC, Shipment, Job; Job gắn Consol | AP dòng ALLOCATED có Consol ID | — |
| Dòng phí | — | — | — | — | OK: 4 dòng (3.000 + 200 + 45 + 10 USD) xuống Job, Creditor ONE | Kế thừa từ Order; cước Order + cước Consol cùng xuất hiện (AP trùng nếu Costing có cước) |
| Số tiền | — | — | — | — | OK tổng 3.255 USD; chia 2 Job **Lệch** so với sample (Danavi 2.008,98 / FGL 1.246,02 thay vì 2.056,70 / 1.198,30) | — |

## Tóm tắt

- **Không mang** nhiều nhất: Parties (Shipper/Consignee/Notify/Agent) không đi từ đâu tới Job và Consol; ETD/ETA không tới Booking confirm (FCL) và Job (FCL, LCL); Contact person rơi ở Quotation; CRD phải nhập ở Order; Carrier phải nhập ở BC và Job.
- **Lệch** cần báo dev: BUG-SMOKE-04 (Grand Total Order), BUG-SMOKE-09 (cargo nhân số kiện ở Consol/Allocate), BUG-SMOKE-11 (Costing W/M ×1000), BUG-SMOKE-15 (phân bổ By CBM ra theo KG), làm tròn cước USD, Creditor AP tự điền sai.
- **OK**: khách, tuyến, dịch vụ, link số chứng từ hai chiều, 4 phí local FCL khớp sample, phân bổ chi phí Consol đủ tổng.
- LCL: AR của Job (gõ lại Qty W/M đúng) cộng VAT: Danavi 19.478.316 VND (DN S00001229: 19.478.277), FGL 12.198.374 VND (DN S00001228: 12.198.353); lệch vài chục đồng do đơn giá/CBM làm tròn.
- Bản TEST chiều 04/12 đã cải thiện: BC nhận ETD/ETA từ Order; Job LCL nhận ETD/ETA và cargo đúng.
- Chưa kiểm: cargo/container trên màn Order, Air.

Các kiểm này nằm trong smoke dưới dạng `expect.soft` (bước 3, 8, 9b của E2E-FCL-01; bước 4b, 5, 6 của E2E-LCL-01) nên mỗi lần chạy sẽ báo lại chỗ lệch mà không dừng luồng.
