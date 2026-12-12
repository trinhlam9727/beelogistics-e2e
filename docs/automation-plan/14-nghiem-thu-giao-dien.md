# Phiếu nghiệm thu giao diện Workbench (U.15, mục 5)

Phiếu dùng cho buổi Trinh tự thử Workbench sau khi chuỗi PR 55 → 58 đã gộp. Làm trong 15 phút, không ai hướng dẫn, không đọc tài liệu trong lúc làm.

**Đạt** khi trả lời đúng ít nhất 4/5 câu và mỗi câu xong dưới 1 phút. Câu nào không đạt thì giám sát ghi thành gap mới (G-xx). Buổi này là nghiệm thu giao diện, không thay cho pilot U.14 với người mới.

## Chuẩn bị (người giám sát làm trước, không tính giờ)

1. Máy đã lấy bản mới nhất của main (sau khi gộp 58). Mở Workbench bằng `mo-workbench.bat`.
2. Chân menu ghi project **FMS (Oxen One)**, môi trường **TEST**.
3. Câu 3 cần chế độ **Nâng cao**: Trinh tự bật bằng PIN ở **1.5 Chế độ & PIN** khi tới câu đó. Thời gian bật PIN tính vào câu 3.
4. Câu 4 cần ít nhất một lần chạy của module Partner trên máy. Nếu chưa có, chạy trước suite "Tất cả testcase tự động – Partner".
5. Mở sẵn đồng hồ bấm giờ. Ghi giờ bắt đầu khi đọc xong câu hỏi, giờ kết thúc khi nói ra câu trả lời.

## Phiếu

Ngày làm: ............ Người làm: Trinh Lâm. Người ghi: ............

| # | Câu hỏi | Bắt đầu (giờ:phút:giây) | Kết thúc | Thời gian (giây) | Trả lời của người làm | Đạt / Không | Chỗ bị vướng (nếu có) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Module nào chưa sẵn sàng, và vì sao? | | | | | | |
| 2 | Quotation đã có những màn nào, mỗi màn bao nhiêu nhãn? Mở xem nhãn của một màn. | | | | | | |
| 3 | Thêm một màn mới, thu nhãn, rồi kiểm lại xem có đủ nhãn không. | | | | | | |
| 4 | Lần chạy gần nhất của Partner được bao nhiêu Pass/Fail? | | | | | | |
| 5 | Đổi mật khẩu một tài khoản test ở đâu? | | | | | | |
| | **Cộng** | | | | | **…/5** | |

Kết luận (khoanh): **Đạt** (≥ 4/5, mỗi câu < 60 giây) / **Chưa đạt**.

Ghi chú chung của người làm (giao diện chỗ nào khó hiểu, từ nào lạ):

...........................................................................................

## Đáp án cho người ghi (người làm không đọc trước)

Đáp án dưới đây là đường đi trên giao diện. Người làm đi đường khác mà vẫn ra đúng câu trả lời trong 60 giây thì vẫn tính Đạt; ghi lại đường đã đi.

| # | Trang trả lời | Cách đọc ra câu trả lời |
| --- | --- | --- |
| 1 | **Tổng quan** (trang mặc định) | Thẻ "🟡🔴 cần xem / phải sửa" cho số module chưa sẵn sàng. Bảng "Từng module" có chip trạng thái (Cần xem, Chưa làm…) và dòng lý do dưới tên module (ví dụ "1 màn chưa có đường dẫn · Chưa chạy lần nào"). Khung "Việc nên làm tiếp" có link đi thẳng tới trang cần sửa. |
| 2 | **1.3 Màn & nhãn**, tab "Danh sách màn" | Chọn Module **Sales**, Submodule **Quotation**: bảng có cột Màn, Số nhãn, Trạng thái. Bấm tên một màn → tab "Nhãn của màn" hiện danh sách nhãn và số testcase dùng mỗi nhãn. |
| 3 | **1.5 Chế độ & PIN** rồi **1.3 Màn & nhãn** | Bật Nâng cao bằng PIN. Ở 1.3 bấm **+ Thêm màn** (góc phải đầu trang), nhập tên và đường dẫn, Lưu. Tick màn vừa thêm, bấm **Thu nhãn**; theo dõi tiến độ từng màn. Xong thì cột Số nhãn và chip Trạng thái của màn đó đổi; bấm tên màn để xem nhãn. Tab "Lịch sử thu nhãn" ghi lần thu vừa rồi. |
| 4 | **Tổng quan**, cột "Lần chạy gần nhất" ở dòng Partner; hoặc **4.2 Kết quả & bug nháp** | Ở 4.2, bảng "Kết quả các lần chạy" có cột Tổng, Pass, Fail; bấm vào lần chạy của Partner để xem bảng theo module và từng testcase. |
| 5 | **1.4 Môi trường & tài khoản** | Khung Tài khoản: ô mật khẩu của vai cần đổi, bấm **Lưu tài khoản** (thấy ô xanh "Đã lưu … ô" góc trên-phải). Muốn kiểm mật khẩu mới: vào **1.7 Kiểm tra máy**, bấm **Đăng nhập và lưu phiên** ở dòng vai đó. Lịch sử cuối trang 1.4 ghi lần đổi (không ghi giá trị mật khẩu). |

## Sau buổi thử

- Người ghi chép kết quả vào sổ giám sát `docs/automation-plan/giam-sat.md` (mục U.15) và checklist giám sát.
- Câu không đạt: tạo gap mới, nêu đúng chỗ vướng người làm đã ghi. Builder sửa, có test giao diện (TC-WB-UI-*) và bước Q-GATE đi đúng đường người dùng, rồi làm lại riêng câu đó.
- Không ghi mật khẩu, PIN hay giá trị tài khoản vào phiếu.
