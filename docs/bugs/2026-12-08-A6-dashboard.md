# Lỗi Dashboard (A6, 08/12/2026)

Kiểm trên TEST https://oxenone-admin.alfinac.com/ lúc 12:15 08/12 bằng test1, chỉ đọc. Bộ lọc Dashboard để mặc định 01–08/12.

| Mã | Mức | Màn | Mô tả | Dữ liệu |
| --- | --- | --- | --- | --- |
| BUG-DSH-01 | Trung bình | Dashboard, thẻ ACTIVE QUOTATION | Thẻ hiện 169 "Quotations in progress", bằng tổng mọi quotation kể cả 17 CLOSED. Màn Quotation tự đếm Open Quotations = 152 | Kanban: NEW 18, PRICING 41, QUOTATION 1, NEGOTIATION 92, CLOSED 17 |
| BUG-DSH-02 | Trung bình | Dashboard, thẻ ACTIVE SHIPMENTS | Thẻ hiện 95 "Running shipments", bằng tổng mọi shipment kể cả 3 CLOSED. Kỳ vọng không đếm shipment đã đóng hoặc hủy | Shipment Search: CREATED 92, CLOSED 3 |
| BUG-DSH-03 | Trung bình | Dashboard, thẻ ACTIONABLE BOOKING | Thẻ hiện 122 "Bookings awaiting confirmation", bằng tổng mọi Order (Confirmed 70, Ready 26, Draft 14, Cancelled 4, Submitted 4, Received 4). Số chờ xác nhận thực tế nhỏ hơn nhiều (Order Submitted/Received 8, hoặc BC Draft 14) | Order Search 122; Booking confirm 103 |
| BUG-DSH-04 | Cần dev xem | Revenue (AR) | Total revenue 5.945.172.074.482 VND trong khi Estimated 321.608.645.345 và Actual 321.630.539.278; Invoiced 4,14T nhưng Collected 220 triệu, Outstanding 446 triệu. Các ô không cộng khớp với nhau; thẻ Dashboard lấy theo số này | /accounting/ar-revenue, View currency VND |

Ghi nhận thêm (chưa log): màn Quotation có cột NEGOTIATION 92 nhưng ô Awaiting Customer = 4; Open Pipeline 1.747.166.675.821.145 VND.
