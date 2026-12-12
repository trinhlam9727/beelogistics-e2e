# 11. Chuyển máy sang bản tách lõi và lấy bản mới về máy

Ngày 13/12/2026. Thuộc kế hoạch tách lõi (file 09), mục S.6 bộ cài dùng chung và S.7.3 hướng dẫn kéo bản mới. Viết cho người không quen Git: mọi bước làm trong **GitHub Desktop** và bấm đúp file `.bat`, không gõ lệnh.

## 1. Bản tách lõi đổi gì trên máy

- Từ 12/12, thư mục repo có `core/` (phần dùng chung) và `projects/fms/` (mọi thứ của FMS). Testcase, nhãn, suite, plan, kết quả, mật khẩu đều nằm trong `projects/fms/`.
- Các file mật khẩu (`config/.env.test`), phiên đăng nhập (`.auth`), PIN và chế độ (`.runner`), kết quả cũ (`results`) không có trên GitHub nên Git không tự chuyển. Bộ cài tự chuyển chúng vào `projects/fms/`, **sao lưu bản cũ** ra thư mục `<tên repo>-sao-luu-<ngày giờ>` nằm cạnh repo (ví dụ `D:\beelogistics-e2e-sao-luu-20261213-091500`), và **không bao giờ ghi đè** file đã có ở chỗ mới.
- Thư viện đổi cách cài (npm workspaces), nên sau khi lấy bản mới phải chạy lại `cai-dat.bat` một lần.

## 2. Biết máy đang ở bản nào

Trong GitHub Desktop, tab **Changes** hoặc mở thư mục repo bằng File Explorer:

| Thấy gì | Máy đang ở |
|---|---|
| Có thư mục `projects` và `core` | Bản mới (tách lõi). Làm mục 3 |
| Không có `projects`, có `config`, `specs`, `workbench` ở ngay thư mục repo | Bản cũ. Làm mục 4 |

Máy Trinh (DESKTOP-JREP4QD, `D:\beelogistics-e2e`) ngày 12/12 23:49 đã ở **bản mới**, nhánh `main`, có 3 thay đổi chưa đưa lên: `projects/fms/config/harvest.json`, `projects/fms/config/modules.json`, file Excel Inquiry mới trong `projects/fms/specs/modules/`.

## 3. Máy đã ở bản mới: lấy bản mới nhất mà không mất nhãn đang thu

Làm lần lượt, không bỏ bước.

1. **Đóng Workbench**: đóng cửa sổ đen "QA Workbench" trên thanh tác vụ. Mở Task Manager (Ctrl+Shift+Esc), nếu còn dòng "Node.js JavaScript Runtime" thì chọn và bấm **End task**.
2. **Đưa nhãn đang thu lên một nhánh riêng** (để không bao giờ mất, và Lead xem được):
   1. GitHub Desktop, tab **Changes**: kiểm danh sách bên trái chỉ có file trong `projects/fms/` (nhãn, modules, testcase). Có file khác thì dừng, chụp màn hình gửi Lead QA.
   2. Bấm nút **Current branch** ở thanh trên → **New branch**. Đặt tên `wb/trinh-nhan-1312` → **Create branch**. Nếu hỏi về thay đổi đang có, chọn **Bring my changes to wb/trinh-nhan-1312**.
   3. Ô **Summary** (góc dưới bên trái) gõ `Nhãn và testcase thu trên máy Trinh 13/12` → bấm **Commit to wb/trinh-nhan-1312**.
   4. Bấm **Publish branch** ở thanh trên. Đợi chữ đổi thành "Fetch origin".
3. **Lấy bản mới của main vào nhánh này**: menu **Branch** → **Update from main**. Thông báo "merge conflict" thì bấm **Abort merge**, dừng, gửi tên nhánh cho Lead QA (Lead chuyển giúp, nhãn vẫn an toàn trên GitHub).
4. **Cài lại thư viện**: bấm đúp `cai-dat.bat` trong thư mục repo. Bộ cài tự kiểm Workbench còn mở không (còn thì chờ bạn đóng), cài thư viện, chuyển file cũ (có sao lưu). Bước nào lỗi là dừng hẳn và nói cách xử lý.
   - Cửa sổ nào hỏi `Need to install ... Ok to proceed? (y)` thì gõ **n**, không gõ y.
5. **Kiểm máy**: bấm đúp `chuyen-may-tach-loi.bat`. Cửa sổ in "KIỂM MÁY (chưa đổi gì)". Đọc dòng 4 "File cục bộ ... sẽ chuyển": nếu ghi "không có" thì đã xong. Nếu còn file, gõ `CO` khi được hỏi để sao lưu và chuyển nốt.
6. **Mở Workbench**: bấm đúp `mo-workbench.bat`. Vào **Kiểm tra máy**:
   - Các dòng Node.js, Thư viện, Chromium, File `.env`, Tài khoản phải xanh.
   - Dòng **File kiểu cũ ở gốc repo** phải xanh "Không còn". Vàng thì làm theo câu hướng dẫn trên dòng đó.
   - Vào **Màn & nhãn**: số nhãn các màn đã thu (ví dụ Inquiry) phải còn như trước.
7. **Tạo Pull Request cho nhãn**: GitHub Desktop → **Create Pull Request** (nút xanh hiện sau khi Publish). Lead QA xem rồi merge.

Sau khi PR nhãn được merge: GitHub Desktop → **Current branch** → chọn `main` → **Fetch origin** → **Pull origin**.

## 4. Máy còn ở bản cũ: dùng công cụ chuyển máy

Công cụ chỉ cần Node.js, chạy được trên bản cũ.

1. Lấy 2 file công cụ (máy bản cũ chưa có): trên trang GitHub của repo, mở lần lượt `chuyen-may-tach-loi.bat` và `scripts/chuyen-may-tach-loi.js`, bấm nút **Download raw file**, lưu vào đúng chỗ trong thư mục repo (`.bat` ở thư mục repo, `.js` trong `scripts\`). Hoặc nhờ Lead gửi 2 file.
2. Đóng Workbench (như mục 3 bước 1).
3. Bấm đúp `chuyen-may-tach-loi.bat`. Lần đầu **chỉ kiểm, không đổi gì**. Cửa sổ liệt kê:
   - 1) nhãn/testcase đang sửa chưa đồng bộ, kèm chỗ mới của từng file;
   - 2) file máy tự sửa (package-lock.json) sẽ sao lưu rồi bỏ;
   - 3) file code bị sửa: nếu có thì **CHẶN**, gửi danh sách cho Lead QA;
   - 4) file mật khẩu, phiên đăng nhập, PIN, kết quả sẽ chuyển.
4. Đọc "KẾT LUẬN". Nếu "chuyển được", gõ `CO` rồi Enter. Công cụ làm:
   1. sao lưu mục 1, 2, 4 ra thư mục `-sao-luu-<giờ>` cạnh repo và giữ nhánh `sao-luu/...` trỏ bản cũ;
   2. lưu mục 1 vào nhánh `wb/<tên máy>-truoc-tach-loi-<giờ>` và đẩy lên GitHub (đi qua chặn đẩy main của máy, không bao giờ đẩy main);
   3. lấy main mới, áp lại mục 1 vào `projects/fms/` trên nhánh `wb/<tên máy>-tach-loi-<giờ>`, đẩy lên;
   4. `npm ci`, chuyển file mục 4.
   Nếu thay đổi của máy trùng với thay đổi mới trên main, công cụ dừng, đưa máy về nhánh có thay đổi của bạn, không mất gì. Gửi tên nhánh cho Lead QA.
5. Làm tiếp mục 3 bước 6 và 7.

## 5. Quay lại bản cũ nếu có lỗi

- **Đã chạy công cụ chuyển máy (mục 4):** bấm đúp `chuyen-may-tach-loi.bat`, gõ `QL` rồi Enter (dùng bản sao lưu gần nhất), rồi gõ `CO`. Máy về đúng commit, đúng nhánh và đúng các file đang sửa như lúc sao lưu, rồi cài lại thư viện.
- **Làm theo GitHub Desktop (mục 3):** nhãn đã nằm trên nhánh `wb/trinh-nhan-1312` trên GitHub nên không mất. Muốn về bản trước khi "Update from main": tab **History**, chuột phải commit "Nhãn và testcase thu trên máy Trinh 13/12" → **Create branch from commit**, đặt tên `wb/trinh-quay-lai`, rồi chạy lại `cai-dat.bat`.
- **Mật khẩu, phiên đăng nhập, PIN:** bản cũ nằm trong thư mục `-sao-luu-<giờ>` cạnh repo. Chép lại vào chỗ cũ nếu cần. Không gửi thư mục sao lưu cho ai.

## 6. Lead: chuyển một nhánh nhãn bố cục cũ sang projects/fms

Khi máy người dùng đẩy lên nhánh `wb/...` còn ở bố cục cũ (file trong `config/`, `specs/` ở gốc):

```bash
git fetch origin
node scripts/chuyen-may-tach-loi.js --chuyen-nhanh wb/<tên nhánh>      # tạo nhánh wb/<tên nhánh>-projects-fms từ origin/main
git diff --stat origin/main...HEAD                                       # chỉ được có file trong projects/fms/
git push -u origin HEAD
```

Git tự nhận file đã đổi chỗ (kể cả file Excel mới thêm vào thư mục cũ); file nào còn ở chỗ cũ thì công cụ chuyển vào `projects/fms/`. Trùng nội dung thì dừng và nêu tên file.

## 7. Bộ cài dùng chung

| File | Việc | Ghi chú |
|---|---|---|
| `cai-dat.bat [project]` | Cài thư viện, Chromium, bật chặn đẩy main, chuyển file cũ, tạo `.env.test` từ mẫu nếu chưa có | Mặc định `fms`. Kiểm máy bận trước; bước nào lỗi là dừng; không dùng `npx` |
| `mo-workbench.bat [project]` | Mở Workbench của project | Thiếu thư viện bản mới thì bảo chạy cai-dat; đang mở thì chỉ mở trình duyệt; chuyển file cũ có sao lưu trước khi mở |
| `chuyen-may-tach-loi.bat` | Kiểm/chuyển máy bản cũ sang bản mới; `--quay-lai` | Mặc định chỉ kiểm |
| `scripts/run-nightly.ps1 -Project <tên>` | Chạy hồi quy ban đêm | Mặc định `fms`; npm ci lỗi thì dừng |
| `scripts/kiem-may-ban.js` | Báo Workbench/lượt chạy còn mở | Dùng trong cai-dat và mo-workbench |

## 8. Bằng chứng kiểm (PR A, 13/12)

| Kiểm | Kết quả |
|---|---|
| TC-MIG-01 chỉ kiểm: giả lập máy bản PR 39 có 3 file chưa commit (labels.json, modules.json sửa; Inquiry.xlsx mới) + .env.test/.auth/.runner | Không đổi gì (so status git, HEAD, nội dung); báo đúng 3 file và chỗ mới |
| TC-MIG-02 chạy thật | Nhánh `wb/...-tach-loi-...`; 3 file ở `projects/fms/` đúng từng byte; thay đổi mới của main còn; mật khẩu chuyển vào project, không vào git; sao lưu đủ; main trên "GitHub" không đổi; hook chặn đẩy main vẫn bật |
| TC-MIG-03 trùng với main | Dừng mã 4, máy về nhánh có thay đổi, không kẹt giữa gộp, không mất file |
| TC-MIG-04 quay lại | Về đúng commit, nhánh, 3 file đang sửa và mật khẩu |
| TC-MIG-05 máy đã ở bản mới (như máy Trinh) | Không commit, không pull, không đẩy; 3 file giữ nguyên; chỉ chuyển file cục bộ sót lại có sao lưu |
| TC-MIG-06 Lead chuyển nhánh wb/ bố cục cũ | Thay đổi so với main chỉ còn 3 file trong `projects/fms/` |
| TC-MIG-07 có file code bị sửa | Chỉ kiểm và chạy thật đều chặn, không đổi gì |
| TC-CORE-S12 migrate-layout | `--dry-run` không đổi gì; `--backup` chỉ sao lưu mục thật sự chuyển; không ghi đè chỗ mới; chạy lại không sinh thư mục sao lưu mới |
| TC-CORE-S13 Kiểm tra máy | Báo "File kiểu cũ ở gốc repo" / "bị trùng" / xanh khi sạch |
| TC-BAT-01..06 | Mọi bước npm/tsx/playwright/migrate có kiểm lỗi; không `npx`; thứ tự kiểm bận → npm ci → kiểm đủ thư viện → chuyển file → chỉ tạo .env khi chưa có; không lỗi biến trong khối ( ); không gắn cứng `projects\fms`; phát hiện cổng 3000 và khoá lượt chạy |
| run-nightly.ps1 | Chạy thật bằng PowerShell 7 trên Linux với TEST không vào được: chuyển file cũ có sao lưu, ghi ENVIRONMENT_ERROR, dựng dashboard |

Chưa kiểm được trên cloud: chạy `.bat` thật trên Windows (cần máy Trinh, bước S.7.5).
