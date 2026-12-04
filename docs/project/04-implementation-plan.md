# Kế hoạch xây dựng bộ auto test hỗ trợ QA

Bản nháp 0.1 – 2026-11-21. Thay cho mục "04-implementation-plan" còn thiếu trong `05-process-log.md`.
Căn cứ: toàn bộ công việc từ 2026-11-09 đến nay (phân tích source, 29 file TC, pilot Partner, handbook, công cụ kiểm tra, bộ KDT cũ).

## 1. Mục tiêu

Bộ auto test **phục vụ QA**, không thay QA. Thước đo thành công là QA mất ít thời gian hơn cho các việc lặp (chạy hồi quy, viết kịch bản, tra nhãn, báo bug), và tin vào kết quả.

| # | Mục tiêu | Cách đo (đo baseline ở pilot, mục 9) |
|---|---|---|
| G1 | QA viết TC tự động được mà không cần biết lập trình | Thời gian viết một TC; tỷ lệ TC chạy được không cần dev sửa |
| G2 | Chạy hồi quy tự động thay cho chạy tay các luồng ổn định | Số giờ chạy tay tiết kiệm mỗi đợt |
| G3 | Kết quả tin cậy: fail là do hệ thống, không phải do test | Tỷ lệ flaky, tỷ lệ fail do test hỏng |
| G4 | Báo bug nhanh, đủ bằng chứng | Thời gian từ fail đến bug nháp |
| G5 | Bảo trì rẻ khi UI đổi | Giờ sửa mỗi lần UI đổi nhãn |

## 2. Nguyên tắc (QA-first)

1. **QA giữ nguyên file và cột Excel đang dùng** (17 cột). Không đổi cấu trúc.
2. **Một nguồn sự thật cho kịch bản:** cột Test Steps. Chạy tay và chạy tự động đọc cùng một bước.
3. **Máy làm việc lặp, QA làm việc cần phán đoán.** Máy: tra nhãn, kiểm cú pháp, chạy, chụp bằng chứng, soạn bug nháp. QA: quyết định kết quả mong đợi, đánh giá bug.
4. **Không đoán.** Phần chưa biết UI trả về gì thì ghi `[?: …]` và hỏi, không tự điền.
5. **UI thật là nguồn sự thật cao nhất** (Constitution #2). Test phản ánh hành vi đã xác nhận.
6. **Lỗi báo sớm và rõ:** lint trước khi chạy, gợi ý sửa, thông báo lỗi chỉ ra dòng bước và nhãn.
7. **Dữ liệu sạch:** test không làm bẩn TEST, không đụng dữ liệu người khác (tiền tố `AUTO_`, khôi phục trạng thái).
8. **Bí mật ngoài Git và ngoài Excel.**

## 3. Hiện trạng và khoảng trống

### 3.1 Đã có (đến 2026-11-21)

| Hạng mục | Tình trạng |
|---|---|
| Phân tích 29 file TC (~5.940 TC), phạm vi đợt đầu Partner (129 TC, 98 UI + 31 API) | Xong; ước lượng khả thi: 45–55% tự động hóa hoàn toàn trên UI, 30–35% một phần (cần dữ liệu/API), 10–20% chỉ chạy tay |
| BRD, SRS dự án auto (`01`, `02`), Constitution 14 nguyên tắc, cấu trúc spec-driven | Bản nháp |
| Spec Partner Search (43 TC UI) và Partner Change Status (8 TC) | Nháp 0.3; đã đối chiếu UI |
| Excel TC cập nhật cho QA, handbook viết bước keyword, thiết kế runner động | Có; **chưa có QA thật thử** |
| Danh mục nhãn Partner (`config/labels.json`), luồng (`config/flows.json`), công cụ kiểm tra `npm run lint-tc` | Chạy được trên Excel; 0 lỗi ở 36 TC keyword |
| Bộ KDT cũ (Selenium) | Đã đánh giá; dùng ý tưởng, không dùng code |

### 3.2 Chưa có / còn nợ

| Khoảng trống | Hệ quả |
|---|---|
| **Runner chưa viết**, chưa có test Playwright nào chạy từ Excel | Chưa có kết quả tự động nào |
| Giai đoạn 0 (nền framework) chưa làm: `playwright.config.ts` lỗi TS1117 và bật 3 trình duyệt, `auth.setup.ts`, `fixtures/` rỗng, `.env` chưa vào `.gitignore` | Không chạy ổn định |
| **Thư mục dự án chưa là kho Git** (kiểm tra bằng `git status` báo không phải repo) | Không có lịch sử, không review, không CI hiệu quả |
| Chỉ có tài khoản Operation; chưa có Sales, Manager, Finance | Không test phân quyền, không test Inquiry (TC chủ yếu role Sales) |
| Dữ liệu TEST đổi theo thời gian (51 → 52 Partner trong 2 ngày); chưa có Partner `AUTO_` | Test fragile nếu kiểm tổng cố định |
| UI chưa có `data-testid`, dev không thêm | Phải dựa vào role + nhãn; nhiều phần tử khó (dropdown Status không gắn nhãn, nút trang không tên) |
| Bug hiển thị: Status hiện `A`, Company Type hiện `CORPORATION` | Test đúng sẽ fail (Bug-known) |
| Mật khẩu chữ thường trong 5 file Excel của bộ KDT cũ | Rủi ro bảo mật |

### 3.3 Điểm đau của QA quan sát được

1. Viết bước nhiều dòng, phải tra nhãn và loại component trên UI.
2. Gõ sai không biết cho đến khi chạy.
3. Không biết TC nào chạy được tự động, TC nào chờ trả lời.
4. Các nhãn trong TC cũ lệch UI thật (ví dụ "No records found" thay vì "No results found", 12 tab thay vì 5 tab + tab con).
5. Dữ liệu mẫu trong TC không còn tồn tại trên TEST.
6. Khóa file Excel khi đang mở, nhiều bản `updated`, `v2`, `v3` gây nhầm.

## 4. Kiến trúc đích

```
┌────────────────────────── QA ──────────────────────────┐
│  Excel TC (17 cột, Test Steps theo keyword)            │
│  + Handbook + Sheet Keywords/Nhãn + Bộ thử nghiệm      │
└───────────────┬────────────────────────────────────────┘
                │ đọc
┌───────────────▼────────────── Lớp A: Soạn & kiểm tra ──┐
│ lint-tc (cú pháp, nhãn, component, luồng, [Auto])       │
│ danh mục nhãn (labels.json) ← harvest từ UI             │
│ luồng (flows.json) · gợi ý sửa · preview/dry-run        │
└───────────────┬────────────────────────────────────────┘
                │ bước đã chuẩn hóa
┌───────────────▼────────────── Lớp B: Lõi chạy ─────────┐
│ parser → registry keyword (plugin) → resolver nhãn     │
│ adapters: Select, Table, Tabs, Menu, Pagination, Dialog │
│ overrides (ngoại lệ) · screens (menu/URL) · token       │
│ tc.spec.ts động: một test cho mỗi TC [Auto: Yes]        │
└───────────────┬────────────────────────────────────────┘
                │ kết quả, trace, ảnh
┌───────────────▼────────────── Lớp C: Báo cáo cho QA ───┐
│ bản sao Excel tô màu PASS/FAIL (không sửa file gốc)     │
│ báo cáo HTML + trace · bug nháp · tổng hợp độ phủ       │
│ phiếu chạy tay xuất từ cùng bước                         │
└───────────────┬────────────────────────────────────────┘
┌───────────────▼────────────── Lớp D: Vận hành ─────────┐
│ CI (lịch đêm, theo thẻ) · môi trường · tài khoản        │
│ dữ liệu AUTO_ (tạo, khôi phục, dọn) · bí mật · flaky    │
└────────────────────────────────────────────────────────┘
```

Công nghệ giữ nguyên: Playwright + TypeScript (đã có trong dự án), Excel đọc bằng `read-excel-file`, cấu hình JSON.

## 5. Danh sách tính năng hỗ trợ QA

Mức: **Ưu tiên** P1 làm trước, P2 sau, P3 cân nhắc. **Cỡ** S nhỏ, M vừa, L lớn (ước lượng thô, mục 7).

### 5.1 Soạn testcase

| # | Tính năng | QA được gì | Ưu tiên | Cỡ | Tình trạng |
|---|---|---|---|---|---|
| A1 | Công cụ kiểm tra (`lint-tc`) với gợi ý sửa nhãn | Biết lỗi ngay, không đợi chạy | P1 | S | Có bản đầu |
| A2 | Danh mục nhãn lấy tự động từ UI (`harvest-labels`) | Không phải tra nhãn tay; thêm màn mới chỉ chạy lại công cụ | P1 | M | Chưa (dùng bản nhập tay) |
| A3 | Sheet "Nhãn UI" trong Excel sinh từ danh mục + dropdown hỗ trợ chọn | Chọn nhãn thay vì gõ | P1 | S | Chưa |
| A4 | Keyword gộp (luồng) | Một dòng thay cho 5–20 dòng | P1 | S | Có 3 luồng |
| A5 | Dạng rút gọn (bỏ Component khi danh mục biết) | Ít gõ hơn | P1 | S | Có trong parser |
| A6 | **Đề xuất bước từ câu tự do** (QA viết câu như cũ, công cụ đề xuất 4 phần, đối chiếu UI, QA rà) | QA rà thay vì viết | P2 | L | Chưa; cần đo độ chính xác |
| A7 | **Ghi lại thao tác thành bước** (recorder dựa trên codegen) | QA thao tác một lần, bước tự sinh | P2 | L | Chưa |
| A8 | Chạy thử "dry-run": giải thích từng bước tìm ra phần tử nào, không thao tác | Kiểm kịch bản trước khi chạy thật | P2 | M | Chưa |
| A9 | Mẫu Excel mới (template) kèm dropdown, ví dụ, ô hướng dẫn | Tạo TC mới đúng chuẩn | P2 | S | Một phần |

### 5.2 Chạy và hồi quy

| # | Tính năng | QA được gì | Ưu tiên | Cỡ |
|---|---|---|---|---|
| B1 | Runner động: một spec đọc Excel, một test mỗi TC `[Auto: Yes]` | Thêm TC là chạy, không cần dev | P1 | L |
| B2 | Chạy chọn lọc (`--tc`, theo thẻ P1, module, hàm, TC vừa đổi) | Chạy nhanh phần cần | P1 | S |
| B3 | Nhóm tuần tự và phụ thuộc bằng thẻ trong Note (`[Serial]`, `[Depends]`) | TC đổi trạng thái chạy đúng thứ tự | P1 | M |
| B4 | Token và dữ liệu động (`{rand}`, `{today}`, `{env.X}`) | Dữ liệu không trùng giữa các lần chạy | P2 | S |
| B5 | Chạy lại tự động khi fail (retry 1 lần) kèm cờ "không ổn định" | Phân biệt fail thật với chập chờn | P1 | S |
| B6 | Lịch chạy đêm, thông báo kết quả | Sáng ra có kết quả | P2 | M |
| B7 | Chạy nhiều ngôn ngữ UI (kiểm i18n) | Không nằm trong suite chính | P3 | M |

### 5.3 Báo cáo và bug

| # | Tính năng | QA được gì | Ưu tiên | Cỡ |
|---|---|---|---|---|
| C1 | Ghi kết quả ra **bản sao** Excel (tô màu, thời gian, thông báo lỗi), không sửa file gốc | Xem kết quả ngay trên Excel quen thuộc | P1 | M |
| C2 | Báo cáo HTML: ảnh, video, trace từng bước, tên bước = dòng Excel | Hiểu vì sao fail | P1 | S |
| C3 | **Bug nháp tự soạn:** tiêu đề, bước tái hiện (chính các dòng bước), kết quả mong đợi, kết quả thực tế, ảnh, đường dẫn trace | Báo bug trong vài phút | P2 | M |
| C4 | Bug đã biết (`Bug-known`): test dự kiến fail không làm đỏ cả bộ | Báo cáo đáng tin | P1 | S |
| C5 | Bảng tổng hợp: số TC theo trạng thái, độ phủ theo yêu cầu, TC chờ trả lời | QA thấy việc cần làm | P2 | M |
| C6 | Phát hiện "trôi nhãn": so danh mục nhãn với UI hiện tại, liệt kê TC bị ảnh hưởng | Biết trước TC nào hỏng khi UI đổi | P2 | M |

### 5.4 Chạy tay và dữ liệu

| # | Tính năng | QA được gì | Ưu tiên | Cỡ |
|---|---|---|---|---|
| D1 | **Phiếu chạy tay** (HTML/Excel) xuất từ cùng bước, ghi PASS/FAIL từng bước | Một kịch bản cho cả tay và máy | P2 | M |
| D2 | Quản lý dữ liệu `AUTO_`: tạo một lần, khôi phục sau test, danh mục dữ liệu mẫu | Test độc lập, lặp lại được | P1 | M |
| D3 | Kiểm tra dữ liệu tiền điều kiện trước khi chạy (Partner mẫu còn tồn tại?) | Fail rõ ràng "thiếu dữ liệu", không fail oan | P1 | S |
| D4 | Tài khoản theo role, chọn bằng thẻ `[Role: Sales]` | Chạy TC phân quyền khi có tài khoản | P2 | M |

## 6. Lộ trình theo giai đoạn

Mỗi giai đoạn có **tiêu chí hoàn thành** đo được. Qua tiêu chí mới sang giai đoạn tiếp (Cổng D của Constitution).

### Giai đoạn 0 – Nền (cần làm trước hết)

| Việc | Tiêu chí |
|---|---|
| Khởi tạo kho Git, nhánh chính, `.gitignore` đủ (`.env`, `config/.env.*`, `.auth/`, `node_modules/`) | Kho Git có lịch sử; `git status` sạch bí mật |
| Sửa `playwright.config.ts` (một `timeout`, chỉ Chromium, `workers` thấp), `tsconfig` gồm `tools/`, `runner/` | `npm run typecheck` sạch |
| `utils/env.ts` thêm tài khoản Ops; mật khẩu chỉ ở `.env` | Đọc được `env.users.ops` |
| `tests/setup/auth.setup.ts`: đăng nhập Ops, **chọn ENG và kiểm tra**, lưu `.auth/test-ops.json` | Chạy `setup` ra file; UI English |
| Sửa `scripts/suite-matrix.ts`; xóa `tests/example.spec.ts` | Nhận mã `TC-PRS-FV-001` |
| Xóa/đổi mật khẩu trong 5 file Excel của bộ KDT cũ và đổi mật khẩu tài khoản đó | Không còn bí mật chữ thường |
| Thống nhất một file Excel chính cho QA, xóa các bản `updated*`, `v*`, `TC-Partner-QA*` cũ | Một bản duy nhất |

### Giai đoạn 1 – Runner tối thiểu (chứng minh ý tưởng)

| Việc | Tiêu chí |
|---|---|
| Parser, registry, resolver, `tc.spec.ts` động | Chạy xanh 5 lần liên tiếp `BV-003`, `BV-004`, `BV-005` |
| Keyword: Mở, Nhập, Chọn, Bấm, Kiểm tra (bảng, có, hiển thị, trường) | |
| Ghi kết quả ra bản sao Excel (C1) và báo cáo HTML (C2) | QA mở được kết quả trong Excel |

### Giai đoạn 2 – Phủ Partner Search/View Detail

| Việc | Tiêu chí |
|---|---|
| Đủ keyword, adapter Table, Select, Tabs, Pagination, Tick dòng | 27 TC Ready chạy xanh 5/5 (`--repeat-each=5`) |
| Danh mục nhãn tự sinh (A2) và sheet Nhãn UI (A3) | Danh mục khớp UI, khác biệt được liệt kê |
| Bug-known FV-003 chạy với `test.fail` có BugID | Báo cáo không đỏ vì bug đã biết |
| Chạy chọn lọc, thẻ P1/smoke (B2), retry và cờ không ổn định (B5) | Bộ smoke P1 chạy dưới thời gian chốt ở mục 9 |

### Giai đoạn 3 – Công cụ cho QA

**Trạng thái (2026-11-21):** đã làm lint có bảng lỗi, xem trước TC, phiếu chạy tay HTML, bug nháp, keyword gộp áp dụng cho Excel, bộ thử nghiệm 3 TC (`specs/Pilot-QA-3TC.xlsx`). Công cụ nhãn (A2, A3) đã làm ngày 2026-11-21: `npm run labels:harvest`, `npm run labels:sheet`, sheet Nhãn UI trong Excel. **Còn lại:** QA chạy pilot và đo thời gian (chưa có số baseline).

| Việc | Tiêu chí |
|---|---|
| Lint hoàn thiện, dry-run (A8), preview | QA nộp file, nhận danh sách lỗi dòng nào |
| Bộ thử nghiệm 3 TC với QA thật, đo thời gian | Có số baseline G1; chỉnh handbook theo phản hồi |
| Keyword gộp bổ sung theo TC lặp nhiều | Giảm số dòng TC trung bình |
| Phiếu chạy tay (D1) | QA chạy tay một TC từ chính bước đã viết |
| Bug nháp (C3) | Từ fail ra bug nháp không cần gõ tay phần tái hiện |

### Giai đoạn 4 – Change Status, dữ liệu và role

| Việc | Tiêu chí |
|---|---|
| Tạo 3 Partner `AUTO_CS_*`, trả lời CL-01..CL-12, quản lý dữ liệu (D2, D3) | CS-001..003, 006..008 chạy tuần tự xanh, Partner trở về Active |
| Quan sát màn tạo Quotation để viết CS-004, CS-005 | Hai TC chuyển từ nháp sang Ready |
| Nhận tài khoản Manager, Sales, Finance và user không quyền; thẻ `[Role]` (D4) | PV-002..008 chạy được |

### Giai đoạn 5 – Vận hành

| Việc | Tiêu chí |
|---|---|
| CI: chạy đêm toàn bộ `[Auto: Yes]`, smoke khi có thay đổi (B6) | Sáng ra có báo cáo và thông báo |
| Bảng tổng hợp và độ phủ (C5), phát hiện trôi nhãn (C6) | Có bảng cập nhật tự động |
| Quy trình xử lý fail (mục 8) và quản lý flaky | Tỷ lệ flaky dưới ngưỡng chốt |

### Giai đoạn 6 – Mở rộng module

Theo thứ tự ưu tiên đã chốt: Partner xong, rồi Inquiry (điều kiện: có tài khoản Sales), sau đó Lead, Tariff, Commission. Mỗi module theo vòng: spec (Cổng S) → nhãn → TC keyword → chạy → báo cáo. Tài sản cũ `Tariff_Search_KDT_v2.xlsx` (212 bước) làm nguồn tham khảo cho Tariff; chuyển sang định dạng chuẩn khi tới lượt, không giữ định dạng cũ.

## 7. Ước lượng thô (chỉ để so sánh, ±50%)

Giả định: một kỹ sư automation làm tập trung, có tài khoản và quyền truy cập TEST, QA phản hồi trong ngày. Chưa tính thời gian chờ trả lời câu hỏi.

| Giai đoạn | Ngày công ước lượng |
|---|---|
| 0 Nền | 2–3 |
| 1 Runner tối thiểu | 5–8 |
| 2 Phủ Partner | 8–12 |
| 3 Công cụ cho QA | 8–12 |
| 4 Change Status, dữ liệu, role | 6–10 (+ chờ tài khoản và trả lời) |
| 5 Vận hành | 4–6 |
| **Tổng đến hết giai đoạn 5** | **33–51** |
| 6 Mỗi module mới | 5–10 |

Các phần rủi ro cao nhất về ước lượng: A6 (đề xuất bước từ câu tự do), A7 (recorder), widget tùy biến chưa gặp.

## 8. Chuẩn chất lượng

- **Cổng S/P/D** giữ nguyên (spec → plan → done). TC chưa qua Cổng S không được `[Auto: Yes]`.
- **Định nghĩa Done cho một TC tự động:** lint sạch; xanh 5/5 với `--repeat-each=5`; không `waitForTimeout`; dữ liệu `AUTO_` hoặc chỉ đọc; trạng thái trở về như cũ; tên test = mã TC.
- **Khi fail:** (1) kiểm tra do UI/hệ thống, dữ liệu, hay test; (2) nếu do hệ thống thì tạo bug, gắn BugID, test chuyển `Bug-known`; (3) nếu do nhãn UI đổi thì sửa nhãn trong danh mục và TC; (4) nếu chập chờn thì ghi cờ, sửa trong tuần, quá hạn thì cách ly (không chạy trong bộ chính).
- **Không phụ thuộc thứ tự**, trừ nhóm khai báo `[Serial]`.
- **Locator:** ưu tiên role + nhãn; ngoại lệ nằm trong `overrides` có ghi chú. Cần sửa Constitution #7 và #4 tương ứng thiết kế runner.
- **Bảo mật:** không mật khẩu trong Excel, Git hay báo cáo; ảnh chụp không chứa dữ liệu nhạy cảm; `.auth/` ngoài Git.

## 9. Chỉ số và pilot

Đo baseline **trong pilot** (chưa có số nào): cho QA viết 3 TC mới theo hai cách (tự do như cũ, theo handbook), bấm giờ, chạy lint, đếm lỗi lần nộp đầu.

| Chỉ số | Mục tiêu (đề xuất, chốt sau pilot) |
|---|---|
| Thời gian viết một TC keyword so với tự do | Không quá 1,5 lần sau khi có A2–A5 (cần số đo thật) |
| Tỷ lệ TC lint sạch ngay lần nộp đầu | Trên 80% |
| Tỷ lệ flaky | Dưới 2% mỗi đợt chạy |
| Thời gian chạy bộ smoke P1 | Chốt sau Giai đoạn 2 |
| Thời gian từ fail đến bug nháp | Dưới 10 phút |
| Giờ sửa mỗi lần UI đổi nhãn | Giảm nhờ C6 |

## 10. Vai trò

| Vai trò | Việc |
|---|---|
| Chủ dự án | Chốt phạm vi, ưu tiên, quyết định ở mục 12, cấp tài khoản và quyền |
| QA | Viết, rà TC theo handbook; trả lời câu hỏi UI; tạo dữ liệu `AUTO_`; đánh giá bug |
| Automation (người và trợ lý AI) | Lõi chạy, công cụ, danh mục nhãn, báo cáo, CI |
| Tester/BA liên quan | Trả lời câu hỏi nghiệp vụ (CL, Q), xác nhận yêu cầu thay đổi |
| Dev hệ thống (khi cần) | Sửa bug được báo; cân nhắc thêm `data-testid` (hiện không) |

## 11. Rủi ro

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| QA thấy cú pháp bước nặng, không dùng | Cao | Pilot sớm; A2–A5 giảm gõ; A6/A7 nếu pilot cho thấy cần |
| Nhãn UI đổi, TC hỏng hàng loạt | Cao | Danh mục nhãn tự sinh, C6 phát hiện trôi nhãn, lint |
| Dữ liệu TEST đổi/không ổn định | Cao | Dữ liệu `AUTO_`, kiểm tiền điều kiện (D3), không kiểm tổng cố định |
| Tài khoản role khác chưa có | Trung bình | Giữ `Blocked`; không giả lập quyền |
| TC cũ lệch UI, nhiều câu hỏi chưa trả lời | Trung bình | Danh sách gửi tester, TC `Clarify` không chạy |
| Widget tùy biến khó tự động | Trung bình | Adapter, override; ghi nhận TC `Manual-only` |
| UI đang phát triển, hành vi đổi | Trung bình | Chạy ở TEST, theo dõi Bug-known, spec cập nhật theo UI |
| Bí mật bị lộ | Cao | Xóa mật khẩu ở bộ KDT cũ, `.env`, Git ignore, rà trước khi chia sẻ |
| Phụ thuộc một người hiểu hệ thống | Trung bình | Tài liệu: handbook, thiết kế, process log, danh mục |

## 12. Quyết định cần chủ dự án chốt

1. **Kho Git:** khởi tạo ở đâu, quy ước nhánh và review.
2. **Một file Excel chính** cho QA: file nào, ở đâu, ai giữ bản gốc.
3. **Phạm vi sau Partner:** Inquiry (cần tài khoản Sales) hay module khác trước.
4. **A6 và A7** (đề xuất bước từ câu tự do, recorder): làm hay chờ số liệu pilot.
5. **CI:** chạy ở đâu (GitHub Actions đã có workflow, hay máy nội bộ), lịch chạy, kênh thông báo.
6. **Chuẩn báo bug:** hệ thống quản lý bug nào, định dạng bug nháp.
7. **Tài khoản:** Sales, Manager, Finance, user không quyền; tài khoản dành riêng cho automation (không dùng tài khoản cá nhân).
8. **Dữ liệu `AUTO_`:** ai tạo, có được dọn không (chưa thấy chức năng Xóa).
9. **Ngưỡng:** thời gian chạy smoke, tỷ lệ flaky chấp nhận được.
10. **Sửa Constitution** #4 và #7 theo thiết kế runner.

## 13. Việc làm ngay (2 tuần đầu)

| Thứ tự | Việc | Người |
|---|---|---|
| 1 | Quyết định mục 12 điểm 1, 2, 5, 7 | Chủ dự án |
| 2 | Giai đoạn 0 (khởi tạo Git, sửa cấu hình, `auth.setup`, xóa bí mật) | Automation |
| 3 | Đổi mật khẩu tài khoản trong file KDT cũ; thống nhất file Excel chính | Chủ dự án |
| 4 | Chạy pilot với QA: 3 TC, đo thời gian | QA + Automation |
| 5 | Runner tối thiểu, chạy BV-003..005 xanh 5/5 | Automation |
| 6 | Tạo 3 Partner `AUTO_CS_*`; trả lời CL-01..12 | QA |
| 7 | Cập nhật handbook theo phản hồi pilot | Automation |

## 14. Tài liệu liên quan

- `docs/handbook-viet-testcase.md` – cách QA viết bước
- `docs/runner-design.md` – thiết kế runner động, mục 9 tận dụng bộ KDT cũ
- `docs/project/01-BRD-automation.md`, `02-SRS-automation.md` – yêu cầu
- `docs/project/05-process-log.md` – nhật ký, quyết định
- `specs/constitution.md`, `specs/partner-search/`, `specs/partner-change-status/`
- `config/labels.json`, `config/flows.json`, `tools/lint-tc.ts`
