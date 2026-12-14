# 10. Đợt giao diện U.15 – phần A (Tổng quan, Màn & nhãn, tiến độ thu nhãn)

Ngày: 12/12/2026. Người yêu cầu: Trinh (Lead QA/QC). Kế hoạch gốc: `giam-sat-plan-giao-dien.md` của người giám sát (mục U.15.1–U.15.3). Phần B (U.15.4–U.15.6: menu trái "1. Thiết lập hệ thống", tách trang cấu hình, bỏ chữ kỹ thuật ở chế độ Người mới, test giao diện Playwright trên CI, cập nhật file 08) làm ở PR sau.

## 1. Vì sao làm

Trinh dùng Workbench thật trên máy và góp ý:

- "UI hiện đang khó sử dụng và không thấy được overview."
- "Không có chỗ nào cho check lại" nhãn đã thu, màn đã thêm.
- Thêm màn ở tab Test case nhưng không thấy hiển thị ở đâu.

Phần A trả lời ba ý này: một trang Tổng quan mở ra đầu tiên, một trang riêng để xem và sửa màn và nhãn, và thanh tiến độ khi thu nhãn.

## 2. Trang Tổng quan (U.15.1)

Mở Workbench là vào trang này (trước đây vào tab Kiểm tra máy).

| Phần | Nội dung |
|---|---|
| 6 ô số | Số module/submodule, số sẵn sàng, số cần xem hoặc phải sửa, tổng testcase, testcase tự động, lần chạy gần nhất |
| Việc nên làm tiếp | Tối đa 3 việc, xếp theo thứ tự: máy chưa có trình duyệt cho bộ chạy, chưa điền địa chỉ web hoặc tài khoản, submodule có lần chạy Fail, submodule cần xem. Bấm vào là mở đúng tab cần làm |
| Bảng Từng module | Mỗi module/submodule một dòng: chip nhãn màn hình (Đủ nhãn, Cần xem, Phải sửa, Chưa làm), "x/y màn có nhãn", số testcase, số tự động, lần chạy gần nhất (Pass/Fail và ngày). Dòng phụ ghi việc còn thiếu bằng câu thường, ví dụ "3 màn chưa có đường dẫn · Chưa có testcase" |
| Bộ lọc | "Chỉ module có testcase hoặc nhãn" và lọc theo trạng thái |

Bấm một dòng thì mở tab Test case ở đúng module đó.

Chip dùng chung một bộ màu và chữ ở mọi trang (`overview.ts`, `CHIP_LABEL`): xanh = Đủ / Sẵn sàng, vàng = Cần xem, đỏ = Phải sửa, xám = Chưa làm.

![Tổng quan 1280](hinh-u15/tong-quan-1280.png)

## 3. Trang Màn & nhãn (U.15.2)

Trang mới trên thanh tab, ngay sau Test case.

**Danh sách màn của submodule**: tên màn, đường dẫn, loại màn, số nhãn, trạng thái, lần thu gần nhất, số testcase đang dùng màn. Trạng thái có 5 giá trị:

| Trạng thái | Nghĩa |
|---|---|
| Đã thu | Có nhãn trong `labels.json` |
| Dự kiến | Có đường dẫn nhưng chưa thu nhãn |
| Thiếu đường dẫn | Chưa có đường dẫn, bộ thu chưa mở được |
| Đang thu | Đang chạy thu nhãn cho màn này |
| Lỗi | Lần thu gần nhất của màn này bị lỗi (kèm câu giải thích) |

**Xem nhãn**: bấm tên màn để xem bảng nhãn (nhãn, loại, vùng, số testcase dùng), có ô tìm. Sau một lần thu lại, khung "Khác lần thu trước" liệt kê nhãn mới và nhãn mất (đọc từ `results/labels-diff.json`).

**Thêm, sửa, xóa màn** (chế độ Nâng cao):

- Thêm màn: tên, đường dẫn, loại.
- Sửa: đổi đường dẫn, loại. Chỉ đổi tên được khi màn chưa có nhãn (nhãn gắn theo tên màn).
- Xóa: hiện cảnh báo "Màn này đang được N testcase dùng". Nếu có testcase dùng thì phải nhập PIN Lead. Xóa màn thì xóa luôn nhãn của màn trong `labels.json`, có bản sao lưu `.runner/labels.json.bak`.
- Đổi đường dẫn của màn đang có testcase dùng cũng cần PIN Lead.
- Ở chế độ Người mới: chỉ xem, có dòng nhắc "Thêm, sửa, xoá màn và thu nhãn do Lead QA làm ở chế độ Nâng cao".

Tab Test case không còn bảng danh mục màn cũ, chỉ giữ chip "Nhãn: x/y màn" kèm liên kết "Xem màn & nhãn".

![Màn & nhãn](hinh-u15/man-nhan-chi-tiet.png)

## 4. Tiến độ thu nhãn (U.15.3)

Bấm "Thu nhãn" ở trang Màn & nhãn:

- Thanh tiến độ "đã xong x/y màn", danh sách từng màn với trạng thái (chờ, đang thu, xong N nhãn, lỗi).
- Màn lỗi có câu dễ hiểu (`harvest-explain.ts`), ví dụ: hết phiên đăng nhập, đường dẫn sai (404), không có quyền (403), trang không tải kịp, máy chưa có trình duyệt. Log gốc nằm trong "Chi tiết log".
- Một màn lỗi không làm hỏng cả lần thu: bộ thu bắt lỗi từng màn, in "LỖI: …" và chỉ báo thất bại khi mọi màn đều lỗi.
- Trạng thái lưu ở `.runner/harvest-job.json`: tải lại trang vẫn thấy tiến độ. Nếu Workbench bị tắt giữa chừng, lần mở sau báo "Workbench đã tắt hoặc khởi động lại trong lúc thu nhãn…" thay vì treo ở "đang thu".
- Câu "phiên ops" cũ được thay bằng tên vai thật trong `project.json`.

## 5. Thay đổi mã

| File | Nội dung |
|---|---|
| `core/workbench/overview.ts` (mới) | Chip, việc còn thiếu từng submodule, việc nên làm tiếp, kiểm trình duyệt |
| `core/workbench/labels.ts` (mới) | Danh sách màn, nhãn kèm số TC dùng và khác biệt, ảnh hưởng khi xóa, lưu/xóa màn |
| `core/workbench/harvest-explain.ts` (mới) | Giải thích lỗi thu nhãn bằng câu thường |
| `core/workbench/ui-home.js` (mới) | Giao diện Tổng quan và Màn & nhãn (phục vụ ở `/workbench/home.js`) |
| `core/workbench/tc-module.ts` | Tiến độ thu nhãn theo màn, lưu trạng thái ra file, lần chạy gần nhất theo submodule |
| `core/workbench/results.ts` | `lastRunsByUnit()` |
| `core/workbench/mode.ts` | `verifyLeadPin()` |
| `core/workbench/api.ts` | `GET /api/qa/overview`, `GET units/:id/screens|labels|impact`, `PUT/DELETE units/:id/screen` (chỉ chế độ Nâng cao, trả 409 khi cần PIN) |
| `core/workbench/ui.ts`, `ui-tc.js` | Tab Tổng quan mặc định, trang Màn & nhãn, bỏ danh mục cũ ở tab Test case |
| `core/tools/harvest-labels.ts` | Bắt lỗi từng màn |

@qa/core lên 0.5.0. Không đổi gì trong `projects/fms/` (chỉ đọc cấu hình sẵn có).

## 6. Kiểm tra

| Mã | Nội dung | Kết quả |
|---|---|---|
| TC-WB-U15-01 | Tổng quan: việc còn thiếu, chip, tối đa 3 việc nên làm, xếp đúng thứ tự | Pass |
| TC-WB-U15-02 | Màn & nhãn: đủ cột, nhãn có số TC dùng và khác biệt, thêm/sửa/xóa, màn có TC dùng cần PIN, có bản sao lưu | Pass |
| TC-WB-U15-03 | Thu nhãn: tiến độ từng màn, câu lỗi dễ hiểu, giữ trạng thái qua khởi động lại | Pass |
| Unit toàn bộ (thư mục sạch, không `.env.test`, không `.auth`) | | Xem PR |
| `playwright --list` | 170 test, không đổi | |
| 63 TC tự động FMS, lint-qa, lint-modules, check-core | Không đổi | |
| Chạy tay trên trình duyệt 1280 và 1400, cả 2 chế độ | Tổng quan 37 dòng, không cuộn ngang ở 1280; Partner 53 nhãn; thêm rồi xóa màn "Inquiry Search" ở Sales › Inquiry thành công | Pass |

Nghiệm thu người dùng (Trinh dùng 15 phút, trả lời được 4/5 câu hỏi trong kế hoạch giám sát) làm sau phần B.

## 7. Còn lại cho phần B

- Menu trái theo nhóm "1. Thiết lập hệ thống" (1.1 Project … 1.7 Kiểm tra máy), 2 Testcase, 3 Suite & Plan, 4 Chạy & kết quả, 5 Nâng cao.
- Mẫu M1–M9 theo trang tham chiếu: số đếm trên menu, đầu trang chuẩn, tab con, tìm/lọc mọi bảng, khung "Lịch sử thay đổi gần nhất", chân menu ghi project/môi trường/chế độ, khung Lưu ý.
- Không trộn nhóm cấu hình trên một trang (N1), không chữ kỹ thuật ở chế độ Người mới có test chặn (N5).
- Test giao diện TC-WB-UI-* chạy trên CI, ảnh 1280/1400 cả hai chế độ, cập nhật file 08.

## 8. Sửa sau góp ý dùng thật (G-31, G-33, G-36, 13/12)

| Mã | Hiện tượng trên máy Trinh | Sửa |
|---|---|---|
| G-31 | Máy chưa có phiên đăng nhập (`.auth` trống), "Cập nhật nhãn" lỗi; Kiểm tra máy vẫn nói "lần chạy đầu sẽ tự đăng nhập" | Thu nhãn tự đăng nhập vai cần dùng **một lần** khi chưa có phiên hoặc phiên hết hạn (mở ứng dụng bị đưa về trang đăng nhập), rồi lưu phiên. Sai mật khẩu thì dừng, báo "Không đăng nhập được vai … Workbench không thử lại để tránh khóa tài khoản". Kiểm tra máy có nút **Đăng nhập và lưu phiên** ở dòng tài khoản, và câu tổng kết nói rõ vai nào chưa có phiên. |
| G-33 | Thu nhãn luôn chạy hết các màn của module | Mỗi dòng màn có ô tick, ô "chọn tất cả" ở đầu cột. Mặc định tick màn lỗi hoặc chưa có nhãn. Nút đổi thành "Thu nhãn N màn đã chọn", tắt khi chưa chọn màn nào. Chỉ màn đã chọn bị ghi lại nhãn. Tiến độ tính theo số màn đã chọn. |
| G-36 | (1) Tab Đồng bộ báo "Không kiểm tra được GitHub (mạng?)" ngay sau khi đẩy lên thành công. (2) Lấy bản mới nhưng Workbench cũ vẫn chạy, nên Đồng bộ bỏ sót file | (1) Lần xem nhanh sau thao tác ghi "Chưa hỏi lại GitHub… bấm Kiểm tra lại". Chỉ báo lỗi mạng khi thật sự thử lấy bản mới mà lỗi. (2) Workbench nhớ phiên bản lõi lúc mở. Nếu trên máy đã có bản khác thì hiện dải vàng "Có bản mới của Workbench… hãy đóng cửa sổ Workbench và mở lại". |

| G-37 | Sau Đồng bộ lên, máy bị kẹt ở nhánh wb/… (chị tưởng đã có bản mới nhất); "Lấy bản mới nhất" từ chối vì qa.js đổi ký tự xuống dòng | Tab Đồng bộ luôn có câu "Máy đang ở bản chính" hoặc "Máy đang ở bản gửi duyệt lúc 00:03 ngày 13/12, chưa về bản chính" (đã gộp thì nói rõ). "Lấy bản mới nhất": bản gửi duyệt đã được gộp (merge hoặc squash) thì đưa máy về bản chính; chưa gộp thì ở lại, giữ testcase và lấy thêm bản mới của main. File chỉ khác xuống dòng tự bỏ; file sửa thật thì báo tên file và cách bỏ bằng GitHub Desktop. |

Test: TC-WB-G37 dựng repo giả có máy Lead, đi đủ các bước: gửi duyệt, chưa gộp, gộp squash, file đổi xuống dòng và file sửa thật. TC-WB-G31 chạy bộ thu nhãn thật trên trang giả lập: chưa có phiên thì tự đăng nhập và thu được nhãn; phiên hết hạn thì đăng nhập lại; sai mật khẩu thì chỉ bấm đăng nhập 1 lần. TC-WB-G33 thu 1 trong 2 màn, kiểm màn còn lại giữ nguyên từng nhãn. TC-WB-G36 kiểm dải nhắc bản mới và câu ở tab Đồng bộ.

## 9. Phần B đã làm (PR B, @qa/core 0.7.0, 13/12)

**Menu và trang.** Menu trái theo nhóm "1. Thiết lập hệ thống" (1.1 Project, 1.2 Module & Submodule, 1.3 Màn & nhãn, 1.4 Môi trường & tài khoản, 1.5 Chế độ & PIN, 1.6 Đồng bộ GitHub, 1.7 Kiểm tra máy), 2 Testcase, 3 Suite & Plan, 4 Chạy & kết quả, 5 Nâng cao (chỉ hiện ở chế độ Nâng cao). Mỗi mục là một trang riêng, đầu trang cùng mã với menu. Số đếm trên menu (M1), lịch sử thay đổi trên từng trang cấu hình (M6, "chỗ check lại"), chân menu ghi project, môi trường, chế độ, người dùng (M9). Link sâu `/workbench#health` mở thẳng một trang.

**Design System v2.0.0** (file 12, bắt buộc). Toàn bộ màu, cỡ chữ, khoảng cách, bo góc, bóng nằm ở `core/workbench/styles.css` `:root`; mã giao diện chỉ dùng `var(--...)`. Thành phần theo §8: nút 34px (chính / phụ / nguy hiểm), ô nhập, bảng (tiêu đề chữ hoa, dòng ≥44px, ô số canh phải, ô trống "—", ô tìm), badge chấm + chữ, tab con có phím ←/→, toast góc trên-phải 3 giây, hộp xác nhận chuẩn (Esc, giữ focus, trả focus), tooltip, lịch sử thay đổi. Ngày giờ dd/MM/yyyy HH:mm. Năm mức màn hình: dưới 768px menu chuyển lên đầu trang, bảng cuộn ngang trong khung, trang không tràn.

**Thông báo.** Lưu, đổi, xóa thành công: toast tự ẩn (rê chuột vào thì giữ). Lỗi và cảnh báo: dòng đỏ / vàng tại chỗ, không tự ẩn. Ô tình trạng máy (1.7), kết quả đăng nhập (1.4, 1.7) và nhật ký đồng bộ (1.6) giữ tại chỗ vì người dùng cần đọc lại.

**G-38.** Màn có nhãn nhưng chưa có đường dẫn: badge vàng "Thiếu đường dẫn – bấm Sửa để nhập", ô tick khóa 🔒 kèm câu giải thích, Tổng quan đếm số màn thiếu đường dẫn.

**G-43.** Trang 1.7 ở chế độ Người mới không hiện tên nhánh hay lệnh git: "Máy đang ở bản chính / bản gửi duyệt / bản làm riêng", "Chặn gửi thẳng lên bản chính". Chi tiết kỹ thuật chỉ hiện ở Nâng cao. Test N5 chờ trang nạp xong mới quét, trên repo git thật.

**G-40 lịch sử.** Mỗi lần bấm Đăng nhập lại ghi "Bấm đăng nhập lại vai …", khi xong ghi "thành công, đã lưu phiên" hoặc "không thành công" kèm lý do dễ hiểu. Không ghi mật khẩu.

**Test (CI).** TC-WB-UI-10..21 chạy trình duyệt thật trên Workbench thật (dữ liệu từ bản chụp đóng băng):

| Mã | Kiểm |
|---|---|
| UI-10/11 | Menu, mỗi mục đúng một trang, đầu trang đúng mã, link sâu |
| UI-12 | Không chữ kỹ thuật ở chế độ Người mới |
| UI-13 | Lịch sử ghi ai / lúc nào / đổi gì, không có mật khẩu |
| UI-14 | Trang Module: thêm, đổi tên, đổi thứ tự, xóa module trống, cấu hình vẫn hợp lệ |
| UI-15 | Tab con Màn & nhãn, trang Project |
| UI-16 | Ảnh 1440 / 1280 / 992 / 768, hai chế độ (đặt WB_SHOTS) |
| UI-17 | Không mã màu ngoài `:root`, không confirm/alert/prompt, không toLocale |
| UI-18 | Phím Tab: mọi phần tử nhận focus có viền focus |
| UI-19 | Bấm Chạy suite → hộp xác nhận, Tab không thoát ra, Esc đóng, không chạy, focus về nút |
| UI-20 | Không tràn ngang ở 1440 / 1280 / 992 / 768 / 375 |
| UI-21 | `th scope=col`, nút biểu tượng có aria-label, trạng thái có chữ, ngày đúng định dạng |

Ảnh: `docs/automation-plan/hinh-u15b/`.
