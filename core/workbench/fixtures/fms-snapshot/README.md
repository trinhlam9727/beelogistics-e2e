# Ảnh chụp dữ liệu project FMS cho unit test lõi (G-39)

Unit test của lõi chạy trên bản sao **đóng băng** này, không đọc dữ liệu thật ở `projects/fms/`.
Nhờ vậy QA thêm màn, testcase, suite hay plan ở `projects/fms/` thì unit test không đỏ.

- Chụp từ `projects/fms/` trên main ngày 13/12/2026 (sau PR 51).
- Mỗi lần chạy test, `use-test-project.ts` chép thư mục này sang thư mục tạm rồi chạy ở đó: test ghi file không đụng tới bản chụp.
- Tính hợp lệ của dữ liệu thật vẫn được kiểm ở CI bằng `lint-qa`, `lint-modules` và test TC-CORE-S04 (chỉ kiểm tính chất, không kiểm con số).
- Chỉ chụp lại khi một test cần dữ liệu mới; chụp lại thì sửa các con số kỳ vọng trong test cho khớp và ghi ngày ở đây.
