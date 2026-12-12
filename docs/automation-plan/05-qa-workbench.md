# QA Workbench (W.1 Test suite/Test plan, W.2 Test case, W.3 Chạy và kết quả)

Giao diện cho QA tạo và quản lý Test suite, Test plan ngay trong repo. Dữ liệu là file trong git, không cần công cụ ngoài.

## Mở

```bash
npm run workbench        # = tsx server.ts, mở http://127.0.0.1:3000/workbench
```

- Mặc định chỉ mở trên máy này (127.0.0.1) vì Workbench ghi file và gọi Playwright. Muốn cho máy khác vào thì đặt `WORKBENCH_HOST=0.0.0.0` (không khuyến nghị).
- Nút "Xem test được chọn" chạy `playwright test --list` nên cần `config/.env.test` như khi chạy thật.

## Dữ liệu

| File | Nội dung |
| --- | --- |
| `qa/suites.json` | Suite: mã, tên, module, ưu tiên, người phụ trách, điều kiện chọn test (`files`, `tags`, `tcIds`, `grep`, `project`). Điều kiện cộng dồn (VÀ); trong một ô là HOẶC |
| `qa/plans.json` | Plan: mã, tên, build, môi trường (test/uat), danh sách suite, ngày bắt đầu/kết thúc, trạng thái (Draft/Ready/Running/Done/Cancelled), lịch chạy, tiêu chí đạt, ghi chú |

Sửa qua giao diện hoặc sửa tay đều được. Sau khi sửa: `npm run lint-qa` (CI cũng chạy), rồi commit.

Mẫu có sẵn: `SUITE-SMOKE-E2E`, `SUITE-SMOKE-MENU`, `SUITE-E2E-DYNAMIC`, `SUITE-STATE-RULES`; plan `PLAN-GD0-REL-0812`, `PLAN-NGHIEMTHU-GD1-GD2`.

## Chạy một suite bằng dòng lệnh

Mở suite, bấm "Xem test được chọn": dòng "Lệnh" là lệnh Playwright tương ứng, chép ra terminal để chạy.

## Test case (W.2)

Tab **Test case** đọc và ghi thẳng file Excel trong `specs/` (bộ 17 cột chuẩn: STT, TestcaseID, Function, …, Note, BugID).

- Chọn file và sheet, bấm một dòng để sửa, hoặc "+ TC mới". "+ File mới" tạo `specs/workbench/TC-<Module>.xlsx`.
- Test Steps nhập theo bảng: Hành động → Component (lọc theo hành động) → Tên (gợi ý từ `config/labels.json`, `config/flows.json`) → Dữ liệu (gợi ý tham số luồng, giá trị dropdown). Có nút "Dán dạng chữ" để dán nhiều dòng `Hành động | Component | Tên | Dữ liệu`.
- "Kiểm tra bước" chạy cùng bộ kiểm tra với runner và hiện runner sẽ làm gì ở từng bước. Lưu bị chặn khi: còn lỗi bước, TC Auto = Yes mà không có bước Kiểm tra, trùng mã TC, thiếu Summary, Priority khác P1–P3, hoặc file đang mở trong Excel (có file `~$`).
- Cột Note được ghi dạng `[Auto: Yes | Bug-known] ghi chú`; bước được đánh số `1. …`.
- Mỗi lần lưu/xóa, bản cũ được sao lưu vào `.runner/backup/` (không commit). Ghi lại file làm mất định dạng màu/ô gộp của Excel: tiêu đề được tô lại, độ rộng cột đặt sẵn.
- Sheet có cột khác bộ chuẩn chỉ xem được, không sửa.
- Sau khi lưu: commit file Excel. Chạy riêng file đó: `TC_FILE="specs/workbench/TC-<Module>.xlsx" npx playwright test tests/tc.spec.ts`.

## Chạy và xem kết quả (W.3)

- Mở suite hoặc plan, bấm **▶ Chạy suite** / **▶ Chạy plan**, xác nhận. Workbench chạy Playwright ngay trên máy này với `config/.env.<môi trường>` (plan dùng môi trường và build của plan: `TEST_ENV`, `APP_BUILD`).
- Mỗi lần chỉ một lượt chạy. Plan chạy lần lượt từng suite; mỗi suite ghi `results/<runId>/results.json` với runId dạng `wb-<plan>-<giờ>-<suite>`.
- Tab **Chạy & kết quả**: log trực tiếp, nút Dừng (trên Windows dừng cả cây tiến trình), danh sách các lần chạy đọc từ `results/*/results.json`, bấm một dòng để xem từng test (lọc Fail/Flaky/Skip, xem lỗi, BugID). Dashboard tổng vẫn ở `/dashboard`.
- Suite chạy testcase Excel riêng: điền ô "File testcase Excel" (biến `TC_FILE`) và để `tests/tc.spec.ts` trong danh sách spec.
- Workbench không tự bật `ALLOW_IRREVERSIBLE`. Bước không đảo ngược (Issue, Post, Cancel…) chỉ chạy khi máy đã đặt biến này; khi đó log có dòng cảnh báo.
- Khóa chạy (08/12, U.5): mỗi thư mục repo chỉ một lượt Playwright tại một thời điểm, kể cả lượt chạy từ dòng lệnh. Lượt đến sau dừng ngay với lời nhắn ai đang chạy (file `.runner/run.lock`, `runner/run-lock.ts`). Khóa của tiến trình đã tắt tự được lấy lại.
- Bước Issue AR Invoice (`billing.issueArInvoice`) bị bỏ qua khi máy không đặt `ALLOW_IRREVERSIBLE=1`; các bước sau của luồng FCL_BILLING (SOA, Receipt, VAT) cũng không chạy (K12).
- Lịch sử lượt chạy từ Workbench lưu ở `.runner/workbench-runs.json` (không commit).

## Các phần tiếp

- W.2: xong (mục Test case ở trên).
- W.3: xong (mục Chạy và xem kết quả ở trên).

## U.3 Cài đặt một chạm (08/12)

- `cai-dat.bat` (thư mục gốc repo, bấm đúp): kiểm Node.js (thiếu thì cài bằng winget hoặc mở nodejs.org), `npm ci`, cài Chromium cho Playwright, tạo `config/.env.test` từ mẫu nếu chưa có rồi mở Notepad để điền. Không ghi đè file `.env.test` đã có.
- `mo-workbench.bat` (bấm đúp): mở Workbench và tự mở trình duyệt vào tab **Kiểm tra máy**. Đóng cửa sổ đen là tắt Workbench.
- Tab **Kiểm tra máy** (`/api/qa/health`, `workbench/health.ts`): xanh/vàng/đỏ cho Node.js, thư viện, Chromium, file `.env`, tài khoản từng vai và tuổi phiên đăng nhập, vào được môi trường test, nhánh git và số file chưa đồng bộ, lượt chạy đang giữ thư mục. Mỗi dòng có cách sửa bằng lời thường. Không hiện mật khẩu hay tên tài khoản.
- Lưu ý: tắt Workbench trước khi chạy lại `cai-dat.bat` (`npm ci` xóa và cài lại thư viện).

## U.5 Chế độ người mới (08/12)

- Ô **Chế độ** trên đầu trang: Người mới (mặc định) hoặc Nâng cao. Lưu riêng từng máy ở `.runner/workbench-settings.json`, không lên Git. Bật Nâng cao phải xác nhận.
- Người mới chỉ chạy được suite **Chỉ đọc**. Workbench tự tính từ bộ lọc, không dựa vào khai báo tay: chỉ đọc khi mọi file spec là `tests/tc.spec.ts` hoặc `tests/smoke/menu-all.spec.ts` và project là `chromium`. Suite hoặc plan có suite tạo/đổi dữ liệu bị từ chối kèm lý do. Cột "Dữ liệu trên TEST" trong danh sách suite cho biết từng suite thuộc loại nào.
- Người mới chỉ sửa/xóa testcase trong `specs/modules/` và `specs/workbench/`; bộ testcase gốc trong `specs/` chỉ xem.
- Cùng với khóa chạy và chặn Issue AR Invoice (PR 24), đây là phần U.5 của file 07.

## U.4 Đồng bộ an toàn (08/12)

- Tab **Đồng bộ** (`workbench/sync.ts`, `/api/qa/sync`):
  - Cho biết nhánh đang dùng, máy chậm bao nhiêu thay đổi so với main, file testcase/suite/plan nào chưa đồng bộ, file code/cấu hình nào bị sửa (không được đồng bộ).
  - **Đồng bộ lên**: chỉ lấy file trong `specs/`, `qa/`, `scenarios/`, `rules/`, `flows/`, `config/modules.json`, `config/labels.json`. Đang ở main thì tạo nhánh `wb/<tên>-<thời điểm>`, commit đúng các file đó, gộp bản mới của main (trùng file thì dừng, không ép), đẩy lên nhánh riêng và đưa link tạo Pull Request. Không bao giờ đẩy main.
  - **Lấy bản mới nhất**: chỉ chạy khi máy không còn thay đổi chưa đồng bộ; về main và `git pull --ff-only`.
- `.githooks/pre-push`: chặn `git push` lên main từ dòng lệnh. `cai-dat.bat` bật hook này (`git config core.hooksPath .githooks`) trên máy mới.

### Bật bảo vệ nhánh main trên GitHub (Trinh làm một lần)

1. Mở https://github.com/trinhlam9727/beelogistics-e2e/settings/branches.
2. Bấm **Add branch ruleset** (hoặc **Add classic branch protection rule**), Branch name pattern: `main`.
3. Bật **Require a pull request before merging**. Số người duyệt có thể để 0 nếu chỉ có một Lead.
4. Bật **Require status checks to pass**, chọn check `typecheck`.
5. Bật **Block force pushes**. Lưu.

Sau bước này, mọi thay đổi vào main phải qua Pull Request, kể cả từ máy đã có bản cũ như sự cố đêm 08/12.
