# Partner: bốn tab gửi sai `version_num` khi lưu (QC-18)

| Mục | Nội dung |
|---|---|
| Ngày | 2026-11-30 |
| Môi trường | `https://oxenone-admin.alfinac.com/`, role Operation |
| Mức độ đề xuất | High: có thể ghi đè dữ liệu người khác vừa sửa |
| Trạng thái | Chủ dự án đã duyệt hướng sửa; chưa có BugID, chưa sửa |

## 1. Hiện tượng

Partner `AUTCUSSGN` đang ở version 2. Mở Edit Partner, bấm lưu từng tab và xem yêu cầu gửi đi (yêu cầu bị chặn tại trình duyệt, không ghi dữ liệu):

| Tab | API lưu | Đọc được | Gửi đi | Kết quả |
|---|---|---|---|---|
| General Info | `update-general-info` | 2 | 2 | Đúng |
| Address | `update-address` | 2 | 0 | Sai |
| Contact | `update-contact` | 2 | 0 | Sai |
| Financial Profile | `update-financial-profile` | 2 | 0 | Sai |
| Operation Config | `update-operation-config` | 2 | 0 | Sai |

Phía máy chủ: ngày 2026-11-30 đã lưu thật một liên hệ, yêu cầu gửi `version_num = 0` khi Partner ở version 1 và máy chủ **vẫn nhận**, rồi tăng lên 2. Máy chủ của Address, Financial Profile, Operation Config chưa kiểm.

## 2. Yêu cầu

`SRS.AI-Partner-Mgmt-v.1.0.0.md`: khi cập nhật, so `version_num` gửi lên với `pttb_partner.version_num`; khác thì trả `VERSION_CONFLICT`; đúng thì lưu và tăng 1. Một Partner dùng chung một số phiên bản (không làm phiên bản riêng từng tab).

## 3. Sửa giao diện

Nguyên nhân đọc được từ source `bee-sloop-admin` (commit `280aefe`, 2026-06-26): biến phiên bản của tab khởi tạo bằng 0, yêu cầu lưu lấy biến này, còn số đọc về chỉ ghi vào form.

Đường dẫn gốc: `src/pages/partner/create-partner/`.

| Tab | Biến khởi tạo 0 | Dùng khi lưu | Nơi nhận dữ liệu đọc về |
|---|---|---|---|
| Address | `index.tsx:28` `addressVersion` | `components/address/index.tsx:497` | `components/address/index.tsx:538` |
| Contact | `index.tsx:29` `contactVersion` | `components/contact/index.tsx:642` | `components/contact/index.tsx:685` |
| Financial Profile | `components/financial-profile/index.tsx:35` | cùng file, dòng 257 | cùng file, dòng 147 |
| Operation Config | `components/operation-config/index.tsx:32` | cùng file, dòng 209 | cùng file, dòng 122 |

- Ở nơi nhận dữ liệu đọc về, cập nhật luôn biến phiên bản (`addressVersionCb(d.version_num)`, tương tự cho ba tab còn lại). Tab General Info đã làm theo cách này.
- Số phiên bản gửi đi phải đi cùng dữ liệu đang hiện trên form. Sau khi lưu một tab, tab khác phải đọc lại dữ liệu trước khi lưu, nếu không người dùng sẽ gặp `VERSION_CONFLICT` do chính mình gây ra. Cần thử: lưu Address, sang Contact, lưu tiếp.

## 4. Sửa máy chủ

- Cả năm API lưu so `version_num` với `pttb_partner.version_num`; lệch thì trả `VERSION_CONFLICT`, không ghi gì.
- Lưu thành công thì tăng 1 và trả số mới.
- Mã xử lý Partner không có trong source `bee-sloop-api` đang có, nên chưa chỉ được vị trí sửa.

## 5. Thứ tự triển khai

Triển khai giao diện và máy chủ cùng lúc, hoặc giao diện trước. Nếu máy chủ siết trước, mọi lần lưu ở bốn tab trên sẽ bị từ chối vì giao diện vẫn gửi 0.

## 6. Nghiệm thu

Testcase trong `specs/TestCase Partner - updated2.xlsx`, sheet `TC-CreateUpdate`:

| TC | Kiểm | Hiện tại |
|---|---|---|
| DI-011 | General Info gửi đúng phiên bản | Đúng (kiểm lại sau khi sửa) |
| DI-007..010 | Address, Contact, Financial Profile, Operation Config gửi đúng phiên bản | Lỗi |
| BV-007 | General Info: phiên bản cũ bị từ chối | Chưa chạy |
| BV-021..024 | Bốn tab còn lại: phiên bản cũ bị từ chối | Chưa chạy; Contact đã thấy máy chủ nhận số sai |
| DI-004 | Mỗi lần lưu tăng 1 | Mới kiểm một lần |

DI-007..011 chạy tay và **phải chặn yêu cầu trong DevTools trước khi bấm lưu**, nếu không dữ liệu được ghi thật.
