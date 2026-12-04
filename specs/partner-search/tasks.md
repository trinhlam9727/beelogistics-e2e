# Tasks – Partner Search & View Detail

Quy ước: `[ ]` chưa làm, `[~]` đang làm, `[x]` xong. `[P]` làm song song được. Mỗi task ≤ nửa ngày.
Trạng thái: **nháp**, chỉ bắt đầu từ T-010 khi Cổng S qua; T-001..T-007 làm được ngay khi có tài khoản Ops.

## Nền (Giai đoạn 0 – framework)
- [x] T-001 Sửa `playwright.config.ts`: một `timeout`, chỉ Chromium, `workers` thấp — *Xong khi:* `npm run typecheck` sạch (xong 2026-11-21: một timeout, chỉ Chromium, 2 worker; `typecheck` sạch)
- [x] T-002 `.gitignore` thêm `.env`, `config/.env.*`, `.auth/` — *Xong khi:* `.env` không còn hiện khi liệt kê file chưa ignore (xong 2026-11-21: thêm `.env`, `config/.env.*`, `.auth/`; kiểm bằng `git check-ignore`)
- [x] T-003 Thêm `OPS_*` vào `config/.env.test` và `env.users.ops` trong `utils/env.ts` — *Xong khi:* `env.users.ops.email` đọc được (xong 2026-11-21: `env.users.ops`, `UI_LANG`, `config/.env.example`; OPS_USER/OPS_PASS đã có trong `config/.env.test`)
- [x] T-004 Viết `tests/setup/auth.setup.ts` (đăng nhập Ops, lưu `.auth/test-ops.json`) và sửa project `chromium` — *Xong khi:* chạy `setup` tạo được file (xong 2026-11-21: `npm run setup:auth` chạy xanh, tạo `.auth/test-ops.json`; phiên lưu mở lại vẫn là English, kiểm bằng nút ngôn ngữ "ENG" ở đầu trang và test `TC-AUTH-001`)
- [x] T-005 Viết `fixtures/index.ts` (khung, chưa có Page Object) — *Xong khi:* `import { test } from '@fixtures'` chạy được (xong 2026-11-21: khung `test`, `expect`)
- [x] T-006 Mở rộng regex mã TC trong `scripts/suite-matrix.ts`, bỏ đếm trùng, xóa `tests/example.spec.ts` — *Xong khi:* `npm run suite-matrix` nhận `TC-PRS-FV-001` (xong 2026-11-21: regex nhận `TC-PRS-FV-001`, bỏ đếm trùng, bỏ file setup; `example.spec.ts` chuyển vào `docs/archive/`)
- [ ] T-007 Chạy lại 9 TC Login bằng Ops, lấy thông báo lỗi thật, cập nhật `login.json` — *Xong khi:* TC-LOGIN-001..009 pass hoặc có lý do ghi nhận

## Làm rõ (CLARIFY)
- [ ] T-010 Gửi tester danh sách CL-01..CL-10 và mục 7 của spec — *Xong khi:* có trả lời, spec cập nhật
- [ ] T-011 Quan sát UI Partner bằng codegen, ghi locator vào `plan.md` mục 3 — *Xong khi:* bảng locator đủ, URL màn hình đủ
- [ ] T-012 Xác nhận dữ liệu Partner mẫu (mục 5 của spec) — *Xong khi:* cột "Đã xác nhận" đủ ✔ hoặc có phương án thay

## Page Object
- [ ] T-020 [P] `DataTable`, `Pagination` (component) — *Xong khi:* typecheck sạch, đã thử bằng codegen
- [ ] T-021 `PartnerSearchPage` — *Xong khi:* gọi `search()` và `expectColumns()` thành công trên TEST
- [ ] T-022 `PartnerDetailPage` — *Xong khi:* `openTab()` và `expectGeneralInfo()` chạy được
- [ ] T-023 `test-data/partner/partner.json`, `utils/data-factory.ts › nonExistent()` — *Xong khi:* spec import được

## Test
- [ ] T-030 [P] Bố cục và bảng: UI-001, UI-002, UI-003, UI-004, UI-005 — *Xong khi:* pass 5/5
- [ ] T-031 [P] Tìm theo từng bộ lọc: FV-001, FV-002, FV-004, FV-005 — *Xong khi:* pass 5/5
- [ ] T-032 [P] Nghiệp vụ tìm kiếm: BV-001, BV-002, BV-003, BV-004, BV-005, BV-007 (BV-001/007: comparator theo collation hệ thống, `_` thấp hơn chữ và số) — *Xong khi:* pass 5/5
- [ ] T-033 [P] Chi tiết Partner: UI-006, PV-009, BV-010, BV-011, BV-012, BV-013, BV-014, BV-015, BV-016 (dữ liệu `P_2610_0001`) — *Xong khi:* pass 5/5
- [ ] T-034 [P] Toàn vẹn dữ liệu: DI-001, DI-002 (không kiểm tổng cố định) — *Xong khi:* pass 5/5
- [ ] T-035 Status Partner: WV-001 (chỉ xem Change Status, không chọn) — *Xong khi:* pass 5/5
- [ ] T-036 Bug-known FV-003: viết với kết quả mong đợi đúng (Active, Corporation), gắn `test.fail()` kèm BugID — *Xong khi:* test fail đúng lý do và có annotation (cập nhật 2026-11-18: Ready 27, Clarify 4, Blocked 9, Bug-known 1, Stale 1, Manual-only 1)
- [ ] T-038 Nhóm Clarify còn lại: BV-006, BV-008, PV-001, DI-004 — *Xong khi:* mỗi TC có test hoặc trạng thái cuối `Manual-only`/`Bug-known`/`Stale`
- [ ] T-039 Mở bug "Status và Company Type hiện mã (A, CORPORATION)", lấy BugID — *Xong khi:* BugID ghi vào FV-003
- [~] T-040 Spec riêng `partner-change-status` cho WV-002, WV-003 — *Xong khi:* spec qua Cổng S. Đã soạn nháp 0.1 (2026-11-18) tại `specs/partner-change-status/` với 3 Partner chủ dự án chỉ định thay vì Partner `AUTO_`; chờ CL-01..CL-10
- [ ] T-037 Nhóm Blocked: PV-002..008 (chờ tài khoản role, Q10) và WV-002, WV-003 (chờ T-040) — *Xong khi:* ghi `Blocked` trong bảng truy vết (không viết test)

## Đóng
- [ ] T-090 Cập nhật trạng thái từng TC trong `spec.md` mục 4 và thống kê mục 8
- [ ] T-091 `npm run typecheck`, `npx playwright test tests/partner --repeat-each=5`, `npm run suite-matrix`
- [ ] T-092 Ghi `docs/project/05-process-log.md` (kết quả, vấn đề, quyết định)
- [ ] T-093 Cổng D: đối chiếu `docs/conventions.md` mục 7


## Tiến độ 2026-11-21 (Giai đoạn 2, runner động)
Page Object riêng (T-020..T-023) được thay bằng runner động: `runner/`, `config/labels.json`, `config/overrides.json`. Các nhóm TC chạy từ Excel (`tests/tc.spec.ts`), 28 TC `[Auto: Yes]`, **28/28 xanh 5/5** (`--repeat-each=5`, 2 worker, 5,8 phút); FV-003 là Bug-known chạy với `test.fail` (đúng dự kiến). Bộ smoke P1 (6 TC) chạy 15 giây.
- [x] T-030 UI-001..006 · [x] T-031 FV-001..005 · [x] T-032 BV-001..007 · [x] T-033 UI-006, PV-009, BV-010..016 · [x] T-034 DI-001, DI-002 · [x] T-035 WV-001 · [x] T-036 FV-003 Bug-known
- Chưa có BugID cho FV-003 (T-039). BV-001, BV-007 chờ tester xác nhận thứ tự mặc định (Q11).
