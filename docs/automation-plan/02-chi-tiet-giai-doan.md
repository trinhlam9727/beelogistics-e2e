# Chi tiết các giai đoạn

> Bản Markdown của tab "Chi tiết giai đoạn" trong Claude Doc "Kế hoạch dựng Automation Test FMS"
> (https://claude.ai/artifact/KvydfuUGRK6hbiuGU9rLXX). Doc là nguồn sự thật.

Mỗi giai đoạn chia thành việc nhỏ 0,5–1 ngày công, mỗi việc ra một PR riêng và có cách kiểm tra cụ thể. Trinh duyệt plan tổng ngày 07/12.

## Quy ước chung

Mỗi việc có mã `<giai đoạn>.<số>` (ví dụ 1.3), làm trên một nhánh và một PR riêng, kèm dòng trong nhật ký quyết định nếu có thay đổi quy tắc.

Một việc là **Xong** khi đủ cả năm điều:

1. `npm run typecheck` và test đơn vị xanh trên GitHub.
2. Chạy trên máy Trinh 3 lần liên tiếp: xanh, hoặc chỉ đỏ ở bug đã có BugID (chạy bằng `test.fail`).
3. Không `waitForTimeout`; dữ liệu tạo ra mang tiền tố `AUTO_` và được ghi vào sổ dữ liệu.
4. Tài liệu cách dùng cập nhật trong `docs/automation-handoff.md`.
5. Trinh duyệt PR.

Cột **Ngày** là ngày dự kiến làm; ngày công tính cho phần automation. Việc cần Trinh được ghi ở cuối mỗi giai đoạn.

## Lên testcase từng bước

Testcase được viết và duyệt trước khi tự động hoá: mỗi giai đoạn mở đầu bằng một ngày viết TC, code chỉ bắt đầu khi TC đã qua bước 7. Cùng một TC dùng cho cả chạy tay và chạy tự động.

1. **Chốt nguồn:** hành vi thật trên TEST, nhật ký quyết định, debit note của sample. TC cũ và Confluence chỉ để tham khảo.
2. **Liệt kê điều kiện test:** mỗi quy tắc (BR, quyết định) có ít nhất một ca đúng, một ca sai và ca biên nếu có số.
3. **Chọn dạng TC:** luồng E2E → dòng `Scenarios`; quy tắc trạng thái → dòng ma trận trạng thái; quyền → ô ma trận quyền; màn đơn → TC Excel 17 cột với bước keyword.
4. **Viết TC:** mã, tiêu đề, vai, tiền điều kiện, dữ liệu `AUTO_`, bước, kết quả mong đợi (số tiền lấy từ bộ tính kỳ vọng), Priority, Requirement Ref (mã BR hoặc ngày quyết định). Chỗ chưa biết ghi `[?: câu hỏi]`.
5. **Lint:** `npm run lint-tc` hoặc lint kịch bản, sửa đến khi sạch.
6. **Đối chiếu UI:** chạy tay một lần bằng phiếu chạy tay (`npm run manual-sheet`) để xác nhận nhãn và kết quả.
7. **Duyệt:** Trinh xem cột "QA xác nhận"; TC đạt thì đặt `[Auto: Yes]`, TC còn `[?]` hoặc chờ BA giữ `[Auto: No]`.
8. **Tự động hoá và chạy:** 3 lần xanh là Xong; fail thì quyết định bug (ghi log bug, `test.fail` kèm BugID) hay sửa TC.
9. **Truy vết:** cập nhật ma trận độ phủ quy tắc ↔ TC; số TC tự động hiện lên dashboard.

Bộ testcase của mỗi giai đoạn (số lượng là ước lượng, chốt khi viết xong bước 2):

| GĐ | Ngày viết | Bộ testcase | Dạng | Mã | Nguồn | Ước lượng |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | – | Smoke E2E hiện có | Spec có sẵn | `E2E-FCL-01`, `E2E-LCL-01` | Sample C00001193, C00001224 | 2 (không viết mới) |
| 1 | 09/12 | Sample FCL, LCL | Dòng Scenarios + Charges | `SCN-FCL-001`, `SCN-LCL-001` | Debit note sample, `chi-phi-ky-vong.md` | 2 dòng |
| 1 | 09/12 | Bộ tính kỳ vọng | Test đơn vị | `TC-ORC-xxx` | W/M, By CBM, tỷ giá Selling, VAT | ~15 |
| 1 | tự sinh | Mở màn hình | Sinh từ menu | `SMK-SCR-xxx` | Menu TEST | 117, không viết tay |
| 2 | 14/12 | Sample Air | Dòng Scenarios | `SCN-AIR-001`, `002` | C00001240, C00001266 | 2 dòng |
| 2 | 14–16/12 | Trạng thái Task/Event, Job, Shipment, Consol | Dòng ma trận | `TC-STS-xxx` | `docs/qa-release-0812/ma-tran-chuyen-trang-thai.md`, BUG-STS | ~25 |
| 2 | 16/12 | Cascade Order/BC, Split/Merge | Dòng ma trận | `TC-CSC-xxx` | Quy tắc 23/11, 04/12, 05/12 | ~12 |
| 2 | 16/12 | Inquiry–Quotation | Dòng ma trận | `TC-IQ-xxx` | Mapping 07/12, BA-01..10 | ~15 |
| 3 | 21/12 | Invoice, SOA | Dòng Scenarios (cột Billing) + TC Excel | `TC-BIL-xxx` | Màn thật, log bug FIN | ~10 |
| 3 | 21–23/12 | Receipt, VAT | TC Excel có sẵn, gắn `[Auto]` | `TC_RECEIPT_001..079`, TC VAT | Bộ cập nhật 07/12 | 62 + 16 (rà, không viết lại) |
| 3 | 21/12 | Tariff | TC Excel keyword | `TC-TRF-xxx` | Luồng thật 07/12, BUG-TRF | ~10 |
| 4 | 31/12–02/01 | Phân quyền | Ô ma trận quyền | `TC-PRM-xxx` | Quyết định duyệt 05/12, ma trận Trinh duyệt | Theo số ô |
| 4 | 02/01 | P2: Document, Rate & Cost, System Admin | TC Excel keyword | Giữ mã bộ cũ | Bộ A10 Document (~40 case), A6 | Rà bộ có sẵn |

Với bộ đã có (Receipt, VAT, Document), làm theo quy tắc Trinh đã đặt ngày 07/12: cập nhật TC cũ theo UI thật, bỏ TC lỗi thời, gộp TC trùng, không viết bộ song song.

## GĐ0 – Giữ cổng release (08/12, 0,5 ngày công)

Mục tiêu duy nhất là có kết quả automation cho quyết định Go/No-Go; không viết code mới trong ngày release.

| Mã | Ngày | Việc | Đầu ra | Kiểm tra | Công |
| --- | --- | --- | --- | --- | --- |
| 0.1 | 08/12 sáng | Chạy `E2E-FCL-01` trên build release (`npx playwright test tests/smoke/e2e-fcl.spec.ts --project=chromium --no-deps`) | Báo cáo HTML, file kết quả | Chạy hết 11 bước hoặc dừng ở bug có BugID | 0,15 |
| 0.2 | 08/12 sáng | Chạy `E2E-LCL-01` | Báo cáo HTML, file kết quả | Như 0.1 | 0,15 |
| 0.3 | 08/12 trước 12:00 | Đối chiếu từng bước đỏ với log bug; bug mới thì thêm dòng vào `log-bug-FMS-release-0812.xlsx` | Bảng kết quả 2 smoke trong thread, dòng log bug | Mỗi bước đỏ có BugID | 0,2 |
| 0.4 | trước khi dùng nút Run cho SUITE-E2E-DYNAMIC | Chặn `ALLOW_IRREVERSIBLE` cho bước Issue AR Invoice (`billing.issueArInvoice`) trong luồng FCL_BILLING (K12, xong code 08/12, PR 24) | `actions/billing` | Chạy không đặt biến thì không có chứng từ Issue mới | 0,25 |

**Trinh cần:** báo khi build release đã lên TEST; mở máy và desktop app để phiên Remote Control chạy.

## GĐ1 – Nền động (09–12/12, 5 ngày công)

Cuối giai đoạn, luồng FCL chạy từ một dòng Excel thay vì từ code, và mọi màn hình trong menu được mở thử tự động.

| Mã | Ngày | Việc | File tạo / sửa | Kiểm tra | Công |
| --- | --- | --- | --- | --- | --- |
| 1.1 | 09/12 | Tài khoản automation riêng cho 4 vai (Sales, Pricing, Ops, Accountant), phiên đăng nhập lưu sẵn, ép UI English | `config/.env.test`, `utils/env.ts`, `fixtures/index.ts`, `tests/setup/*` | `npm run setup:auth` tạo đủ 4 phiên, mở lại vẫn English | 0,5 |
| 1.2 | 09/12 | Mẫu kịch bản Excel: sheet `Scenarios` (ID, Luồng, Sample, Mode, POL, POD, Container, Số lượng, KG, CBM, Khách, Carrier, Agent, Tag, Auto), `Charges` (Scenario, Charge code, Cách tính, Unit, Qty, Tiền tệ, Cost, Selling, VAT, AR/AP), `Parties`; bộ đọc + lint | `scenarios/e2e.xlsx`, `runner/scenario/load.ts`, `tools/lint-scenarios.ts` | Lint báo đúng dòng sai; FCL C00001193 và LCL C00001224 chuyển từ `test-data/smoke-e2e.ts` sang sheet | 1 |
| 1.3 | 10/12 | Thư viện hành động: tách 11 bước FCL thành hàm `(page, row, ctx)` trả mã chứng từ vào `ctx` (Tạo Inquiry, Review, Tạo Quotation, Costing, Pricing, Mark Sent + Accept, Tạo Order, Receive + BC, Convert to shipment, Gắn Job + Parties, Mark Billable) | `actions/*.ts`, `actions/registry.ts` (dùng lại `pages/fms/`) | Mỗi hành động chạy được riêng khi có `ctx` đầu vào | 1 |
| 1.4 | 10/12 | Luồng JSON + spec động: mỗi dòng `Auto = Yes` thành một test, mỗi hành động một `test.step`, vai lấy từ luồng | `flows/e2e.json`, `tests/e2e.spec.ts` | FCL C00001193 qua spec động cho cùng bước xanh/đỏ như smoke cũ | 0,5 |
| 1.5 | 11/12 | Bộ tính kỳ vọng: W/M = max(CBM, KG/1000), phân bổ By CBM, quy đổi tỷ giá Selling, VAT, tổng AR/AP; test đơn vị bằng số trong `chi-phi-ky-vong.md` | `oracle/*.ts`, `oracle/*.test.ts`, workflow GitHub thêm `test:unit` | Ra đúng 1.198,30 / 2.056,70 USD cho C00001224; CI xanh | 0,5 |
| 1.6 | 11/12 | Bộ ghi `results.json` chung: runId, build, môi trường, mỗi test (mã, module, ưu tiên, tag, kết quả, thời gian, retry, flaky, BugID, lỗi, ảnh) | `runner/report/json-reporter.ts`, `playwright.config.ts` | Một lần chạy ra `results/<runId>/results.json` đúng schema | 0,5 |
| 1.7 | 12/12 | Smoke tự dò menu: đọc menu theo vai, sinh danh sách màn, mở từng màn, báo 403/500/"Coming soon" ngoài danh sách đã biết (Payment Voucher, Payment Proposal Search) | `tools/crawl-menu.ts`, `config/screens.json`, `config/screens.known.json`, `tests/smoke/screens.spec.ts` | 117 mục chạy dưới 15 phút | 0,75 |
| 1.8 | 12/12 | Nghiệm thu GĐ1; hướng dẫn "thêm một sample mới" | `docs/automation-handoff.md` | Chạy 3 lần theo định nghĩa Xong | 0,25 |

**Trinh cần:** cấp 4 tài khoản automation trước 09/12 (Trinh chốt 07/12: chưa có thì 1.1 dùng tạm `sale01`, `test1`, `operator01`); duyệt mẫu sheet kịch bản ngày 09/12.

## GĐ2 – Luồng P1 (14–19/12, 5,5 ngày công)

Cuối giai đoạn có 4 sample chạy đủ chuỗi và mọi quy tắc trạng thái đã chốt được kiểm tự động; quy tắc còn chờ BA được giữ dòng nhưng để `Auto = No`.

| Mã | Ngày | Việc | File tạo / sửa | Kiểm tra | Công |
| --- | --- | --- | --- | --- | --- |
| 2.1 | 14/12 | Hành động LCL (Carrier Booking, Consol Schedule, Consol Batch, Consol, phí Consol, Allocation AP) + luồng LCL; chạy C00001224 | `actions/lcl/*.ts`, `flows/e2e.json` | Phân bổ khớp bộ tính kỳ vọng (BUG-SMOKE-15 chạy `test.fail`) | 1 |
| 2.2 | 15/12 | Hành động Air (Cargo Acceptance trước Accept) + luồng Air; thêm 2 dòng C00001240 (Air import), C00001266 (HAN → dùng USIND thay USCMH); kiểm tiền điều kiện cảng, partner | `actions/air/*.ts`, `scenarios/e2e.xlsx` | 2 sample Air chạy đến AR/AP; thiếu dữ liệu thì báo "thiếu tiền điều kiện", không Fail | 1 |
| 2.3 | 16/12 | Ma trận trạng thái dạng bảng + spec sinh 3 loại test: chuyển hợp lệ, chuyển bị cấm (nút ẩn/khóa hoặc báo lỗi), cascade sang chứng từ liên quan. Nạp từ `docs/qa-release-0812/ma-tran-chuyen-trang-thai.md` (Task/Event, Job, Shipment, Consol) | `rules/state-machine.xlsx`, `tests/rules/state.spec.ts` | Mỗi dòng `Auto = Yes` thành một test; BUG-STS-01/02/04/07/08 chạy `test.fail` | 1 |
| 2.4 | 17/12 | Thêm dòng cascade Order/BC và Split/Merge theo quy tắc 23/11, 04/12, 05/12 (bảng mẫu dưới) | `rules/state-machine.xlsx`, `actions/booking/split-merge.ts` | Mỗi test tự tạo Order riêng, không dùng chung dữ liệu | 1 |
| 2.5 | 18/12 | Inquiry–Quotation theo mapping 07/12: tạo Quotation → Inquiry PRICING; Shipment đầu tiên → cả hai WON; Cancel/Lost/Delete theo trạng thái nguồn | `rules/state-machine.xlsx` | BUG-IQ-01..05 chạy `test.fail`; dòng BA-01..10 để `Auto = No` | 0,75 |
| 2.6 | 19/12 | Ổn định và nghiệm thu: chạy toàn bộ 3 lần, gắn BugID cho mọi fail | Log bug, `results.json` | Fail chỉ còn do bug đã biết | 0,75 |

Bảng mẫu cho 2.4 (mỗi dòng là một test, QA thêm dòng khi có quy tắc mới):

| Đối tượng | Từ | Hành động | Đến | Cascade kỳ vọng | Nguồn |
| --- | --- | --- | --- | --- | --- |
| Order | Ready, có BC Draft | Cancel | Cancelled | BC → Cancelled | Xuân 23/11 |
| BC | Confirmed | Cancel | Cancelled | Order → Rejected | Xuân 23/11 |
| BC (Split A, B) | Confirmed | Cancel B | Cancelled | A và Order giữ nguyên | Trinh 05/12 |
| BC (Split, BC cuối) | Confirmed | Cancel | Cancelled | Order → Draft | Trinh 05/12 |
| Order 002 (Merge C + D → E) | Ready | Cancel | Cancelled | BC E Cancelled, Order 003 → Draft | Trinh 05/12 |
| Consol Batch (Split/Merge) | bất kỳ | Cancel | Cancelled | Không lan sang Order, BC, batch khác | Trinh 04/12 |

**Trinh cần:** xác nhận bảng ma trận ngày 16/12; duyệt một lần việc test tự Cancel/Reject dữ liệu AUTO_.

## GĐ3 – Billing và Tariff (21–26/12, 5,5 ngày công)

Cuối giai đoạn, mỗi sample E2E chạy tiếp đến Invoice, SOA, Receipt và VAT, số tiền so với bộ tính kỳ vọng. Các TC trong bộ Receipt và VAT đã có được gắn `[Auto]` thay vì viết bộ mới.

| Mã | Ngày | Việc | File tạo / sửa | Kiểm tra | Công |
| --- | --- | --- | --- | --- | --- |
| 3.1 | 21/12 | Hành động AR/AP Invoice (tạo, Issue), SOA (tạo, Confirm, Create payment request) | `pages/fms/BillingPages.ts`, `actions/billing/*.ts` | Luồng FCL nối dài đến SOA Confirmed | 1 |
| 3.2 | 22/12 | Receipt: tạo theo tiền tệ, bank account, phân bổ theo chứng từ, Post, Refund/Reverse. Sheet `Receipts` (Invoice nguồn, tiền tệ thu, số tiền, tỷ giá, trạng thái Match kỳ vọng Unlinked/Partial/Matched/Over) | `actions/billing/receipt.ts`, `scenarios/e2e.xlsx` | Thu VND cho Invoice USD và ngược lại quy đổi theo tỷ giá Selling (quyết định 07/12) | 1 |
| 3.3 | 23/12 | Rà `TC_RECEIPT-cap-nhat-0712.xlsx` (62 TC) và bộ VAT (16 TC): gắn `[Auto: Yes]` cho TC có kết quả kiểm được, chạy bằng runner Excel hoặc dòng kịch bản; TC chờ BA để `No` | File TC Receipt, VAT; `config/labels.json` (harvest màn Billing) | Số TC chuyển được ghi lại trong PR | 1 |
| 3.4 | 24/12 | VAT Invoice từ AR Invoice; quy tắc ngày VAT không trước ngày Invoice | `actions/billing/vat.ts` | BUG-VAT-01, BUG-VAT-03 chạy `test.fail` | 0,75 |
| 3.5 | 25/12 | Tariff bằng Excel keyword: Create → Submit → Activate → Active; Draft → Edit → Submit; dữ liệu `AUTO_TRF_*`, Deactivate sau khi test để không ảnh hưởng Suggest Rate | TC Tariff (Excel), `config/labels.json` | BUG-TRF-01, 02 chạy `test.fail` | 1 |
| 3.6 | 26/12 | Sổ dữ liệu và dọn: liệt kê chứng từ AUTO_ đã tạo, Reverse/Cancel theo lô; nghiệm thu GĐ3 | `tools/data-ledger.ts`, `results/data-ledger.json` | Chạy 3 lần theo định nghĩa Xong | 0,75 |

Quy tắc tính tiền đưa vào bộ tính kỳ vọng: tỷ giá thu theo Selling (Q-RCV-01 đã đóng); thanh toán chéo tiền tệ cũng theo Selling. Chênh lệch tỷ giá còn mở nên các test liên quan để `Auto = No` cho đến khi chốt. Payment Voucher và Payment Proposal Search ngoài phạm vi vì chưa xây.

**Trinh cần:** chốt cách xử lý chênh lệch tỷ giá; duyệt một lần Issue/Post/Reverse trên dữ liệu AUTO_; tài khoản Accountant có Bank account.

## GĐ4 – Vận hành (28/12–09/01, 7 ngày công)

Cuối giai đoạn, hồi quy tự chạy mỗi tối và sáng hôm sau dashboard đã có số mới. 01/01 nghỉ, không xếp việc.

| Mã | Ngày | Việc | File tạo / sửa | Kiểm tra | Công |
| --- | --- | --- | --- | --- | --- |
| 4.1 | 28/12 | Script chạy đêm: `git pull`, `npm ci`, đăng nhập lại, kiểm sức khỏe TEST, chạy `@regression`, chép `results.json` sang thư mục kết quả. TEST lỗi thì ghi "Môi trường lỗi", không ghi Fail. Đặt lịch 20:00 theo phương án Trinh chọn | `scripts/run-nightly.ps1`, hướng dẫn đặt lịch | Một đêm thử chạy tự động, ra đúng file | 1 |
| 4.2 | 29–30/12 | Dashboard một trang: gộp lịch sử `results.json`, cột Status của các file TC thủ công, log bug; các khối đã nêu ở tab chính | `tools/build-dashboard.ts`, Artifact dashboard | Số trên trang khớp số đếm tay từ 2 lần chạy | 2 |
| 4.3 | 31/12 | Flaky: retry 1 lần, cờ flaky trong `results.json`, danh sách cách ly; flaky 2 lần trong 5 đêm thì cách ly và sửa trong tuần | `config/quarantine.json`, `playwright.config.ts` | Test cách ly không làm đỏ bộ chính, vẫn hiện trên dashboard | 0,5 |
| 4.4 | 02–04/01 | Ma trận quyền: Vai × Màn × Nút (Có/Không), spec sinh một test mỗi ô. Nạp trước quy tắc đã chốt: Sales Manager không tự duyệt Quotation của mình; duyệt đợt này chỉ Quotation margin và Incidental | `rules/permissions.xlsx`, `tests/rules/permissions.spec.ts` | Mỗi ô `Auto = Yes` thành một test | 1,5 |
| 4.5 | 05–06/01 | Chuyển TC P2 sang Excel keyword: Document Workspace, Pending Approval, Rate & Cost, System Admin (Cargo Acceptance); harvest nhãn từng màn | File TC P2, `config/labels.json` | Lint sạch; TC `[Auto: Yes]` xanh 3 lần | 1,5 |
| 4.6 | 05–09/01 | Theo dõi 5 đêm liên tiếp, sửa flaky, bàn giao: cập nhật handoff, quy trình xử lý fail buổi sáng | `docs/automation-handoff.md` | 5 đêm có báo cáo, flaky dưới 2% | 0,5 |

**Trinh cần:** chọn Task Scheduler hay self-hosted runner trước 28/12; để máy bật buổi tối; điền hoặc duyệt ma trận quyền trước 02/01; nếu muốn tóm tắt buổi sáng tự động thì yêu cầu đặt lịch phiên Claude (giờ chạy, nơi gửi).

## Tổng công

| Giai đoạn | Số việc | Ngày công automation |
| --- | --- | --- |
| GĐ0 | 3 | 0,5 |
| GĐ1 | 8 | 5 |
| GĐ2 | 6 | 5,5 |
| GĐ3 | 6 | 5,5 |
| GĐ4 | 6 | 7 |
| **Tổng** | **29** | **23,5** |

Con số nằm trong khoảng 21–27 ngày công của plan tổng; thời gian chờ TEST và chờ BA chưa tính vào.

## Việc bổ sung 08/12: TC đã Pass vào automation (Đợt A) và QA Workbench

Trinh chốt 08/12: Đợt A (140 TC chỉ đọc trong `04-tc-da-pass-dua-vao-automation.xlsx`) làm song song GĐ3–GĐ4, giữ mốc 09/01; 473 TC còn lại làm sau 09/01. QA Workbench (giao diện tạo TC, Test suite, Test plan, Run) theo hướng mở rộng `server.ts`, giao trước 09/01.

**Một TC đã Pass cần đi qua 8 công đoạn để chạy auto được:**

| Bước | Công đoạn | Ai | Đầu ra | Cách kiểm |
| --- | --- | --- | --- | --- |
| A.1 | Duyệt danh sách: chọn Đồng ý / Không đưa / Để sau ở cột "Trinh duyệt" | Trinh | Bảng kê đã duyệt | Không còn dòng trống ở Đợt A |
| A.2 | Thu thập nhãn màn hình (catalog) cho module chưa có. Hiện `config/labels.json` mới có 5 màn Partner; Quotation, Receipt, Booking, Shipment, VAT, Document chưa có | Claude viết, chạy `labels:harvest` trên máy Trinh | `config/labels.json` thêm màn | Mỗi màn có URL, nhãn ô, nút, cột bảng |
| A.3 | Chuyển TC sang file keyword theo mẫu (TestcaseID, Summary, Priority, Test Steps, Expected, Note `[Auto: Yes]`), mỗi module một file `specs/workbench/TC-<Module>.xlsx` (đề xuất 08/12), mỗi file một suite | Claude (script chuyển) | File TC keyword | `npm run lint-tc` không lỗi cấu trúc |
| A.4 | Viết lại Test Steps theo cú pháp `Hành động \| Component \| Tên \| Dữ liệu`, thêm ít nhất một bước Kiểm tra; dùng luồng con trong `flows.json` cho bước lặp | Claude, qua form Workbench phần 2 | Bước keyword | `lint-tc` 0 lỗi; `preview-tc` mọi bước canRun |
| A.5 | Chốt dữ liệu: chỉ đọc thì dùng bản ghi cố định (ghi mã ở Input Data, ưu tiên bản ghi AUTO_ không bị dọn) | Claude, Trinh xác nhận | Cột Input Data | Bản ghi còn trên TEST |
| A.6 | Gom thành suite theo module (`SUITE-AUTO-A-<MODULE>`) và đưa vào plan nghiệm thu | Claude, qua Workbench phần 1 | `qa/suites.json`, `qa/plans.json` | `npm run lint-qa` OK |
| A.7 | Chạy trên TEST 3 lần; fail thì sửa TC hoặc gắn BugID nếu là lỗi app | Trinh chạy (nút Run phần 3), Claude sửa | `results.json`, log bug | Xanh 3 lần hoặc fail có BugID |
| A.8 | Ghi lại: tag [Auto] ở file TC gốc, cột kết quả auto trong bảng kê, PROGRESS.md | Claude | File TC gốc, bảng kê | Số TC [Auto] khớp suite |

**Thứ tự module Đợt A:** Quotation View/Search/Rule Builder (74) → Quotation Costing/Pricing/Create/Edit (46) → Receipt, VAT, Payment Request (8) → Booking, Shipment, Document, Sales, Air (12).

**Lịch đề xuất:**

| Mã | Ngày | Việc | Ngày công |
| --- | --- | --- | --- |
| W.1 | Xong code 08/12 (PR 17) | Workbench phần 1: Test suite, Test plan (`qa/*.json`, lint, API, màn hình), server chỉ mở 127.0.0.1 | 1,5 |
| W.2 | Xong code 08/12 (PR 18) | Workbench phần 2: form tạo/sửa TC keyword ghi vào Excel, dropdown từ catalog, lint ngay trên form | 3 |
| W.3 | Xong code 08/12 (PR 18) | Workbench phần 3: nút Run theo suite/plan, log trực tiếp, trang kết quả từ `results.json` | 2,5 |
| W.4 | sau khi merge | Nghiệm thu Workbench trên máy Trinh theo testcase TC-WB-S/C/R ở `06-de-xuat-cap-nhat-0812.md` mục 6 | Trinh, Claude sửa lỗi |
| W.5 | 09–12/12 | Sửa điểm lệch nhất quán K1, K3, K4, K7, K10, K11 (`06-…` mục 3) | 1,25 |
| A.1 | trước 12/12 | Trinh duyệt bảng kê | Trinh |
| A.2 | 09–12/12 | Catalog: Quotation trước, rồi Receipt, VAT, Booking, Shipment, Document | 1,5 |
| A.3–A.6 | 17–30/12 | Chuyển và viết keyword 140 TC theo thứ tự module | 4 |
| A.7–A.8 | 31/12–08/01 | Chạy 3 lần, sửa, ghi lại | 1,5 |

**Tải (cập nhật 08/12):** Workbench W.1–W.3 xong code sớm, còn W.4–W.5 ~1,5 ngày; GĐ0–GĐ4 23,5 ngày + Đợt A ~7 ngày + Workbench ≈ 32,5 ngày, vẫn sát mốc 09/01. Thứ tự ưu tiên và các quyết định còn thiếu: xem `06-de-xuat-cap-nhat-0812.md`. (Bản cũ: 37,5 ngày, vượt số ngày làm việc tới 09/01. ). Workbench làm trước để Đợt A nhập qua form; nếu tới GĐ3 thấy trễ, Claude báo để Trinh chọn phần lùi (gợi ý Tariff 3.5 hoặc dashboard 4.3).
