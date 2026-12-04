# BRD – Dự án Automation Test SLooP (beelogistics-e2e)

> **Phạm vi tài liệu:** đây là tài liệu nghiệp vụ của **dự án xây dựng bộ automation test**, KHÔNG phải tài liệu mô tả hệ thống SLooP.
> BRD/SRS gốc của SLooP đã cũ (outdated) nên không dùng làm căn cứ chính – xem mục 6 (Nguyên tắc nguồn sự thật).

| Mục | Nội dung |
|---|---|
| Dự án | beelogistics-e2e – Automation test cho SLooP admin |
| Phiên bản | 0.1 (bản nháp để duyệt) |
| Ngày lập | 2026-11-09 |
| Người lập / chủ dự án | Trinh (QA) |
| Hệ thống được test | SLooP admin – môi trường TEST (`BASE_URL` trong `config/.env.test`) |
| Tài liệu liên quan | `02-SRS-automation.md`, `03-FSD-automation.md`, `04-implementation-plan.md`, `05-process-log.md`, `../conventions.md`, `../automation-handoff.md` |

## 1. Bối cảnh

- Đội QA đã viết ~5.940 testcase manual (25 file Excel, 27 module) cho SLooP. Khoảng 53% còn PENDING, 376 TC đang FAIL (bug đã ghi nhận).
- Test manual lặp lại sau mỗi lần deploy tốn nhiều công, khó đảm bảo chạy đủ regression.
- Đã có khung Playwright + TypeScript (Page Object, env, tag, suite-matrix) nhưng chưa ổn định: config lỗi, fixture/setup rỗng, mới có 9 TC Login chưa xác nhận pass.
- Tài liệu BRD/SRS của hệ thống và một số mục trong testcase đã lỗi thời, nên không thể sinh test tự động mù quáng từ Excel.

## 2. Mục tiêu

| Mã | Mục tiêu | Đo bằng |
|---|---|---|
| OBJ-01 | Có bộ automation chạy ổn định, tái sử dụng được cho các module sau | Framework dùng chung (config, auth, fixture, Page Object, data helper) |
| OBJ-02 | Tự động hóa các testcase đã có sẵn, bám sát mã TC trong Excel | 100% script có mã TC; có bảng truy vết TC ↔ script |
| OBJ-03 | Giảm thời gian regression thủ công cho module trong phạm vi | Số TC chuyển từ manual sang auto; thời gian chạy suite |
| OBJ-04 | Phát hiện sớm sai lệch giữa testcase/tài liệu và hệ thống thực | Danh sách TC "Stale" được ghi nhận và trả về cho tester xác nhận |
| OBJ-05 | Làm mẫu (template) để mở rộng sang module khác | Quy trình 6 bước được tài liệu hóa và áp dụng thành công ở module thứ hai |

## 3. Phạm vi

### 3.1 Trong phạm vi (đợt đầu)

| Ưu tiên | Module | Số TC manual | Ghi chú |
|---|---|---|---|
| 1 | **Partner** (`TestCase Partner.xlsx`) | 129 (UI 98, API 31) | Role chủ yếu Operation/Manager → chạy được bằng tài khoản Ops. UI: PASS 80, FAIL 4, Pending 14 |
| 2 (có điều kiện) | **Inquiry** (`Testcase Inquiry.xlsx`) | 294 | Phần lớn viết cho role Sale/Sale Manager. Với tài khoản Ops chỉ rõ ràng chạy được nhóm có OPS trong cột Role: Delete (27) và Change Status (41). Các nhóm còn lại chờ có tài khoản Sale |
| Nền tảng | Auth/Login, hạ tầng framework | 9 TC Login | Bắt buộc làm trước, đổi sang tài khoản Ops |

> Phạm vi Inquiry được hiểu là "Inquiry nằm trong đợt đầu nhưng xếp sau Partner và bị ràng buộc bởi tài khoản". Cần xác nhận lại (xem mục 9).

### 3.2 Ngoài phạm vi (đợt đầu)

- Lead, Tariff (chưa ưu tiên) và toàn bộ module khác: Quotation, Booking, Freight Job, Consol, Shipment, Document, Commission, AR/AP, SOA, Planning, Rate & Cost…
- Test hiệu năng, bảo mật chuyên sâu, đa trình duyệt (chỉ Chromium), mobile.
- Test email, in/xuất PDF, EDI, đối chiếu trực tiếp DB, duyệt nhiều người nhiều phiên – để manual.
- Viết lại hoặc sửa BRD/SRS của SLooP; sửa trực tiếp file Excel testcase gốc.
- Test API ở đợt đầu (31 TC API của Partner chỉ xếp vào giai đoạn tùy chọn sau khi UI ổn).

## 4. Các bên liên quan

| Vai trò | Người/Nhóm | Trách nhiệm |
|---|---|---|
| Chủ dự án, viết automation | Trinh (QA) | Viết/chạy/bảo trì script, cập nhật tài liệu |
| Tester manual | Đội QA | Xác nhận TC "Stale", cung cấp dữ liệu thật, chạy kiểm chứng |
| Dev SLooP | Dev | Bổ sung `data-testid`, sửa bug đã ghi nhận |
| Admin hệ thống TEST | Admin | Cấp tài khoản, duy trì dữ liệu nền cho TEST |
| BA (nếu có) | BA | Xác nhận nghiệp vụ khi TC và hệ thống thực mâu thuẫn |

## 5. Yêu cầu nghiệp vụ (cho dự án automation)

| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| BR-AUTO-01 | Mỗi script test phải truy vết được về đúng một mã TC trong Excel (giữ nguyên mã gốc, ví dụ `TC-PRS-UI-001`, `TC-INQ-DL-0003`) | Must |
| BR-AUTO-02 | Chỉ tự động hóa TC đã được xác nhận còn hiệu lực với hệ thống hiện tại; TC lỗi thời không được tự động hóa trước khi tester xác nhận | Must |
| BR-AUTO-03 | TC có bug đã biết (FAIL manual) phải được đánh dấu rõ (`@bug`, BugID/ghi chú), không để làm "đỏ" suite sai lý do | Must |
| BR-AUTO-04 | Bộ test chạy được trên môi trường TEST bằng tài khoản Ops; thông tin đăng nhập không nằm trong mã nguồn hay Git | Must |
| BR-AUTO-05 | Test độc lập, tạo dữ liệu riêng bằng giá trị duy nhất (timestamp) và dọn dẹp khi có thể, vì TEST là môi trường dùng chung | Must |
| BR-AUTO-06 | Có báo cáo kết quả (HTML) và bảng ma trận suite (smoke/regression) tự sinh | Must |
| BR-AUTO-07 | Có file ghi nhận quá trình thực hiện (process log) cập nhật liên tục: việc đã làm, quyết định, vấn đề, số liệu | Must |
| BR-AUTO-08 | TC không thể/không nên tự động hóa phải được phân loại và ghi lý do (Manual-only) để không bị bỏ sót | Should |
| BR-AUTO-09 | Có thể chạy trên CI (GitHub Actions) với secrets, sau khi suite đã ổn định | Should |
| BR-AUTO-10 | Quy trình đủ rõ để người khác nối tiếp công việc cho module mới | Should |

## 6. Nguyên tắc nguồn sự thật (do tài liệu gốc đã cũ)

Thứ tự tin cậy khi có mâu thuẫn:

1. **Hành vi hệ thống TEST hiện tại**, quan sát bằng codegen/UI Mode và đã được tester xác nhận.
2. **Testcase Excel** (đã đánh dấu còn hiệu lực).
3. BRD/SRS gốc của SLooP – chỉ tham khảo, không dùng để quyết định đúng/sai.

Hệ quả:
- Khi script không khớp expected trong TC, **không tự đoán** và không tự sửa expected. Ghi vào danh sách "Cần xác nhận" để tester/BA quyết: TC cũ (cập nhật TC) hay hệ thống sai (log bug).
- Cột Note của TC có thể chứa thông tin đã cũ (ví dụ "test lại 26/06"). Chỉ dùng làm gợi ý.

## 7. Tiêu chí thành công

| Chỉ số | Mục tiêu đợt đầu (Partner) | Cách đo |
|---|---|---|
| Phủ TC UI Partner | ≥ 60% TC UI (≥ 59/98) có script chạy được; 100% TC còn lại được phân loại (Manual-only/Stale/Chờ dữ liệu) | Bảng truy vết |
| Độ ổn định | Script đã chuyển trạng thái "Done" pass 5/5 lần với `--repeat-each=5` | Kết quả chạy |
| Smoke | Bộ `@smoke` Partner + Login chạy < 5 phút | Report |
| Minh bạch | 100% TC FAIL/Stale có ghi chú lý do | Process log |
| Bảo mật | 0 mật khẩu trong Git; `.env` bị ignore | Kiểm tra repo |

Các mục tiêu số trên là giả định lập kế hoạch; sẽ chốt lại sau khi pilot cho số đo thật (xem plan, cổng G1).

## 8. Giả định và ràng buộc

**Giả định**
- Tài khoản Ops hiện có quyền Search/View/Create/Update Partner như TC mô tả.
- Có sẵn một số Partner trong TEST (ví dụ `P_2606_0004` được dùng trong TC) – cần xác nhận còn tồn tại.
- UI TEST ổn định trong thời gian pilot; dev hỗ trợ thêm `data-testid` khi được đề nghị.

**Ràng buộc**
- Hiện chỉ dùng tài khoản Ops; chưa có tài khoản Sale, Finance, Admin…
- Một môi trường TEST dùng chung → hạn chế chạy song song, tránh đụng dữ liệu.
- Chỉ Chromium. Công cụ: Playwright + TypeScript.
- Tên hiển thị trong TC Partner viết bằng tiếng Việt (tab "Thông tin chung", "Địa chỉ"…); giao diện thực tế có thể là tiếng Anh. Cần đối chiếu khi viết locator.

## 9. Rủi ro chính

| Rủi ro | Ảnh hưởng | Giảm thiểu |
|---|---|---|
| TC/tài liệu lỗi thời | Script sai hoặc fail oan | Bước triage từng TC trước khi code; nguyên tắc mục 6 |
| Chỉ có tài khoản Ops | Không chạy được phần lớn Inquiry (role Sale) | Làm Partner trước; Inquiry chỉ nhóm có OPS; xin tài khoản Sale sau |
| Không có `data-testid` | Locator dễ vỡ | Dùng role/label/`data-slot`; gom locator trong Page Object; đề nghị dev thêm testid |
| Dữ liệu TEST dùng chung bị đổi | Fail ngẫu nhiên | Dữ liệu tự tạo + timestamp; giới hạn worker; kiểm tra tiền điều kiện đầu test |
| TC có bug đã biết | Suite đỏ liên tục | Gắn `@bug` + `test.fail()`/`test.fixme` kèm lý do |
| Framework chưa ổn định | Mất thời gian sửa lỗi nền | Giai đoạn 0 bắt buộc, có cổng nghiệm thu G0 |
| Một người thực hiện | Chậm, rủi ro phụ thuộc | Process log + handoff đầy đủ |

## 10. Câu hỏi cần xác nhận

1. Phạm vi đợt đầu có đúng là **Partner + Inquiry (Inquiry có điều kiện)** và loại Lead/Tariff không?
2. Tài khoản Ops: username/role chính xác? Có thao tác Create/Update/Change Status Partner không? Có xem được Inquiry không?
3. Khi có Inquiry, có được dùng `sale01` (đã có trong cấu hình) cho nhóm Create/Search/Edit không, hay chờ?
4. File testcase Partner nào là bản chuẩn: `TestCase Partner.xlsx` hay `TestCases_PartnerSearch_ViewDetail.xlsx` (58 TC, chưa có Status, 23 TC mới)? File `Bản sao của TestCase Partner.xlsx` có thể bỏ qua không?
5. Ghi chú trong cột Note kiểu "Process Note đang là trường bắt buộc" là bug hay yêu cầu đã đổi?
6. Có thể nhờ dev thêm `data-testid` cho màn hình Partner không?

## 11. Phê duyệt

| Vai trò | Họ tên | Ngày | Ký |
|---|---|---|---|
| Chủ dự án | Trinh | | |
| Đại diện QA | | | |
