# QA Workbench (W.1: Test suite và Test plan)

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

## Các phần tiếp

- W.2 (10–12/12): form tạo/sửa TC keyword ghi vào Excel, dropdown Hành động/Component/Tên từ catalog, lint trên form.
- W.3 (15–17/12): nút Run theo suite/plan, log trực tiếp, trang kết quả từ `results.json`.
