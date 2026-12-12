# Project demo (web mẫu trên máy)

Project mẫu cho bộ automation dùng chung: **chỉ có file cấu hình, web mẫu và Excel**, không có dòng mã test nào.
Dùng để thử lõi `@qa/core` (tiêu chí (a) của file 09), làm mẫu khi mở project mới, và để người mới tập mà không đụng hệ thống thật.

## Có gì

| File | Để làm gì |
|---|---|
| `project.json` | Tên, môi trường test (`http://127.0.0.1:4310`), vai `user` (biến DEMO_USER, DEMO_PASS), cách đăng nhập, `localApp` (web mẫu trong `app/`, cổng 4310) |
| `app/` | Web mẫu: đăng nhập, Customers (ô Customer Name, ô chọn City, nút Search, bảng), New customer. Nhận mọi tài khoản không trống, trừ mật khẩu `wrong` (giả lập sai mật khẩu cho test hành trình Q-GATE); dữ liệu lưu trong trình duyệt |
| `config/modules.json` | Module CUSTOMER, màn Customer List và Customer Create |
| `config/harvest.json`, `config/labels.json` | Màn cần thu nhãn và nhãn đã thu (bằng `qa harvest-labels`) |
| `specs/modules/Customer.xlsx` | 2 testcase: TC-CUSTOMER-001 lọc City Hanoi, TC-CUSTOMER-002 tìm tên không có |
| `qa/suites.json`, `qa/plans.json` | Rỗng; Workbench tự có suite ALL-CUSTOMER theo module |
| `config/.env.example` | Mẫu file máy; chép thành `config/.env.test` và điền DEMO_USER, DEMO_PASS bất kỳ |

## Chạy

Trong repo (sau `cai-dat.bat demo` hoặc `npm ci`):

```
cd projects/demo
copy config\.env.example config\.env.test   (rồi điền DEMO_USER, DEMO_PASS)
node ../../core/bin/qa.js test               (chạy 2 TC; web mẫu tự bật)
node ../../core/bin/qa.js workbench          (mở Workbench cho project demo)
```

Hoặc `mo-workbench.bat demo` ở gốc repo. Web mẫu tự bật khi chạy test hay mở Workbench; muốn mở riêng để xem: `node ../../core/bin/qa.js app`.

Ngoài repo (gói JS): `npm run core:pack` ở gốc repo ra `dist/qa-core-<version>.tgz`; trong thư mục project mới chạy `npm i <file .tgz> @playwright/test`, rồi `npx qa test`.

## Làm project mới từ demo

Chép cả thư mục sang `projects/<tên>`, đổi `name`, `title`, cổng/địa chỉ trong `project.json`, tên biến tài khoản, rồi thay `app/` bằng web thật (bỏ `localApp`) và viết testcase trên Workbench. Không cần sửa gì trong `core/` (đã kiểm bằng TC-DEMO-03).
