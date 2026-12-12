# Constitution – Nguyên tắc bất biến của dự án automation

Mọi spec, plan, task và đoạn code test phải tuân thủ. Muốn đổi nguyên tắc: sửa file này và ghi vào `docs/project/05-process-log.md`.

## Nguyên tắc

1. **Spec trước, code sau.** Không viết test cho tính năng chưa có `spec.md` đã qua Cổng S.
2. **Hệ thống TEST thực tế là nguồn sự thật cao nhất.** Thứ tự tin cậy: hành vi UI TEST (đã quan sát) › Testcase Excel › BRD/SRS của SLooP (đã cũ, chỉ tham khảo).
3. **Không đoán expected.** TC mơ hồ hoặc mâu thuẫn → `[NEEDS CLARIFICATION]`, hỏi tester/BA; chưa trả lời thì chưa code.
4. **Một TC – một test – một mã.** Giữ nguyên mã TC trong Excel làm tiền tố tên test. Không gộp, không đổi mã.
5. **Không sửa file Excel testcase gốc.** Sai lệch ghi vào mục "Cần cập nhật TC" của spec để tester sửa.
6. **Chỉ role đang có.** Hiện chỉ tài khoản Ops. TC cần role khác → `Blocked`, không giả lập quyền.
7. **Locator chỉ nằm trong `pages/`.** Thứ tự: `getByTestId` › `getByRole` › `getByLabel` › `getByPlaceholder` › `getByText`. Không CSS class, không XPath (ngoại lệ `data-slot`, phải ghi chú).
8. **Test độc lập và không làm bẩn TEST.** Dữ liệu tự tạo có tiền tố `AUTO_` + timestamp; không sửa/xóa dữ liệu của người khác; dữ liệu có sẵn khai báo một chỗ và kiểm tra tồn tại trước khi dùng.
9. **Không `waitForTimeout`, không `test.only`.** Dùng assertion tự chờ.
10. **Bug đã biết không làm đỏ suite sai lý do.** `test.fail()`/`test.fixme()` kèm annotation `bug` và lý do.
11. **Bí mật ngoài Git.** Mật khẩu/token chỉ ở `.env`/Secrets, không in vào log hay report.
12. **Ghi lại quá trình.** Mỗi phiên làm việc cập nhật `docs/project/05-process-log.md`.
13. **Một ngôn ngữ UI cố định: English.** Biến `UI_LANG=en` khai báo ở `config/.env.<env>`; bước `auth.setup` ép app về English và dừng ngay nếu UI không đúng ngôn ngữ. TC dùng đúng nhãn English đang hiển thị trên UI; không dùng nhãn tiếng Việt, không có từ điển đa ngôn ngữ. Dev không thêm `data-testid`, nên phần tử được tìm theo role + nhãn; nhãn trùng thì ghi thêm cột **Vùng** (tab/dialog/bảng); phần tử không có tên truy cập thì khai báo ngoại lệ trong một file riêng, có ghi chú. Kiểm tra song ngữ (nếu cần) là phạm vi riêng, không nằm trong suite chính.
14. **Định dạng TC chạy được (thử nghiệm).** TC viết theo keyword (Mở màn hình, Nhập, Bấm, Chọn, Kiểm tra…) để chính TC là kịch bản chạy, không viết script riêng từng TC (mẫu: `specs/_templates/testcase-keyword.md`). Đang thử với 10–15 TC Partner Search; sau lần thử sẽ rà lại nguyên tắc #7 (vị trí khai báo locator) và #4 (một TC – một test) cho phù hợp.

## Các cổng chất lượng

| Cổng | Khi nào | Điều kiện |
|---|---|---|
| S – Spec | Trước Plan | Mọi TC có trạng thái; nhóm `Ready` không còn `[NEEDS CLARIFICATION]`; chủ dự án duyệt |
| P – Plan | Trước Tasks | Locator đã lấy từ UI thật; dữ liệu nền xác nhận tồn tại; phụ thuộc framework rõ |
| D – Done | Sau Implement | `typecheck` sạch; test pass 5/5 (`--repeat-each=5`); đối chiếu spec; truy vết + log đã cập nhật |

## Ưu tiên khi có xung đột

Constitution › spec đã duyệt › plan › tasks › code. Code không khớp spec là **lỗi của code** (hoặc spec cần sửa có chủ đích), không phải cách để "cho test chạy qua".
