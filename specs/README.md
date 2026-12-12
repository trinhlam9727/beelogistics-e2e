# Spec-Driven Development (SDD) cho beelogistics-e2e

> Áp dụng cho **dự án automation test**. Spec ở đây mô tả bộ test cần làm gì, không phải mô tả hệ thống SLooP.
> Liên quan: `constitution.md` (nguyên tắc), `_templates/` (mẫu), `../docs/project/` (BRD, SRS, process log).

## 0. File testcase theo module (từ 12/12)

Testcase Excel nằm trong `specs/modules/`, **mỗi submodule một file** (module không có submodule thì một file), mỗi chức năng một sheet `TC-<Chức năng>`. Danh sách module, submodule, file và màn hình khai ở `config/modules.json` (12 module, 30 file). Ví dụ:

| Module › Submodule | File |
| --- | --- |
| Partner | `specs/modules/Partner.xlsx` |
| Rate & Cost › Tariff | `specs/modules/Rate-Cost/Tariff.xlsx` |
| Document › Workspace | `specs/modules/Document/Workspace.xlsx` |

- File chưa có testcase thì chưa có trên đĩa; Workbench tạo khi viết testcase đầu tiên.
- Suite chỉ cần ghi mã TC: Workbench tự tìm file chứa mã đó, suite có TC ở nhiều file thì chạy lần lượt từng file.
- Bản testcase Partner cũ (trước khi gộp vào `specs/modules/Partner.xlsx`) đã bỏ khỏi repo ngày 12/12, xem lại trong lịch sử git nếu cần. `specs/workbench/` là chỗ cũ của file tạo từ Workbench, sẽ gộp vào `specs/modules/` ở Đợt 3.
- Kiểm tra: `npm run lint-modules` (cũng chạy trên CI).

## 1. Ý tưởng

Không viết code test từ Excel một cách trực tiếp. Mỗi **tính năng cần test** (ví dụ Partner Search) đi qua một vòng:

```
Constitution ──► SPECIFY ──► CLARIFY ──► PLAN ──► TASKS ──► IMPLEMENT ──► VERIFY & SYNC
 (một lần)      spec.md      hỏi tester   plan.md   tasks.md   code test      chạy, đối chiếu,
                (làm gì)     / xem UI     (làm thế  (từng      + Page Object  cập nhật spec + log
                                          nào)      việc nhỏ)
```

**Spec là nguồn sự thật của việc automation.** Code test sinh ra từ spec; khi hệ thống đổi hoặc TC sai, sửa **spec trước**, rồi mới sửa code.

Vì BRD/SRS của SLooP và một số TC đã cũ, bước **CLARIFY** là bắt buộc: mọi chỗ TC mâu thuẫn nhau hoặc nghi ngờ lỗi thời phải gắn `[NEEDS CLARIFICATION]` và được tester/BA xác nhận (hoặc quan sát trên UI TEST) trước khi code.

## 2. Cấu trúc thư mục

```
specs/
├── README.md                  # file này
├── constitution.md            # nguyên tắc bất biến
├── _templates/
│   ├── spec.md                # mẫu spec
│   ├── plan.md                # mẫu plan
│   └── tasks.md               # mẫu tasks
└── <tính-năng>/               # ví dụ partner-search
    ├── spec.md                # LÀM GÌ  (người đọc: QA, tester, BA)
    ├── plan.md                # LÀM THẾ NÀO (locator, Page Object, dữ liệu, file)
    └── tasks.md               # DANH SÁCH VIỆC (checkbox, có mã TC)
```

Một thư mục = một tính năng đủ nhỏ (khoảng 20–60 TC). Module lớn tách nhiều tính năng (Partner → `partner-search`, `partner-create-update`).

## 3. Các bước chi tiết

### Bước 1 – SPECIFY (viết spec.md)

- Đầu vào: sheet TC trong Excel, quan sát UI TEST.
- Việc làm: gom TC theo yêu cầu, viết yêu cầu kiểm thử (FR), kịch bản Given/When/Then, **phân loại từng TC**.
- Mỗi TC có đúng **một trạng thái**:

| Trạng thái | Ý nghĩa | Hành động |
|---|---|---|
| `Ready` | Rõ ràng, Ops chạy được, không nghi ngờ | Viết test |
| `Clarify` | TC mâu thuẫn/nghi lỗi thời | Hỏi tester, chưa code |
| `Blocked` | Cần role/dữ liệu chưa có | `test.skip` hoặc chưa làm |
| `Bug-known` | Manual FAIL hoặc bug đã biết | `test.fail`/`test.fixme` + BugID |
| `Manual-only` | Email/PDF/DB/đa người dùng… | Không tự động hóa, ghi lý do |
| `Done` | Có test, pass 5/5, đã đối chiếu | Cập nhật bảng truy vết |

- **Không đoán expected.** Nếu TC mơ hồ → `Clarify`.

**Cổng S (Spec Gate):** không còn `[NEEDS CLARIFICATION]` ở nhóm `Ready`; chủ dự án duyệt.

### Bước 2 – CLARIFY

- Mở UI TEST (codegen/UI Mode) đối chiếu từng mục `Clarify`.
- Ghi kết quả ngay trong spec (mục "Quyết định làm rõ") và chuyển trạng thái TC: `Ready` / `Bug-known` / `Manual-only`.
- Nếu hệ thống khác TC: **không tự sửa Excel**; ghi vào danh sách "Cần cập nhật TC" để tester sửa.

### Bước 3 – PLAN (viết plan.md)

- Locator thật (từ codegen), Page Object cần tạo/sửa, dữ liệu test, cấu trúc file spec, tag, phụ thuộc framework (auth Ops, fixtures).
- **Cổng P:** locator đã lấy đủ; dữ liệu nền đã xác nhận tồn tại trên TEST.

### Bước 4 – TASKS (viết tasks.md)

- Chia thành việc nhỏ (≤ nửa ngày), mỗi việc nêu **mã TC** và **tiêu chí xong**.
- Việc nền (framework) đặt trước; việc có thể chạy song song đánh dấu `[P]`.

### Bước 5 – IMPLEMENT

- Làm theo thứ tự tasks. Mỗi test: tên `<Mã TC> <mô tả>`, tag, `test.step` theo bước TC, assertion lấy từ Expected trong spec.
- Locator chỉ trong `pages/`. Dữ liệu trong `test-data/`.

### Bước 6 – VERIFY & SYNC

- `npx playwright test -g "<Mã TC>"` rồi `--repeat-each=5`.
- Đối chiếu kết quả với spec: lệch → quay lại bước 1–2 (sửa spec), không "vá" test cho khớp.
- Cập nhật: trạng thái TC trong `spec.md`, `tasks.md` (tick), `docs/project/05-process-log.md`, chạy `npm run suite-matrix`.

**Cổng D (Done Gate):** theo `docs/conventions.md` mục 7 + trạng thái TC trong spec đã là `Done`.

## 4. Quy tắc đặt tên

| Thứ | Quy ước |
|---|---|
| Thư mục tính năng | `kebab-case`, ví dụ `partner-search` |
| Mã yêu cầu trong spec | `FR-<TÍNH_NĂNG>-<nn>`, ví dụ `FR-PS-01` |
| Mã kịch bản | **Giữ nguyên mã TC trong Excel** (`TC-PRS-FV-001`) |
| Mã làm rõ | `CL-<nn>` trong từng spec |
| Mã task | `T-<nnn>` |
| File test | `tests/<module>/<hành-động>-<đối-tượng>.spec.ts` |

## 5. Cách làm việc với Claude theo SDD

Mỗi bước là một yêu cầu riêng, tham chiếu file, không để Claude nhảy cóc:

| Bước | Câu lệnh gợi ý |
|---|---|
| Specify | "Đọc `specs/constitution.md` và `specs/_templates/spec.md`. Viết `specs/<tính-năng>/spec.md` từ sheet `<tên sheet>` trong `<file Excel>`." |
| Clarify | "Liệt kê các mục `Clarify` trong spec và câu hỏi cho tester." |
| Plan | "Dựa trên spec đã duyệt, viết `plan.md`. Chưa viết code." |
| Tasks | "Sinh `tasks.md` từ plan, chia việc ≤ nửa ngày." |
| Implement | "Thực hiện task T-010 đến T-014 theo spec và constitution." |
| Verify | "Chạy các test của task đó, đối chiếu spec, cập nhật trạng thái TC và process log." |

## 6. Khi nào được bỏ qua quy trình

Không bỏ qua. Việc rất nhỏ (sửa một locator hỏng) vẫn phải cập nhật plan/spec nếu hành vi UI đổi; còn thay đổi chỉ trong `pages/` mà không đổi hành vi thì chỉ cần ghi process log.

## 7. Trạng thái các tính năng

| Tính năng | Spec | Clarify | Plan | Tasks | Implement |
|---|---|---|---|---|---|
| `partner-search` | Bản nháp 0.1 | Chờ trả lời | Bản nháp | Bản nháp | Chưa bắt đầu |
| `partner-create-update` | Chưa | | | | |
| `inquiry-*` | Chưa (chờ chốt tài khoản) | | | | |
