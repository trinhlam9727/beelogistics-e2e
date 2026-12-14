# Nhật ký thay đổi của @qa/core

Mỗi lần sửa mã trong `core/` thì tăng số phiên bản trong `core/package.json` và ghi một dòng ở đây. CI sẽ nhắc khi quên (S.4.2).

## 0.8.3 – 14/12/2026 (chưa phát hành, G-48)
- G-48 (Trung bình): TC-WB-UI-21 đỏ trên Windows ở main c49fac8. Trang 1.2 có 4 nút ↑/↓ lúc kiểm chưa có aria-label, chỉ có title.
  - Nguyên nhân: aria-label của nút chỉ có biểu tượng và `scope=col` của tiêu đề cột được gắn ở lượt vẽ sau (MutationObserver → requestAnimationFrame → `a11yButtons`/`prepTables`). Máy chậm đọc trang trước khi các thuộc tính này kịp gắn.
- Sửa tận gốc: thuộc tính gắn ngay lúc tạo phần tử.
  - `el('button', '<biểu tượng>')` tự có aria-label lấy từ `ICON_LABEL` (đã chuyển từ ui-setup.js sang ui.ts). Biểu tượng lạ thì ghi "Thao tác".
  - `el('th', …)` tự có `scope="col"`.
  - Hàm mới `iconButton(icon, nhãn, class)` gắn aria-label và tooltip cùng lúc. Dùng cho nút ↑/↓ ở trang 1.2, các nút ↑ ↓ ⧉ ✕ của bước testcase và bảng bước keyword.
  - `a11yButtons`/`prepTables` giữ lại làm lưới an toàn cho nút và bảng có sẵn trong HTML (gắn ngay lúc nạp trang).
- Rà các chỗ khác gắn thuộc tính ở lượt sau:
  - `a11yButtons` (aria-label nút biểu tượng): đã thay bằng gắn lúc tạo.
  - `prepTables`: `scope=col` đã gắn lúc tạo. Còn lại khung cuộn bảng (`tbl-wrap`) và canh phải cột số vẫn làm ở lượt sau, nhưng chỉ ảnh hưởng hiển thị, không ảnh hưởng truy cập, và không test nào đọc ngay.
  - Bộ lọc bảng (MutationObserver trên tbody): chỉ lọc lại khi đang gõ, không gắn thuộc tính.
  - Tab con (MutationObserver class): đồng bộ aria-selected khi đổi tab, đã có test phím.
- Test TC-WB-UI-28 kiểm trong cùng một lượt JS, trước khi MutationObserver hay requestAnimationFrame kịp chạy: `el()`, `iconButton()`, `actionsCell()` của trang 1.2 và nút bước testcase đều có tên ngay. Test đỏ trên code cũ: `iconButton` chưa có, `el('button','↑')` không có aria-label. Vẫn giữ UI-21.

## 0.8.2 – 13/12/2026 (chưa phát hành, G-45 + G-46, merge sau PR 62)
- G-45 (Trung bình): lưu testcase ở 2.1, rồi sang 3.1 Suite trong cùng phiên trang, ô Module vẫn ghi "(chưa có testcase tự động)" cho tới khi tải lại trang.
  - Nguyên nhân: danh sách module kèm số testcase (`SCOPES`) chỉ lấy một lần khi mở trang.
  - Sửa: mỗi lần mở 3.1 Suite hoặc 3.2 Plan, Workbench lấy lại module, suite và plan từ máy chủ (`refreshSuitePlan`). Module và bộ lọc đang chọn được giữ nguyên.
  - Ô "Lọc suite theo module" dựng lại, không còn nhân đôi lựa chọn.
  - Q-GATE D8: ngay sau D7 (lưu 2 testcase, không tải lại trang), ô Module phải ghi "(2 tự động)". Bước này đỏ trên code cũ.
- G-46 (Thấp, DS §11): mọi ô nhập, ô chọn, ô chữ dài đều có tên truy cập.
  - 72 nhãn gắn `for=` với ô của nó.
  - Ô không có nhãn hiện (lọc, tìm, PIN thu nhãn, tick chọn màn, chế độ) có `aria-label` hoặc `aria-labelledby`.
  - Ô trong câu của bước testcase tự có tên "Bước N: <chữ đứng trước ô>".
  - TC-WB-UI-26 quét toàn DOM ở mọi trang (chế độ Nâng cao), các form mở bằng nút (1.1, 1.3, 3.1, 3.2) và mọi loại câu của bước. Test này đỏ trên code cũ với khoảng 100 ô.
- Lỗi lộ ra khi chạy UI-26 cùng cả bộ test: quay lại 2.1 rồi bấm ngay "+ Testcase mới" trong lúc danh sách testcase còn đang tải thì form vừa mở bị đóng.
  - Nguyên nhân: lượt tải trang kết thúc sau đó và đóng form.
  - Sửa: lượt tải chỉ đóng form khi không có form nào được mở từ lúc bắt đầu tải (`FORM_SHOWN`).
  - TC-WB-UI-27 cho máy chủ trả danh sách chậm. Test này đỏ trên code cũ.
- G-47 (Cao): bảng 1.7 Kiểm tra máy vẽ trùng dòng. Mỗi vai hiện 2–3 dòng, mỗi dòng một nút "Đăng nhập lại", khi bấm "Kiểm tra lại" hoặc mở lại trang trong lúc lượt kiểm trước chưa xong. Lỗi này làm J4 đỏ trên Windows ở PR 56.
  - Nguyên nhân: mỗi lượt xóa bảng trước khi chờ máy chủ, nên các lượt trả về sau đều thêm dòng.
  - Sửa (đã có từ 0.7.0, commit 17b73df, TC-WB-UI-23):
    - đánh số lượt (`HEALTH_SEQ`), chỉ lượt mới nhất được vẽ;
    - chỉ xóa bảng ngay trước khi vẽ;
    - khóa nút trong lúc kiểm.
  - Bổ sung ở bản này: trong lúc kiểm, nút ghi "Đang kiểm…".
  - Q-GATE J4b cho máy chủ trả chậm, bấm nút ngay, rời trang rồi mở lại, sau đó đếm dòng mỗi mục phải đúng 1. Trên code cũ J4b đỏ với 3 dòng "Tài khoản Người dùng".
- Test TC-WB-G31 lúc đỏ lúc xanh trên Windows. Lỗi nằm ở web giả trong test, không phải ở lõi. Nút Đăng nhập gọi `fetch('/submit')` rồi chuyển trang ngay, nên trình duyệt có thể hủy yêu cầu trước khi nó tới máy chủ. Khi đó đăng nhập vẫn thành công (log ghi "Phiên đăng nhập đã hết hạn: đăng nhập vai ops", mã thoát 0) nhưng bộ đếm ghi 0 lần. Đã sửa: nút chờ `/submit` xong rồi mới chuyển trang.

## 0.8.1 – 13/12/2026 (chưa phát hành, G-44, merge sau PR 60)
- Sửa lỗi G-44 (mức Cao). Project mới tạo ở trang 1.1 không gửi lên GitHub được bằng Workbench, và còn chặn "Lấy bản mới nhất" của project đang mở:
  - file của project mới bị tính là "file không phải testcase bị sửa";
  - `project.json` không thuộc dữ liệu đồng bộ.
- Đã sửa như sau:
  - `DATA_PATHS` thêm `project.json`, `README.md`, `config/.env.example`.
  - File của project khác trong cùng `projects/` không còn chặn Lấy bản mới. Trang 1.6 nhắc "Project X có N file mới…: mở project đó rồi Đồng bộ lên".
- Luật chặn file bí mật (`isSecretPath`): Đồng bộ lên không bao giờ gửi các file sau, kể cả khi `.gitignore` thiếu dòng:
  - mọi file `.env` và `.env.<môi trường>`, trừ `.env.example`;
  - thư mục `.auth/` và `.runner/`.
- `config/.env.example` có giá trị thật ở biến tài khoản/mật khẩu/khóa (`*_USER`, `*_PASS`, `PASSWORD`, `SECRET`, `TOKEN`, `API_KEY`, `*_PIN`): chặn, không tạo nhánh, không gửi gì, báo tên biến.
- Test:
  - TC-WB-G44a: luật file và `.env.example`.
  - TC-WB-G44b: repo git thật. Project mới không chặn Lấy bản mới của FMS. Đồng bộ lên gửi `project.json`, README, `.env.example`, `harvest.json` (G-28), không gửi `.env.test`, `.auth`, `.runner`. `.env.example` có mật khẩu thì chặn.
  - Q-GATE `tests-journey/project-sync.journey.ts` P1–P4, bấm nút trên giao diện: FMS tạo "Kế toán thử" → vẫn Lấy bản mới được → mở project mới, điền tài khoản, thêm màn, Đồng bộ lên → remote có `project.json`, không có mật khẩu → Lead gộp → mở lại FMS, Lấy bản mới về main.
  - G44a/G44b và P2 đỏ trên code cũ.
- Sửa lỗi lộ ra khi chụp hình S.7.2 (có từ G-37, ảnh hưởng mọi máy dùng bố cục projects/<tên>/): vừa bấm Đồng bộ lên, trang 1.6 đã báo nhầm "Bản này đã được Lead QA gộp", và Lấy bản mới sẽ đưa máy về main khi Lead chưa gộp. Nguyên nhân: `reviewMerged` so file bằng đường dẫn tính từ gốc repo nhưng git chạy trong thư mục project. Nay ghi rõ ':/' (gốc repo). TC-WB-G44b kiểm "vừa gửi thì chưa gộp, Lead squash thì đã gộp" (đỏ trên code cũ đúng ở bước này); journey P3 kiểm câu "chờ Lead QA gộp" trên trang.
- Trang 1.6: dòng "Thư mục và file được gửi" lấy từ `DATA_PATHS` (trước ghi tay, thiếu file mới), thêm câu không bao giờ gửi .env, .auth, .runner.

## 0.8.0 – 13/12/2026 (chưa phát hành, S.5, PR 58, merge sau PR 57)
- S.5 đổi project ngay trên Workbench (tiêu chí d của file 09): trang 1.1 Project có nút "Mở project này" ở mỗi project khác cùng thư mục `projects/` (hộp xác nhận, Esc là hủy). Đổi project không cài lại, không tắt Workbench: gỡ biến .env của project cũ khỏi tiến trình, chuyển thư mục làm việc, nạp .env và môi trường đã chọn của project mới, quên kết quả đăng nhập và lượt chạy đã xong của project cũ, bật web mẫu nếu project có `localApp`. Mỗi project giữ riêng testcase, kết quả, khóa chạy, chế độ, PIN, môi trường, phiên đăng nhập, lịch sử. Đang chạy test, đăng nhập, thu nhãn hoặc có tiến trình giữ khóa chạy thì không đổi (báo lý do). Project cấu hình lỗi hiện lý do, nút Mở khóa.
- Nhớ project chọn gần nhất ở `projects/.runner/workbench-project.json`; mở Workbench mà không chỉ định project thì vào project đó (`server.ts`).
- "+ Tạo project mới" (chỉ chế độ Nâng cao): tên hiển thị, mã (tự gợi ý từ tên, bỏ dấu), địa chỉ web môi trường test, tùy chọn trang đăng nhập. Sinh từ khung `core/templates/project/` (đi cùng gói lõi): project.json hợp lệ, một module mẫu, harvest/labels/suites/plans rỗng, `.env.example` có biến tài khoản theo mã project.
- API: `POST /api/qa/projects/switch`, `POST /api/qa/projects` (403 ở Người mới); lịch sử trang 1.1 ghi tạo và mở project.
- Test: `workbench/projects.test.ts` TC-WB-S5-01..05 (khung, danh sách, đổi project và biến môi trường, chế độ/PIN riêng, khóa chạy, project lẻ); TC-WB-UI-22 đi đường người dùng: tạo project trên form → Mở → hộp xác nhận → trang tải lại ở project mới → lịch sử → khởi động lại máy chủ vào project chọn gần nhất → quay lại project cũ còn nguyên chế độ. Q-GATE J14 (tests-journey/demo.journey.ts) đi đường người dùng trên máy QA giả: Lead tạo project ở trang 1.1 → Mở → xác nhận → Tổng quan của project mới, máy nhớ project chọn → mở lại demo, module Customer còn nguyên, lịch sử ghi lần mở.
- Test trên Windows: TC-WB-UI-22 dừng cả cây tiến trình server.ts (taskkill /T, như Q-GATE) vì tsx chạy server trong tiến trình con; projects.test.ts dọn thư mục tạm có thử lại.

## 0.7.0 – 13/12/2026 (chưa phát hành, PR 57, merge sau PR 56)
- U.15 phần B: menu trái theo nhóm 1 Thiết lập hệ thống (1.1–1.7), 2 Testcase, 3 Suite & Plan, 4 Chạy & kết quả, 5 Nâng cao; mỗi nhóm cấu hình một trang riêng có đầu trang chuẩn (mã mục, tên, mô tả, nút chính); tab con Màn & nhãn; lịch sử thay đổi trên từng trang cấu hình; chân menu ghi project, môi trường, chế độ, người dùng; trang 1.1 Project, 1.2 Module & Submodule (Lead thêm, đổi tên, đổi thứ tự, xóa module trống), 1.4 Môi trường & tài khoản.
- Design System "Enterprise HTML Mockup" v2.0.0 (docs/automation-plan/12-design-system.md): `workbench/styles.css` giữ toàn bộ token ở `:root`, không còn mã màu ở chỗ khác; menu trái nền sáng; nút 34px; bảng tiêu đề chữ hoa, dòng ≥44px, ô số canh phải; badge có chấm + chữ; toast góc trên-phải 3 giây thay cho dòng báo thành công (ô tình trạng máy, kết quả đăng nhập, nhật ký đồng bộ vẫn giữ tại chỗ); hộp xác nhận chuẩn thay confirm()/alert() (Esc đóng, giữ focus trong hộp, trả focus); ngày giờ dd/MM/yyyy HH:mm, ô trống "—"; a11y: viền focus mọi nút/ô, aria-label cho nút biểu tượng, `th scope=col`, tab con dùng phím ←/→; 5 mức màn hình.
- G-38: màn có nhãn nhưng thiếu đường dẫn hiện "Thiếu đường dẫn – bấm Sửa để nhập", ô tick khóa có giải thích, Tổng quan đếm màn thiếu đường dẫn.
- G-40 (phần lịch sử): mỗi lần bấm Đăng nhập (trang 1.4 và 1.7) ghi lịch sử lúc bấm và kết quả thành công / không thành công; không bao giờ ghi mật khẩu.
- Test mới: TC-WB-UI-10..21 (UI-17 quét màu cứng và hộp thoại trình duyệt; UI-18 viền focus; UI-19 hộp xác nhận bấm Chạy suite → Esc; UI-20 không tràn ngang ở 1440/1280/992/768/375; UI-21 scope, aria-label, trạng thái có chữ, định dạng ngày), TC-WB-G38, TC-WB-G42 thêm bước lịch sử. ui.test.ts dùng bản chụp dữ liệu (G-39).
- G-43: trang 1.7 Kiểm tra máy ở chế độ Người mới không còn chữ kỹ thuật: dòng "Bản trên máy" nói "Máy đang ở bản chính / bản gửi duyệt / bản làm riêng, N file đã sửa chưa gửi lên"; dòng "Chặn gửi thẳng lên bản chính" bằng lời thường. Tên nhánh, lệnh git chỉ hiện ở Nâng cao (trường `tech` của mục kiểm tra). TC-WB-UI-12 dựng repo git thật ở nhánh gửi duyệt có file sửa, chờ bảng Kiểm tra máy và trang Đồng bộ nạp xong rồi mới quét; thêm từ cấm nhánh/branch/commit/push.
- Góp ý Q-GATE: ô tài khoản trang 1.4 gắn nhãn (for/id); dòng bước testcase có `data-testid` (tc-step-N, tc-step-kind-N, tc-step-body-N, nút lên/xuống/xóa) và aria-label. Sửa 2 lỗi thật: (1) gõ Tóm tắt ngay sau "+ Testcase mới" bị xóa vì form hiện trước khi chờ mã tự sinh xong: giờ chờ dữ liệu, điền ô rồi mới hiện form, bấm mở lần nữa thì bỏ lần trước; (2) mở lại Kiểm tra máy khi lượt trước chưa xong làm bảng lặp dòng: chỉ lượt mới nhất được vẽ, nút Kiểm tra lại khóa trong lúc chờ. Test TC-WB-UI-23, UI-24 (máy chủ trả chậm giả lập; trên mã cũ cả hai đỏ).
- Gói npm có thêm `**/*.css`.
- Sửa lỗi (gốc của J4 đỏ trên CI run 49017270784): trang 1.4 Môi trường & tài khoản vẽ lại các ô mỗi lần mở trang; người dùng gõ ngay khi form đang tải lại thì ô đang gõ bị thay giữa chừng, mất chữ, bấm Lưu báo "Chưa điền ô nào". Nay form đã có đúng các ô thì chỉ cập nhật nhãn/gợi ý tại chỗ, không thay ô; đổi môi trường mới vẽ lại và không mang chữ đã gõ sang môi trường khác. Test TC-WB-UI-25 (đỏ trên code cũ: chỉ còn "Mat" của "MatKhauMoi-456").
- Q-GATE: `okToast` chỉ nhận toast xanh mới chưa đọc và đánh dấu đã đọc, để bước sau không nhận nhầm toast cũ cùng chữ còn hiện.
- Test giao diện trên Windows: xóa thư mục tạm có thử lại (tiến trình con còn đứng trong thư mục vài trăm ms sau khi đóng trình duyệt làm UI-10/UI-15 đỏ EPERM ở bước dọn, không phải ở bước kiểm).
- Sửa lỗi Đồng bộ (gốc của Q-GATE J13 đỏ trên Windows, run 49020757987): bấm "Kiểm tra lại" rồi bấm ngay "Lấy bản mới nhất" làm hai lệnh `git fetch` chạy chồng; lệnh của "Lấy bản mới" hỏng vì khóa mà không báo, máy so với main cũ nên tưởng bản gửi duyệt chưa được gộp và ở lại nhánh wb/. Nay mọi lệnh git của Đồng bộ chạy lần lượt. Test TC-WB-G37b (giả lập khóa fetch kiểu Windows; đỏ trên code cũ với đúng câu "chưa được Lead QA gộp", xanh sau khi sửa). J13 chờ câu kết quả thật "đã đưa máy về bản chính".

## 0.6.4 – 13/12/2026 (Q-GATE, PR 56)
Cổng chất lượng Q-GATE: test đi đúng đường người dùng thật (Workbench thật, git thật, trang giả lập) và chạy cả trên Windows. Bộ hành trình tìm ra 5 lỗi thật, đã sửa ở đây:
- `env-file.ts` (mới) `loadEnvFile()`: sửa tài khoản ở khung Tài khoản rồi bấm Đăng nhập (hoặc Chạy) vẫn dùng mật khẩu cũ tới khi mở lại Workbench, vì Workbench nạp `.env` vào `process.env` lúc khởi động và tiến trình con kế thừa giá trị cũ. Nay biến lấy từ file luôn đọc lại từ file (Workbench nạp lại ngay khi Lưu; tiến trình con nạp lại khi chạy), biến đặt từ ngoài (Secrets CI, `set X=…`) vẫn thắng. Test TC-QG-ENV01.
- `project.ts` `projectBaseUrl()`, `requiredEnvVars()`; `workbench/health.ts`: project.json đã có `baseUrl` cho môi trường thì Kiểm tra máy không báo đỏ "Thiếu BASE_URL" và Tổng quan không báo "Chưa điền địa chỉ web"; kiểm vào được web dùng địa chỉ của project.json khi máy không đặt BASE_URL.
- `runner/keywords/check.ts`: câu "Kiểm tra thấy chữ" lỗi strict mode khi chữ có ở 2 chỗ (menu và tiêu đề); nay lấy chỗ đầu tiên đang hiện.
- `workbench/sync.ts`: thu nhãn ghi `config/labels.harvested.json` (file sinh ra, đã có trong git) nên "Lấy bản mới nhất" bị chặn "Máy có 1 file không phải testcase bị sửa". File này bỏ khỏi git (`.gitignore`); `GENERATED_PATHS` không chặn lấy bản mới; máy bản cũ còn theo dõi file thì Lấy bản mới cất nhãn trên máy, lấy bản mới rồi trả lại.
- `tools/check-core.ts`: đường dẫn file trong báo lỗi dùng `/` cả trên Windows (TC-CORE-S10 đỏ trên windows-latest).
- Bộ test hành trình ở `tests-journey/` gốc repo (không nằm trong lõi vì dùng project demo và FMS; `npm run test:journey`): hành trình demo J1–J13 (đăng nhập sai/đúng, PIN, thêm/sửa màn, thu nhãn 1 màn, viết TC bằng câu, suite, chạy, G-39 lint, Đồng bộ lên remote git giả, Lead gộp, Lấy bản mới) và FMS F1–F5 (project.json FMS, `login.path` "/login" tương đối, trang đăng nhập giả lập, chuyển máy bản cũ). Tài liệu `docs/automation-plan/13-cong-chat-luong.md`.

## 0.6.3 – 13/12/2026
- G-42: đăng nhập từ Workbench (nút "Đăng nhập và lưu phiên"/"Đăng nhập lại" → `tools/login-role.ts`) hỏng với "Cannot navigate to invalid URL" vì trang không có baseURL mà `login.path` là đường tương đối. Sửa hai lớp: `login-role.ts` mở trang có `baseURL` của môi trường; `ConfiguredLogin(page, baseUrl)` tự ghép `login.path` với địa chỉ môi trường (`loginUrl()`), trang không có địa chỉ thì báo câu thường. `loginRole()` truyền địa chỉ môi trường.
- G-41: kết quả đăng nhập hiện ở ô riêng dưới bảng Kiểm tra máy, không còn bị "Đang kiểm tra…" ghi đè; đăng nhập hỏng thì dòng vai đỏ, kèm câu lỗi dễ hiểu và giờ thử.
- G-40: vai đã có phiên luôn có nút "Đăng nhập lại", kể cả phiên còn hạn.
- Test TC-WB-G42 đi đúng đường người dùng: trang Workbench → API → tiến trình con login-role.ts → trang giả lập có `login.path` "/login" (sai mật khẩu rồi đúng mật khẩu). Chạy trên mã cũ thì đỏ đúng câu lỗi trên máy Lead QA. TC-WB-G42b cho `loginUrl()`.

## 0.6.2 – 13/12/2026
- G-39: unit test lõi chạy trên bản chụp dữ liệu FMS đóng băng `workbench/fixtures/fms-snapshot/` (chép sang thư mục tạm mỗi lần chạy; phần mã của project được nối tới bản thật để `playwright --list` chạy được), không đọc `projects/fms/` thật nữa. QA thêm màn, testcase, suite rồi gửi lên thì CI không đỏ vì con số đổi. Dữ liệu thật vẫn được kiểm bằng lint-qa, lint-modules và TC-CORE-S04 (chỉ kiểm hợp lệ).
- `fixtures/use-test-project.ts`: xuất `LIVE_PROJECT` (đổi được bằng `QA_LIVE_PROJECT_DIR`) và `SNAPSHOT_PROJECT`; bỏ `QA_PROJECT_DIR` của máy khi chạy test.
- TC-WB-U15-03 tự dựng danh sách màn có đường dẫn, không phụ thuộc `harvest.json`.
- Test bảo vệ mới `workbench/data-guard.test.ts` (TC-WB-G39): chép dữ liệu thật sang thư mục tạm, thêm 1 màn, 1 testcase, 1 suite bằng hàm Workbench, rồi chạy lại toàn bộ unit test lõi, lint-modules, lint-qa: phải xanh.

## 0.6.1 – 13/12/2026
PR B (S.6.1–S.6.2, G-34, G-35): lõi chạy được project chỉ có cấu hình và cài được như gói JS ngoài repo.
- `project.ts`: mục tùy chọn `localApp { dir, port }` (web tĩnh chạy trên máy của project) + kiểm hợp lệ bằng câu thường. Lý do: project demo cần web để test mà không phụ thuộc mạng hay hệ thống thật.
- `tools/local-app.ts` (mới): máy chủ trang tĩnh chỉ mở 127.0.0.1, chặn đường dẫn đi ra ngoài thư mục web; lệnh `qa app`. `playwright/config.ts` tự bật qua `webServer` khi project có `localApp`; `server.ts` (Workbench) cũng tự bật để Kiểm tra máy thấy web.
- `playwright/default.config.ts` + `playwright/config-path.ts` (mới): project không có `playwright.config.ts` dùng cấu hình mặc định của lõi; Workbench (`workbench/run.ts`, `api.ts`) và `qa test` tự thêm `--config`. `outputDir` và báo cáo html ghi vào thư mục project (trước đây ghi cạnh file cấu hình).
- File tùy chọn của project mới: thiếu `config/flows.json` (`runner/core/steps.ts`), `config/overrides.json` (`runner/resolver/overrides.ts`), `config/labels.json` (`tools/harvest-labels.ts`, `--merge` tự tạo) thì coi là rỗng thay vì báo ENOENT.
- `runner/adapters/select.ts`: hỗ trợ ô chọn `<select>` thật của HTML (chọn theo chữ hiện, đọc danh sách lựa chọn); trước đây chỉ có dropdown kiểu thư viện giao diện. Sửa ở lớp Select dùng chung nên mọi project hưởng.
- G-34 bản JS: `paths.ts` thêm `coreFile()` (tìm .ts, gói dựng chỉ có .js thì dùng .js); mọi chỗ lõi chạy file của chính nó (reporter, local-app, export-tc, harvest-labels, login-role của `workbench/session.ts`, lint-tc, cấu hình mặc định, `bin/qa.js`) đi qua đó. `specFilterArgs()` đổi bộ lọc `tests/tc.spec.ts` sang `.js` khi chạy spec keyword của gói dựng. `testMatch` của setup/state-change nhận cả `.js`. Dựng gói: `npm run core:pack` (scripts/dong-goi-loi.js).
- `tests-pw/imports.spec.ts`: project chỉ có cấu hình (không có file .ts, như demo) bỏ qua bước "mọi đường @qa/core/*" có lý do, thay vì đòi ít nhất 1 đường.
- Test mới `tools/project-files.test.ts` (TC-CORE-S14..S16).

## 0.6.0 – 13/12/2026
- G-31: thu nhãn tự đăng nhập vai cần dùng khi máy chưa có phiên, hoặc khi mở ứng dụng bị đưa về trang đăng nhập (phiên hết hạn); đăng nhập một lần theo project.json rồi lưu phiên. Sai tài khoản/mật khẩu thì dừng, báo câu thường, không thử lại (tránh khóa tài khoản).
- G-31: `tools/login-role.ts` và `workbench/session.ts`: nút "Đăng nhập và lưu phiên" ở dòng tài khoản của Kiểm tra máy; Kiểm tra máy nói rõ vai nào chưa có phiên và thu nhãn cần đăng nhập trước.
- G-33: thu nhãn chọn tất cả hoặc một số màn (`POST units/:key/harvest` nhận `screens`); chỉ màn đã chọn bị ghi lại nhãn; màn không thuộc module hoặc chưa có đường dẫn bị từ chối bằng lời thường.
- G-36: dải "Có bản mới của Workbench" khi lõi trên đĩa khác bản đang chạy (`GET /api/qa/version`); tab Đồng bộ không còn báo "Không kiểm tra được GitHub" khi chỉ xem nhanh sau thao tác.
- G-37: tab Đồng bộ luôn nói máy đang ở bản nào bằng lời thường (bản chính / bản gửi duyệt lúc … , đã gộp chưa). "Lấy bản mới nhất" khi đang ở bản gửi duyệt: đã được gộp (merge hoặc squash) thì đưa máy về bản chính; chưa gộp thì giữ thay đổi và lấy thêm bản mới của main. File không phải dữ liệu chỉ khác ký tự xuống dòng thì tự bỏ; sửa thật thì nói rõ file nào và cách xử lý.
- Lệnh con (thu nhãn, đăng nhập) tìm `tsx` cả trong project và trong lõi.

## 0.5.3 – 13/12/2026
- G-32: `package.json` có `exports` (`"./*": "./*.ts"`): `import('@qa/core/...')` chạy được cả khi Playwright nạp mã (trước đây báo "Cannot find module", đăng nhập kiểu mới của project hỏng trên máy thật). (Gói pack cài ngoài repo còn cần bản JS dựng sẵn: G-34, thread bộ cài.)
- `tests-pw/`: kiểm import qua Playwright cho từng project (`npm run -w core test:imports`): mọi đường `@qa/core/*` project dùng nạp được bằng import động; mọi file của project có dùng lõi nạp được bằng import tĩnh với tsconfig của project. CI chạy bước này.

## 0.5.2 – 13/12/2026
- `tools/migrate-layout.ts`: thêm `--dry-run` (chỉ in việc sẽ làm), `--backup <thư mục>` và `--backup-auto` (sao lưu đúng các mục sẽ chuyển ra thư mục `-sao-luu-<giờ>` cạnh repo; không có gì chuyển thì không tạo). Hàm mới `legacyLocalItems()`, `legacyLeftovers()`.
- `workbench/health.ts`: Kiểm tra máy có dòng "File kiểu cũ ở gốc repo" (sẽ tự chuyển khi mở lại Workbench) và "File kiểu cũ bị trùng" (có cả ở gốc và trong project) kèm cách xử lý bằng lời thường (G-29).
- Test mới `tools/migrate-layout.test.ts` (TC-CORE-S12, S13).

## 0.5.1 – 12/12/2026
- G-28: `workbench/sync.ts` "Đồng bộ lên" gồm cả `config/harvest.json` (màn đã thêm ở trang Màn & nhãn); thêm `isDataPath()`. Test TC-WB-G28 kiểm mọi file Workbench ghi đều nằm trong DATA_PATHS.

## 0.5.0 – 12/12/2026
- Workbench U.15 phần A: trang Tổng quan mặc định (`workbench/overview.ts`, `GET /api/qa/overview`), trang Màn & nhãn xem/thêm/sửa/xóa màn có cảnh báo testcase bị ảnh hưởng và PIN Lead (`workbench/labels.ts`), tiến độ thu nhãn theo màn lưu qua khởi động lại (`.runner/harvest-job.json`), câu lỗi thu nhãn dễ hiểu (`workbench/harvest-explain.ts`).
- `tools/harvest-labels.ts`: một màn lỗi không dừng cả lần thu.
- `workbench/mode.ts`: `verifyLeadPin()`; `workbench/results.ts`: `lastRunsByUnit()`.

## 0.4.0 – 12/12/2026
- `tools/check-core.ts`: kiểm lõi sạch (chữ riêng project lấy từ project.json, import ngược, version/CHANGELOG). Project khai thêm từ cấm bằng `coreForbiddenWords`.
- Gói cài được: `bin/qa.js` (lệnh `qa`), `files`, `dependencies`, `peerDependencies`.

## 0.3.0 – 12/12/2026
- Page object 2 tầng (S.3): `pages/BasePage.ts` (`BaseUi`, `BasePage`), `pages/components/Table.ts`, `pages/components/Select.ts`, `pages/text.ts`.
- `pages/login.ts`: thêm `loginRole(page, role)` (đăng nhập theo project.json và lưu phiên); bước đăng nhập chung dùng hàm này.

## 0.2.0 – 12/12/2026
- `project.json` (S.2): môi trường, vai và biến tài khoản, cách đăng nhập, giữ ngôn ngữ giao diện, ví dụ và gợi ý trên Workbench, log bug và nguồn dashboard, tag module cũ, mẫu ID state-change, file testcase mặc định, nút không đảo ngược. `validateProject()` báo lỗi bằng câu thường.
- `pages/login.ts` (`ConfiguredLogin`) và bước đăng nhập chung `playwright/setup/auth.setup.ts`; `LoginPage`/`HeaderBar` riêng của FMS chuyển ra project.
- `playwright/keyword.ts` (`defineKeywordTests`): spec testcase Excel nằm trong lõi.
- `guard.ts`: chặn bước không đảo ngược theo `irreversibleButtons`, tag `@khong-dao-nguoc`.
- Bộ ghi kết quả ghi file spec chứa test.
- Thay đổi không tương thích: project phải có `project.json` để có vai ngoài vai `user` mặc định; `config/dashboard.json` không còn dùng.

## 0.1.0 – 12/12/2026
- Tách lõi khỏi phần riêng FMS (file 09, S.1). Lõi gồm: bộ chạy keyword, Workbench, bộ ghi kết quả, giải thích lỗi, lint testcase/QA/module, thu thập nhãn, tạo cấu hình Playwright (`defineQaConfig`).
- Mọi đường dẫn đi qua `paths.ts`: `projectRoot()` (biến `QA_PROJECT_DIR` hoặc thư mục đang chạy), `coreRoot()`, `repoRoot()`.
- `tools/migrate-layout.ts`: chuyển file cục bộ của bố cục cũ vào `projects/<tên>/`.
