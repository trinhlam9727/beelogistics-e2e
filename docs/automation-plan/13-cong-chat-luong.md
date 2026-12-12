# 13. Cổng chất lượng Q-GATE và Definition of Done cho mọi PR

Ngày: 13/12/2026. Người giao: giám sát ("Giám sát hoàn thành bộ automation"). PR: 56.

## 1. Vì sao có Q-GATE

Các lỗi G-28, G-32, G-37, G-39, G-41, G-42 và lỗi CI của PR 54 lọt qua review và CI vì cùng một gốc:

1. Unit test gọi thẳng hàm, không đi đường người dùng thật (bấm nút → API → tiến trình con → git/trình duyệt).
2. CI chỉ chạy trên Ubuntu, trong khi máy QA là Windows (xuống dòng CRLF, `\` trong đường dẫn, `.bat`, khóa file).
3. Test đọc dữ liệu thật của project, nên QA thêm dữ liệu là CI đỏ (G-39).

Q-GATE sửa cả ba: test hành trình chạy Workbench thật, có job Windows, và kiểm dữ liệu sau khi QA thay đổi.

## 2. Q-GATE gồm những gì

| Phần | Ở đâu | Chạy trên |
| --- | --- | --- |
| Hành trình demo J1–J13 | `tests-journey/demo.journey.ts` | Ubuntu, Windows |
| Hành trình FMS F1–F5 | `tests-journey/fms.journey.ts` | Ubuntu, Windows |
| Hành trình project mới D1–D10 (S.6.3–S.6.4, tiêu chí (a)) | `tests-journey/demo-project.journey.ts` | Ubuntu, Windows |
| "Máy QA giả" (remote git trần, clone có hook chặn main, Workbench thật) | `tests-journey/world.ts` | dùng chung |
| Cài và mở như QA bấm đúp | `cai-dat.bat demo /ci`, `mo-workbench.bat demo /ci`, `mo-workbench.bat fms /ci` (`scripts/kiem-workbench.js`) | Windows |
| typecheck, check-core, unit, test:imports, lint-modules, lint-qa | `.github/workflows/playwright.yml` | Ubuntu, Windows |
| Cây làm việc sạch sau khi chạy (G-35) | bước cuối của job windows | Windows |

Chạy trên máy: `npm run test:journey` (cần Chromium của Playwright). Thêm `QGATE_KEEP=1` để giữ thư mục máy giả và xem lại.

### 2.1 Hành trình demo (mỗi bước bấm đúng nút người dùng bấm)

| Bước | Người dùng làm | Kiểm |
| --- | --- | --- |
| J1 | Mở Workbench | Tổng quan có module Customer |
| J2 | Kiểm tra máy: điền tài khoản ở khung Tài khoản, Lưu (không điền địa chỉ) | Mục file môi trường không đỏ vì project.json đã có địa chỉ |
| J3 | "Đăng nhập và lưu phiên", sai mật khẩu | Câu lỗi còn hiện sau Kiểm tra lại (G-41), dòng vai đỏ, không có phiên |
| J4 | Sửa mật khẩu, đăng nhập lại | Lưu phiên, dòng vai xanh, có nút "Đăng nhập lại" (G-40) |
| J5 | Lead đặt PIN, bật Nâng cao bằng PIN | Giao diện sang Nâng cao |
| J6 | Màn & nhãn: thêm màn với đường dẫn gõ sai, bấm Sửa đổi đúng | Bảng hiện đường dẫn mới |
| J7 | Thu nhãn 1 màn đã chọn | Chỉ màn đó có nhãn mới, màn khác không bị thu lại |
| J8 | Viết 1 testcase bằng câu, Kiểm tra các bước, Lưu | Có mã TC mới trong Excel |
| J9 | Tạo suite module Customer | Đủ 3 testcase |
| J10 | Chạy suite | Đạt 3/3, bảng kết quả có TC vừa viết |
| J10b | (G-39) CI chạy lint-modules, lint-qa trên dữ liệu máy vừa đổi | Xanh |
| J11 | Đồng bộ lên | Nhánh `wb/` trên remote; main không đổi; không lên .env, .auth, .runner |
| J12 | Lead gộp nhánh (như bấm Merge trên GitHub) | main có thay đổi |
| J13 | Lấy bản mới nhất | Máy về main đúng bằng remote; còn tài khoản, phiên, PIN, nhãn đã thu; git sạch |

### 2.2 Hành trình FMS (project.json FMS thật, trang đăng nhập giả lập `projects/fms/tools/mock-login.js`)

| Bước | Kiểm |
| --- | --- |
| F1 | Máy chỉ có tài khoản, không có BASE_URL: Kiểm tra máy không đỏ |
| F2 | G-42: đăng nhập vai Operation với `login.path` "/login" tương đối, sai mật khẩu: báo sai đăng nhập (không phải "invalid URL"), câu báo còn sau Kiểm tra lại |
| F3 | Sửa mật khẩu ở Workbench rồi đăng nhập lại: chọn ENG, Login, Dashboard, có phiên |
| F4 | G-39: dữ liệu FMS thật trong bố cục máy QA qua lint-modules, lint-qa |
| F5 | Máy bản cũ còn `labels.harvested.json` trong git, đã thu nhãn; Lead bỏ file khỏi git; Lấy bản mới nhất vẫn được và giữ nhãn |

## 3. Lỗi thật Q-GATE đã tìm ra (sửa trong PR 56, @qa/core 0.6.4)

1. Sửa mật khẩu ở khung Tài khoản rồi bấm Đăng nhập (hoặc Chạy) vẫn dùng mật khẩu cũ tới khi mở lại Workbench (`core/env-file.ts`).
2. Project.json có địa chỉ mà Kiểm tra máy vẫn đỏ "Thiếu BASE_URL", Tổng quan báo "Chưa điền địa chỉ web".
3. "Kiểm tra thấy chữ" lỗi khi chữ có ở 2 chỗ (menu và tiêu đề).
4. Thu nhãn xong thì "Lấy bản mới nhất" bị chặn vì `config/labels.harvested.json` nằm trong git.
5. check-core báo đường dẫn bằng `\` trên Windows (TC-CORE-S10 chỉ đỏ trên Windows).

Gợi ý cho giao diện (builder): ô trong khung Tài khoản chưa gắn nhãn với ô (thiếu `for`/`id`, test đang dùng `data-key`); dòng bước testcase chưa có `data-testid`; gõ Tóm tắt ngay sau "+ Testcase mới" có lúc bị xóa (form mở xong sau); bấm "Kiểm tra lại" khi lần kiểm tự chạy chưa xong thì bảng Kiểm tra máy ra 2 lần dòng.

## 4. Definition of Done cho mọi PR

Một PR chỉ được báo "sẵn sàng gộp" khi đủ cả 6 điều:

1. **Tính năng mới có bước Q-GATE.** Nút hoặc màn mới mà người dùng bấm thì phải có bước trong `tests-journey/` bấm đúng nút đó và kiểm kết quả người dùng thấy (chữ trên trang, file, git). Tính năng đăng nhập, đồng bộ, cài đặt, chạy suite thì bắt buộc. Unit test là phần thêm, không thay được bước này.
2. **CI xanh trên cả Ubuntu và Windows**, trên commit gộp với main mới nhất, `mergeable=true`.
3. **Báo số test bị bỏ qua và lý do.** Test trình duyệt không được bỏ qua trên CI (`CI=true` mà thiếu Chromium là đỏ).
4. **Không phụ thuộc con số của dữ liệu thật.** Test lõi dùng bản chụp `core/workbench/fixtures/fms-snapshot/`; dữ liệu thật chỉ kiểm hợp lệ (lint).
5. **Giám sát làm lại được.** Mô tả PR ghi lệnh để chạy lại và kết quả mong đợi; giám sát chạy và thấy cùng kết quả.
6. **Lõi đổi thì tăng version và có dòng CHANGELOG**, ghi "Chưa phát hành" tới khi gộp lần cuối; không có chữ riêng của project trong `core/` (check-core).

Chỉ giám sát báo Trinh gộp PR.

## 5. Việc của Trinh

Thêm job `windows` vào danh sách check bắt buộc của nhánh main (Settings › Branches › main › Require status checks: `typecheck` và `windows`). Giám sát sẽ nhắc khi PR 56 xanh.
