# Thiết kế runner động – chạy testcase từ Excel

Bản nháp 0.1 – 2026-11-21. **Chưa có code.** Mục tiêu: QA thêm hoặc sửa TC trong Excel (theo `docs/handbook-viet-testcase.md`) thì chạy được ngay, không phải viết hay sửa code.

## 1. Nguyên tắc để runner "động"

| # | Nguyên tắc | Hệ quả |
|---|---|---|
| 1 | **Dữ liệu điều khiển, không code theo TC** | Một file spec duy nhất đọc Excel và tạo một test cho mỗi TC lúc chạy. Không có file spec riêng từng TC |
| 2 | **Keyword là plugin** | Mỗi keyword là một module nhỏ trong thư mục `keywords/`: cú pháp + hàm chạy. Thêm keyword = thêm một file, parser tự nhận |
| 3 | **Nguồn sự thật duy nhất cho tài liệu** | Sheet Keywords và bảng keyword trong handbook sinh tự động từ danh sách plugin, không tự viết tay, nên không lệch với code |
| 4 | **Tìm phần tử theo nhãn, không theo từng màn hình** | Một bộ resolver chung: role + tên → label → placeholder → text, giới hạn theo `[trong vùng]`. Không viết Page Object cho từng màn hình |
| 5 | **Ngoại lệ nằm ở cấu hình** | Phần tử khó (dropdown Status không gắn nhãn, nút trang không có tên, ô lọc nhanh) khai báo trong `config/overrides.yaml`, không sửa code |
| 6 | **Widget dùng chung, viết một lần** | Adapter cho Select, Table, Tabs, Menu/Popover, Pagination, Dialog. Mọi màn hình có widget này đều dùng lại |
| 7 | **Màn hình khai báo bằng cấu hình** | `config/screens.yaml`: `Partner Search` → menu `Partner Management › Partner Search`, URL `/partner-management`. `Mở: <tên>` chạy với mọi màn hình đã khai báo |
| 8 | **Kiểm tra trước khi chạy (lint)** | Đọc cả file, báo dòng sai keyword, nhãn không tồn tại, giá trị thiếu, kèm số dòng. QA sửa trước khi chạy |
| 9 | **Điều khiển bằng thẻ trong Note** | `[Auto: Yes/No]`, `[Serial: nhóm]`, `[Depends: TC-…]` được runner đọc để lọc, xếp thứ tự, chạy tuần tự. Không thêm cột |
| 10 | **Giá trị động bằng token** | `{rand}`, `{today}`, `{env.OPS_USER}`, `{AUTO_ts}`: runner thay lúc chạy. Dữ liệu cố định để literal |

## 2. Luồng chạy

```
Excel ──parse──> danh sách bước (JSON trung gian) ──lint──> báo lỗi cho QA
                          │
                          └─> tc.spec.ts (một file): với mỗi TC có [Auto: Yes]
                                 test('<TC ID> <Summary>', tags từ Priority/Function)
                                    với mỗi bước: test.step('<dòng gốc trong Excel>')
                                       registry.tìm keyword ──> resolver + adapter ──> Playwright
```

- Tên test = mã TC (giữ nguyên quy ước dự án), tên bước = dòng gốc, nên báo cáo đọc được như Excel.
- Lọc bằng `--grep`: `--grep TC-PRS-FV`, `--grep @P1`, `--grep Partner Search`.
- `TC_FILE=<đường dẫn>` chỉ file Excel cần chạy; Excel đổi là lần chạy sau đã nhận.

## 3. Bố cục thư mục (khớp cấu trúc repo hiện có)

```
runner/
  parser/            excel.ts (đọc sheet TC-*, bỏ sheet khác), steps.ts (tách "Keyword: nội dung")
  keywords/          mo.ts, nhap.ts, chon.ts, chon-dong.ts, bam.ts, kiem-tra-co.ts, kiem-tra-bang.ts, ...
  resolver/          chiến lược tìm phần tử, xử lý trùng nhãn, đọc overrides
  adapters/          select.ts, table.ts, tabs.ts, menu.ts, pagination.ts, dialog.ts
  lint.ts            kiểm tra cú pháp, dry-run
  docs-gen.ts        sinh sheet Keywords / bảng handbook
config/
  screens.yaml       tên màn hình → menu, URL, mốc đã tải xong
  overrides.yaml     nhãn → locator cho phần tử khó, theo màn hình
tests/
  tc.spec.ts         spec động duy nhất
```

## 4. Resolver: tìm phần tử theo nhãn

Mỗi bước có cấu trúc `Hành động | Component | Tên | Dữ liệu` (xem handbook mục 3). **Loại component do QA khai báo**, nên runner không phải đoán loại phần tử, chỉ tìm theo nhãn trong đúng loại đó. Đây là dạng bảng keyword-driven kinh điển (hành động, thành phần, dữ liệu).

Bảng ánh xạ component → cách tìm (nằm trong `resolver/`, mở rộng bằng cấu hình):

| Component | Cách tìm |
|---|---|
| input text, textarea | `getByRole('textbox', { name })` rồi `getByLabel` |
| input number | `getByRole('spinbutton', { name })` rồi `getByLabel` |
| dropdown | `getByRole('combobox', { name })` rồi nhãn gắn bằng `override` khi nhãn không liên kết với ô |
| checkbox | `getByRole('checkbox', { name })`; `Select row` + `dòng <cột> = <giá trị>` chọn theo dòng của bảng |
| nút, link, tab, tab con, menu item | `getByRole('button' \| 'link' \| 'tab' \| 'menuitem', { name })` |
| bảng, cột, trường | adapter Table (dòng, cột theo tên tiêu đề) |

Thứ tự thử (dừng ở lần đầu cho đúng một phần tử):
1. Override trong `overrides.yaml` (nếu có cho nhãn và màn hình đó).
2. Cách tìm theo component ở bảng trên.
3. `getByLabel` → `getByPlaceholder` → `getByText` (khớp chính xác) nếu cách trên không ra.
4. Giới hạn trong `trong <vùng>` nếu có.

Nếu không tìm thấy hoặc **tìm thấy nhiều hơn một**, **dừng và báo** (nhãn, màn hình, danh sách ứng viên). Không đoán phần tử.

## 5. Mức "động" thực tế và giới hạn

| Việc | Cần sửa code? |
|---|---|
| Thêm TC mới dùng keyword và nhãn đã có | Không |
| Đổi dữ liệu, thứ tự bước, thêm bước | Không |
| Màn hình mới, widget thông thường | Chỉ thêm vào `screens.yaml` |
| Phần tử không có nhãn truy cập, nhãn trùng | Thêm một dòng vào `overrides.yaml` |
| Thao tác mới chưa có keyword | Thêm một file keyword nhỏ |
| Widget lạ (kéo thả, trình chọn ngày, upload) | Thêm một adapter |
| Kiểm tra phức tạp (so sánh nhiều màn hình, tính toán, API/DB) | Có, viết test code riêng |

Dự kiến phần lớn TC giao diện chạy không cần sửa code; con số thật chỉ biết sau khi chạy thử trên Partner. Những điểm làm runner kém "động": nhãn UI đổi, nhãn trùng, widget tùy biến, thời gian chờ không ổn định. Đó là lý do runner báo lỗi rõ thay vì tự đoán.

## 6. Việc cần sửa ở Constitution

- **Nguyên tắc 7** ("locator chỉ nằm trong `pages/`"): đổi thành "locator nằm trong `runner/resolver` và `config/overrides.yaml`".
- **Nguyên tắc 4** ("một TC – một test"): giữ nguyên, thực hiện bằng test sinh động.
- **Nguyên tắc 9** (không `waitForTimeout`) và **8** (dữ liệu `AUTO_`): áp dụng cho runner.

## 7. Kế hoạch từng bước

| Bước | Nội dung | Kết quả kiểm chứng |
|---|---|---|
| 0 | Giai đoạn 0 sửa nền (config, `.gitignore`, `auth.setup` chọn ENG, `.env`) | `typecheck` sạch, đăng nhập Ops, ngôn ngữ ENG |
| 1 | Runner tối thiểu: parser, `Mở`, `Nhập`, `Bấm`, `Kiểm tra có`, `Kiểm tra bảng`, resolver, `tc.spec.ts` | Chạy được BV-003, BV-005, BV-004 (3 TC tìm không có kết quả) |
| 2 | Các keyword còn lại và adapter Table, Select, Tabs, Pagination | Chạy được cả nhóm FV, BV, UI-001..005 |
| 3 | `lint.ts`, `overrides.yaml`, `screens.yaml`, `docs-gen.ts` | QA nhận danh sách dòng sai; sheet Keywords sinh tự động |
| 4 | Thẻ `[Serial]`, `[Depends]`, token; chạy Change Status (sau khi có 3 Partner `AUTO_CS_*` và trả lời CL-01..CL-10) | CS-001..003 và CS-006..008 chạy tuần tự, khôi phục Active |
| 5 | Đo: số TC chạy không sửa code, số TC cần override/keyword mới | Số liệu thật thay cho ước lượng |

## 8. Chưa quyết định

- Ngôn ngữ cấu hình: YAML hay JSON.
- Có ghi kết quả chạy ngược vào cột Status của Excel không (đề xuất: không, kết quả nằm ở báo cáo; Status vẫn là kết quả chạy tay).
- Cách runner xác định "trang đã tải xong" cho từng màn hình (mốc trong `screens.yaml`).

## 9. Tận dụng bộ KDT cũ (Python + Selenium, 2026-11-21)

Nguồn: `KDT_all_files.zip`, `KDT_chat_export_full.md`. Bộ cũ dùng Python, Selenium, openpyxl; Excel một bước một dòng (`# | TC ID | Mô tả | Keyword | Locator | Value | Value 2 | Expected | Status`); 53 keyword; luồng cao cấp "một dòng một TC" với tham số `Nhãn=giá trị`.

| Từ bộ KDT cũ | Dùng lại thế nào |
|---|---|
| Từ điển 53 keyword | Làm danh sách đối chiếu khi thêm keyword mới (press_key, hover, upload_file, scroll, take_screenshot, store_text, đọc dữ liệu từ sheet) |
| Luồng một dòng một TC, tham số `Nhãn=giá trị` | Đúng ý `config/flows.json` và dạng `Khóa = giá trị` của dự án này, xác nhận hướng thiết kế |
| Tìm phần tử theo nhãn (label, placeholder, aria-label) | Đúng ý resolver theo nhãn (mục 4) |
| Hiểu biết shadcn: dropdown là `button[role=combobox]`, checkbox là `button[role=checkbox][aria-checked]` | Adapter Select và checkbox phải xử lý cả hai kiểu. Màn Partner Search dùng `<input role=combobox>` kiểu base-ui, Tariff dùng `<button role=combobox>` |
| Thanh tab màn hình đã mở: sau đóng tab thì click menu bị lỗi do hoạt ảnh | Keyword `Mở | màn hình` cần chờ tab cũ biến mất (`toBeHidden`) trước khi bấm menu |
| Chọn ngôn ngữ ở trang đăng nhập trước khi bấm Login | Khớp phát hiện của dự án: `auth.setup` phải chọn ENG |
| Kết quả ghi ra **bản sao** (`_result_<time>.xlsx` tô màu PASS/FAIL/SKIP), báo cáo markdown, ảnh chụp khi lỗi, `--tc`, `--stop-on-fail`, `--var`, `--env` | Dùng cho báo cáo của runner; không ghi vào file Excel gốc của QA |
| Danh sách lỗi đã gặp (header lệch, ô có dấu phẩy, thứ tự cột) | Đọc cột theo tên tiêu đề, không theo vị trí cứng |
| `Tariff_Search_KDT_v2.xlsx` (212 bước, TC-TAR-SR-0000..) | Tài sản test cho module Tariff về sau (hiện Tariff chưa ưu tiên) |

Không dùng lại: runner Python/Selenium (Selenium không tự chờ nên bộ cũ phải rải `wait` và retry; Playwright đã có sẵn trong dự án), bố cục Excel một bước một dòng (khác file TC 17 cột của QA).

Có thể thêm sau: đọc được cả dạng bước-một-dòng của bộ cũ (adapter đọc), để chạy lại 212 bước Tariff mà không viết lại.

**Rủi ro bảo mật:** 5 file Excel trong bộ KDT cũ chứa mật khẩu dạng chữ thường của tài khoản thật. Cần xóa khỏi file, đổi mật khẩu, và dùng biến môi trường.
