# Kế hoạch dựng Automation Test FMS

07/12/2026 · Trinh (duyệt plan ngày 07/12/2026)

> Bản Markdown của Claude Doc "Kế hoạch dựng Automation Test FMS", tab chính
> (https://claude.ai/artifact/KvydfuUGRK6hbiuGU9rLXX). Doc là nguồn sự thật; file này là bản sao để truy vết trong repo.
> Hai hình vẽ (kiến trúc, lộ trình) chỉ có trong doc.

## Tóm tắt

Đến 09/01/2027, bộ automation chạy hồi quy mỗi đêm cho 6 luồng nghiệp vụ ưu tiên của FMS (FCL, LCL, Air, Billing/Receipt mix currency, Inquiry–Quotation, Tariff) và mở thử toàn bộ 117 màn hình, kết quả về một trang dashboard duy nhất. Plan xây tiếp trên repo `beelogistics-e2e` hiện có, không làm lại từ đầu.

Nguyên tắc xuyên suốt là **động tối đa**: thêm một kịch bản, một bộ dữ liệu mẫu, một trạng thái hay một màn hình mới bằng cách thêm dòng vào Excel/JSON, không viết code mới. Code chỉ dùng cho các "hành động nghiệp vụ" viết một lần và dùng lại ở mọi kịch bản.

- **Giữ:** runner Excel keyword (28 TC Partner xanh 5/5), smoke E2E FCL/LCL, Page Object FMS (63 hàm), quy ước dữ liệu `AUTO_`, chạy trên máy Trinh.
- **Thêm:** kịch bản dạng bảng (mỗi dòng là một sample), bộ tính kỳ vọng theo quy tắc nghiệp vụ, ma trận trạng thái và quyền dạng dữ liệu, smoke tự dò menu, file kết quả chung và dashboard.
- **Không làm đợt này:** test API/DB/hiệu năng (đang hoãn theo quyết định 04/12), Payment Voucher và Payment Proposal Search (chưa có trên TEST).

## Hiện trạng repo và khoảng trống

Nền đã đủ để mở rộng: có hai cách viết test đã chạy được trên TEST, nhưng chúng chưa nói chuyện với nhau và dữ liệu smoke còn viết cứng trong code. Kiểm tra trên nhánh `main` (commit c801a02) ngày 07/12.

| Thành phần | Đã có | Khoảng trống |
| --- | --- | --- |
| Runner Excel keyword (`runner/`, `tests/tc.spec.ts`) | Đọc 17 cột Excel, cú pháp `Hành động \| Component \| Tên \| Dữ liệu`, resolver theo nhãn, adapter Table/Select, `overrides.json`, `flows.json`, kết quả ra bản sao Excel, bug nháp. 28 TC Partner xanh 5/5 | Mới phủ Partner. Thiếu adapter Tabs, Date, Upload, Dialog; chưa có thẻ `[Serial]`, `[Depends]` |
| Smoke E2E (`tests/smoke/e2e-fcl`, `e2e-lcl`) | Chạy hết chuỗi Inquiry → AR Billable, LCL đến Allocation AP | Dữ liệu sample viết cứng trong `test-data/smoke-e2e.ts`; thêm sample mới phải viết code |
| Page Object FMS (`pages/fms/`) | 63 hàm cho Inquiry, Quotation, Booking, Shipment/Job, Consol | Chưa có Billing, Receipt, VAT, Tariff, Document |
| Công cụ QA | `lint-tc`, `labels:harvest`, phiếu chạy tay, preview | Danh mục nhãn mới có Partner |
| Testcase thủ công 05–07/12 | Bộ P1 release (`TC-FMS-release-0812-P1.xlsx`), Receipt 62 TC, VAT 16 TC, A7–A10 | Chưa gắn cờ `[Auto]`, chưa nối với runner |
| CI | GitHub Actions chạy typecheck; smoke chạy tay trên máy Trinh | Chưa có lịch chạy đêm, chưa gom kết quả |
| Báo cáo | HTML Playwright, file Excel kết quả từng lần chạy | Kết quả rải ở nhiều file, chưa có trang tổng hợp |

Các ràng buộc đã biết: container cloud không vào được TEST, nên mọi lần chạy thật diễn ra trên máy Trinh; ngôn ngữ UI lưu theo tài khoản phía máy chủ, cần tài khoản riêng cho automation; UI không có `data-testid`.

## Phạm vi và ưu tiên

Tự động hoá những gì lặp lại sau mỗi bản build và có kết quả kiểm được bằng số hoặc trạng thái; phần cần phán đoán (giao diện, câu chữ, nghiệp vụ chưa chốt) giữ chạy tay. Thứ tự theo phân loại P1/P2/P3 Trinh đã duyệt ngày 05/12.

| Ưu tiên | Bộ test | Nội dung tự động | Cách viết |
| --- | --- | --- | --- |
| P1 | Smoke mọi màn hình | Mở 117 mục menu, không 403/500/"Coming soon" ngoài danh sách đã biết | Tự dò menu, không viết tay |
| P1 | E2E FCL | Inquiry → Quotation → Order → Booking confirm → Shipment → Freight Job → AR/AP Billable | Kịch bản bảng, mỗi sample một dòng |
| P1 | E2E LCL | Carrier Booking → Consol Schedule → Consol Batch → BC → Consol → Allocation AP → AR/AP | Kịch bản bảng |
| P1 | E2E Air | Inquiry Air có Cargo Acceptance → Shipment → Job → AR/AP | Kịch bản bảng |
| P1 | Trạng thái và cascade | Order/BC Cancel–Reject, Split/Merge, Shipment, Consol, Job, Task/Event | Ma trận trạng thái dạng dữ liệu |
| P1 | Billing | AR/AP Invoice, SOA, Receipt (kể cả mix currency theo tỷ giá Selling), VAT Invoice | Kịch bản bảng + bộ tính kỳ vọng |
| P1 | Inquiry–Quotation | Stage/status theo mapping 07/12, WON khi có Shipment đầu tiên | Ma trận trạng thái |
| P2 | Tariff | Create → Submit → Activate → Active, Draft → Edit → Submit | Excel keyword |
| P2 | Document, Rate & Cost, System Admin | Workspace, Pending Approval, phân quyền, Cargo Acceptance | Excel keyword + ma trận quyền |
| P3 | Lead, Commission, Case, OCR, Activity | Chỉ smoke mở màn | Tự dò menu |

**Giữ chạy tay:** câu hỏi BA còn mở (Q-RCV, BA-01..10), in ấn và email ra khách (Send to Customer), luồng cần duyệt của Trinh, kiểm tra hiển thị/định dạng chứng từ.

## Kiến trúc động

Mọi thứ thay đổi thường xuyên nằm trong dữ liệu; code chỉ giữ các hành động nghiệp vụ và quy tắc tính toán, mỗi thứ viết một lần. Một spec động đọc dữ liệu và sinh test lúc chạy, giống cách `tests/tc.spec.ts` đang làm với Excel.

```
Dữ liệu (QA thêm dòng)            Code (viết một lần)            Môi trường / báo cáo
- Kịch bản: 1 dòng/sample   ┐
- Luồng nghiệp vụ (JSON)    │     Spec động  ── gọi ──>  Thư viện hành động
- Ma trận trạng thái        ├─đọc─> (sinh test lúc chạy)  Bộ tính kỳ vọng
- Ma trận phân quyền        │          │
- Excel TC keyword          │          └─ chạy ─> FMS TEST (máy Trinh) ─> results.json ─> Dashboard
- Menu + nhãn (tự harvest)  ┘
```

| Nguồn dữ liệu | QA thêm gì | Runner sinh ra |
| --- | --- | --- |
| `scenarios/*.xlsx`: mỗi dòng một sample (mode, tuyến, container, CBM/KG, khách, carrier, danh sách phí, tiền tệ, tỷ giá) | Một dòng cho sample mới (vd C00001240 Air import) | Một test E2E đủ chuỗi, bước theo cột `Luồng` (FCL, LCL, Air) |
| `flows/*.json`: luồng = dãy hành động nghiệp vụ (Tạo Inquiry, Costing, Receive Order, Convert to shipment…) | Thêm/bớt bước khi quy trình đổi | Thứ tự bước và vai thực hiện (sale01, test1, operator01) |
| `rules/state-machine.xlsx`: trạng thái nguồn, hành động, trạng thái đích, tác động dây chuyền | Một dòng khi BA chốt quy tắc mới | Test chuyển hợp lệ, test chuyển bị cấm, test cascade |
| `rules/permissions.xlsx`: vai × màn hình × nút | Đánh dấu được/không | Test phân quyền cho mỗi ô |
| Excel testcase 17 cột (keyword) | TC màn hình đơn, cờ `[Auto: Yes]` | Test từng TC (đã có) |
| `config/screens.json` sinh tự động từ menu | Không cần thêm; chỉ ghi ngoại lệ "Coming soon" đã biết | Smoke mở màn cho mọi mục menu |
| `config/labels.json`, `overrides.json` | Không (harvest tự động) | Locator theo nhãn, báo trôi nhãn |

Phần code, mỗi thứ viết một lần:

- **Thư viện hành động** (`actions/`): gộp Page Object FMS hiện có thành hàm nhận tham số từ dòng kịch bản, trả về mã chứng từ (INQ, Q, ORD, BC, SHP, JOB, INV, RCP) cho bước sau dùng.
- **Bộ tính kỳ vọng** (`oracle/`): tính số đúng từ dữ liệu thay vì ghi cứng: W/M = max(CBM, KG/1000), phân bổ By CBM, quy đổi theo tỷ giá Selling, VAT, tổng AR/AP. Có test đơn vị riêng, chạy được trên GitHub không cần TEST.
- **Nhà máy dữ liệu**: mọi bản ghi gắn `AUTO_<luồng>_<thời điểm>`, kiểm tiền điều kiện (partner, charge code, tỷ giá còn tồn tại) trước khi chạy, sổ ghi dữ liệu đã tạo để dọn.
- **Bộ ghi kết quả chung**: mọi loại test ghi cùng một định dạng `results.json` (TC, module, ưu tiên, kết quả, thời gian, BugID, ảnh) làm nguồn cho dashboard.

Mức động thực tế: thêm sample, trạng thái, quyền, màn hình, TC màn hình đơn không cần code. Cần code khi có hành động nghiệp vụ mới (ví dụ màn Payment Voucher khi được xây) hoặc quy tắc tính toán mới.

## Giai đoạn và mốc

Năm giai đoạn từ 08/12/2026 đến 09/01/2027; giai đoạn sau chỉ bắt đầu khi qua tiêu chí của giai đoạn trước. Ngày dưới đây giả định TEST ổn định và Trinh mở máy cho phiên chạy.

1. **GĐ0 – Giữ cổng release (08/12).** Không xây mới. Chạy smoke E2E FCL và LCL hiện có trên bản release, ghi kết quả vào log bug.
   - Xong khi: có kết quả 2 smoke trên build release, lỗi đỏ đều có BugID.
2. **GĐ1 – Nền động (09–12/12).** Thư viện hành động từ Page Object, đọc kịch bản bảng, bộ tính kỳ vọng có test đơn vị, `results.json`, smoke tự dò menu, tài khoản automation riêng.
   - Xong khi: FCL C00001193 chạy từ một dòng kịch bản cho cùng kết quả với smoke cũ; smoke 117 màn chạy dưới 15 phút.
3. **GĐ2 – Luồng P1 (14–19/12).** LCL C00001224, Air C00001240 và C00001266, Split/Merge, ma trận trạng thái và cascade Order/BC, mapping Inquiry–Quotation.
   - Xong khi: 4 sample và toàn bộ dòng ma trận đã chốt chạy được; fail chỉ còn do bug đã biết.
4. **GĐ3 – Billing (21–26/12).** AR/AP Invoice, SOA, Receipt mix currency, VAT Invoice, Tariff bằng Excel keyword.
   - Xong khi: các TC tự động được trong bộ TC_RECEIPT (62 TC) và VAT (16 TC) chạy được; số tiền khớp bộ tính kỳ vọng.
5. **GĐ4 – Vận hành (28/12–09/01).** Lịch chạy đêm, dashboard, xử lý flaky, ma trận quyền, chuyển TC P2 sang Excel keyword.
   - Xong khi: 5 đêm liên tiếp có báo cáo tự cập nhật, tỷ lệ flaky dưới 2%.

Sau 09/01: mỗi module mới hoặc màn vừa xây xong (Payment Voucher, Payment Proposal) đi theo vòng: thêm hành động → thêm dòng kịch bản → chạy → vào dashboard.

Việc chi tiết, file tạo ra và tiêu chí từng việc: [02-chi-tiet-giai-doan.md](02-chi-tiet-giai-doan.md).

## Effort và vai trò

Tổng khoảng 21–27 ngày công automation và 4–6 ngày công của Trinh, ước lượng thô ±30%. Phần chậm nhất thường không phải viết code mà là chờ TEST ổn định và chờ BA trả lời.

| Giai đoạn | Automation (ngày công) | Trinh (ngày công) | Trinh cần làm |
| --- | --- | --- | --- |
| GĐ0 Release | 0,5 | 0,5 | Mở máy cho phiên chạy smoke |
| GĐ1 Nền động | 4–5 | 1 | Cấp tài khoản automation riêng; duyệt mẫu sheet kịch bản |
| GĐ2 Luồng P1 | 5–6 | 1–1,5 | Xác nhận ma trận trạng thái; duyệt bước ghi dữ liệu không hoàn tác |
| GĐ3 Billing | 5–6 | 1–1,5 | Chốt quy tắc chênh lệch tỷ giá; duyệt Issue/Post chứng từ AUTO |
| GĐ4 Vận hành | 6–9 | 1–1,5 | Đặt lịch chạy trên máy; điền ma trận quyền |

| Vai | Ai | Việc |
| --- | --- | --- |
| Lead / chủ dự án | Trinh | Chốt phạm vi, quy tắc nghiệp vụ, duyệt PR và bước không hoàn tác, cấp tài khoản |
| Automation | Claude, mỗi giai đoạn một thread | Viết hành động, bộ tính kỳ vọng, runner, dashboard; mở PR; chạy trên máy Trinh qua Remote Control |
| QA dữ liệu | Claude (vai A1–A10) hoặc thành viên sau này | Thêm dòng kịch bản, dòng ma trận, gắn `[Auto]` cho TC thủ công |
| BA / nghiệp vụ | Qua Trinh | Trả lời câu hỏi BA, xác nhận quy tắc trạng thái và tính tiền |

## CI và lịch chạy

GitHub tiếp tục chỉ kiểm code; mọi lần chạy trên TEST diễn ra trên máy Trinh, đúng quyết định ngày 04/12. Thay đổi duy nhất là thêm lịch tự chạy đêm và đưa kết quả về một chỗ.

| Bộ chạy | Nơi chạy | Khi nào | Thời gian mục tiêu |
| --- | --- | --- | --- |
| Typecheck, lint TC, test đơn vị bộ tính kỳ vọng | GitHub Actions | Mỗi push và PR | Dưới 5 phút |
| Smoke mở màn (117 mục) + E2E FCL | Máy Trinh | Mỗi bản build mới lên TEST, chạy tay bằng một lệnh | Dưới 30 phút |
| Hồi quy đầy đủ (`@regression`) | Máy Trinh, Windows Task Scheduler | 20:00 mỗi tối, máy cần bật | Dưới 2 giờ |
| Một TC hoặc một sample | Máy Trinh | Khi cần, lọc bằng `--grep` | Vài phút |

Thẻ chạy chọn lọc dùng thống nhất: `@smoke`, `@regression`, `@P1`/`@P2`, `@fcl`/`@lcl`/`@air`, `@billing`, theo module. Retry một lần; test xanh sau retry được gắn cờ flaky, không tính là Pass sạch. Test fail do bug đã biết chạy bằng `test.fail` kèm BugID để báo cáo không đỏ oan.

Phương án thay thế nếu muốn lịch và lịch sử nằm trên GitHub: cài self-hosted runner trên máy Trinh, workflow có cron gọi runner đó. Máy vẫn phải bật, và cần thêm Secrets tài khoản vào repo.

## Báo cáo và dashboard

Một trang duy nhất gom kết quả automation, kết quả chạy tay và log bug, để không còn báo cáo rải rác. Trang là một Artifact riêng tư, Trinh chia sẻ khi cần.

Nguồn dữ liệu, tất cả đọc tự động, không nhập tay:

- `results.json` của mỗi lần chạy automation (giữ lịch sử theo ngày).
- Cột Status của các file testcase thủ công (P1 release, Receipt, VAT, A7–A10).
- Sheet Log bug của `log-bug-FMS-release-0812.xlsx`.

| Khối | Trả lời câu hỏi |
| --- | --- |
| Thẻ tổng: Pass / Fail / Blocked / Not run, Pass-rate, số bug mở theo mức | Bản build hôm nay có ổn không |
| Xu hướng Pass-rate và thời gian chạy theo đêm | Chất lượng đang lên hay xuống |
| Ma trận module × luồng (ô màu theo kết quả) | Hỏng ở đâu |
| Độ phủ: TC tự động / tổng TC theo module, P1/P2/P3 | Còn bao nhiêu chưa tự động |
| Danh sách fail mới đêm qua, kèm ảnh, trace, bug nháp | Hôm nay cần xử lý gì |
| Test flaky và test đang `test.fail` do bug đã biết | Fail nào đáng tin |

Cách cập nhật: sau mỗi lần chạy đêm, máy Trinh ghi `results.json` vào thư mục dự án; sáng hôm sau một phiên Claude theo lịch đọc file, cập nhật trang và báo tóm tắt vào dự án.

## Rủi ro và quyết định cần chốt

Rủi ro lớn nhất là TEST không ổn định (đã sập 503/524 nhiều lần ngày 05/12 và 07/12) làm hồi quy đêm đỏ oan.

| Rủi ro | Mức | Giảm thiểu |
| --- | --- | --- |
| TEST sập, phiên mất (403 "account not configured") | Cao | Kiểm sức khoẻ TEST trước khi chạy; TEST lỗi thì ghi "Môi trường lỗi", không ghi Fail |
| Quy tắc nghiệp vụ còn đổi (đã đảo chiều nhiều lần 04–07/12) | Cao | Quy tắc nằm trong ma trận dữ liệu, đổi một dòng; mỗi thay đổi ghi nhật ký quyết định |
| Dùng chung tài khoản với người, ngôn ngữ UI bị đổi | Trung bình | Tài khoản automation riêng cho từng vai |
| Dữ liệu AUTO_ tích tụ, không có chức năng xoá | Trung bình | Sổ ghi dữ liệu đã tạo; Cancel/Reverse theo lô khi Trinh duyệt |
| Bước không hoàn tác (Issue, Post, Mark Sent) chạy tự động mỗi đêm | Trung bình | Chỉ trên dữ liệu AUTO_; Trinh duyệt một lần cho cả bộ trước khi bật lịch đêm |
| Máy Trinh tắt, hồi quy đêm không chạy | Trung bình | Dashboard báo "không có lần chạy"; cân nhắc máy chạy riêng |
| Grid Costing render lại, Tab Tasks/Execution treo dưới Playwright | Thấp | Adapter riêng; kiểm bằng dữ liệu thay vì UI khi cần |

Quyết định:

- [x] Duyệt plan và thứ tự giai đoạn (Trinh, 07/12/2026).
- [x] Chưa có tài khoản automation riêng thì GĐ1 dùng tạm `sale01`, `test1`, `operator01` (Trinh, 07/12/2026).
- [ ] Chạy đêm bằng Task Scheduler hay self-hosted runner GitHub.
- [ ] Cấp tài khoản automation riêng (Sales, Pricing, Ops, Accountant).
- [ ] Cho phép dùng API để tạo dữ liệu tiền điều kiện (nhanh hơn UI), dù test API vẫn hoãn.
- [ ] Duyệt một lần các bước không hoàn tác trên dữ liệu AUTO_ trong hồi quy đêm.
