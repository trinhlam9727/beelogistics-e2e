# Kết quả kiểm tra module Tariff (07/12/2026)

Thread "Kiểm tra module Tariff". Câu hỏi của Trinh: "Tariff Draft tại sao không Active được". Môi trường TEST, tài khoản test1. Bug chi tiết (bước tái hiện, kỳ vọng, thực tế) nằm trong `../log-bug-FMS-release-0812.xlsx`, sheet Log bug.

## Luồng thực tế trên TEST

- Màn: `/rate-cost-management/tariff-management` (danh sách: Edit, View Detail, Activate, Deactivate, Clone, Delete), `/create-tariff` (Save Draft + Submit), `/edit-tariff/edit/{tariffRef}` (chỉ có Submit).
- Create → Submit → **Inactive** (không thấy task duyệt hay trạng thái Pending) → Activate → **Active**.
- Tariff lưu Draft, mở lại bằng Edit rồi Submit thì bị chặn ngầm: form có trường bắt buộc ẩn `ratelines[].charge_type_code`, không báo lỗi trên màn. Đây là nguyên nhân "Draft không Active được".
- Activate trực tiếp một Tariff Draft thì server trả cảnh báo "Tariff ID cannot publish.".

## Bug

| Mã | Mức | Tiêu đề | Dữ liệu |
| --- | --- | --- | --- |
| BUG-TRF-01 | Cao | Tariff Draft không Submit được ở màn Edit (bị chặn ngầm) | AUTO\_TRF\_ACT01 (TF\_2612\_0006) |
| BUG-TRF-02 | Trung bình | Activate Tariff Draft báo lỗi khó hiểu "Tariff ID cannot publish." | AUTO\_TRF\_ACT01 |
| BUG-TRF-03 | Thấp | Bộ lọc Status mặc định "Active" nhưng list hiển thị mọi trạng thái | – |

## Câu hỏi BA

Submit Tariff đi thẳng sang Inactive, không tạo yêu cầu duyệt (auth\_status P) như testcase TS-TAR-CRT-SUB-001. Luồng duyệt Tariff còn áp dụng không? (task cũ AUTO\_A9\_TRF01 nay hiện Inactive). Ghi ở sheet "Ghi nhận - câu hỏi BA".

## Dữ liệu để lại trên TEST

- AUTO\_TRF\_ACT01 (TF\_2612\_0006): giữ Draft làm bằng chứng cho BUG-TRF-01/02.
- AUTO\_TRF\_ACT02: Submit → Activate được, sau đó Deactivate (Inactive) để không lọt vào Suggest Rate.
- Cả hai: Standard, POD = GBSOU, Bill of lading 50 USD.

Tariff là P3 trong plan A6 (không chạy toàn bộ đợt này); lần kiểm này chỉ điều tra lỗi Draft không Active theo yêu cầu của Trinh.
