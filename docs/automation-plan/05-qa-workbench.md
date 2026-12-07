# QA Workbench (W.1 Test suite/Test plan, W.2 Test case)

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

## Chạy một suite bằng dòng lệnh (trước khi có nút Run ở W.3)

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

## Các phần tiếp

- W.2: xong (mục Test case ở trên).
- W.3 (15–17/12): nút Run theo suite/plan, log trực tiếp, trang kết quả từ `results.json`.
