# Thiết kế mã (code design) – runner chạy testcase từ Excel

Bản nháp 0.1 – 2026-11-21. **Chưa có code runner**; tài liệu này là bản vẽ. Phần đã có code: `tools/lib/steps.ts`, `tools/lib/catalog.ts`, `tools/lint-tc.ts`, `config/labels.json`, `config/flows.json`.
Liên quan: `docs/runner-design.md` (ý tưởng runner động), `docs/project/04-implementation-plan.md` (kế hoạch).

## 1. Nguyên tắc thiết kế mã

1. **Dữ liệu điều khiển, mã chỉ là cơ chế.** Thêm TC, nhãn, luồng, màn hình là sửa dữ liệu, không sửa mã.
2. **Mọi thứ mở rộng là plugin nhỏ** (keyword, adapter, chiến lược tìm phần tử), đăng ký vào registry.
3. **Một mô hình trung gian (IR) duy nhất** cho bước: lint, chạy, dry-run, xuất phiếu chạy tay đều dùng chung.
4. **Lỗi có loại.** Mỗi lỗi biết nó là lỗi của người viết, dữ liệu, giao diện hay hạ tầng, để báo cáo phân loại fail đúng.
5. **Không chờ cố định.** Dựa vào tự chờ của Playwright và các điều kiện quan sát được. Cấm `waitForTimeout`.
6. **Kiểm thử được mã của chính runner** bằng trang HTML mẫu, không cần môi trường TEST.
7. **TypeScript strict, không `any`**, hàm thuần khi có thể, không biến toàn cục.

## 2. Các lớp và quan hệ phụ thuộc

```
tools/ (CLI)          tests/tc.spec.ts (spec động)
   │                          │
   └───────────┬──────────────┘
               ▼
        runner/core         ←  điều phối: nạp TC, chạy bước, thu kết quả
        │      │      │
        ▼      ▼      ▼
   excel/   keywords/  report/
        │      │
        ▼      ▼
     resolver/  adapters/
        │
        ▼
   config/ (labels, flows, screens, overrides) · data/ (token, test-data)
```

Quy tắc phụ thuộc: lớp trên gọi lớp dưới, không ngược lại. `keywords/` chỉ gọi `resolver/` và `adapters/`. `report/` chỉ nhận kết quả, không gọi Playwright.

## 3. Bố cục thư mục đích

```
runner/
  core/
    types.ts          Step, TestCase, RunContext, StepResult, TestResult
    registry.ts       đăng ký và tìm keyword theo (hành động, component)
    ir.ts             dòng chữ → Step đã chuẩn hóa (dùng lại tools/lib/steps.ts)
    flows.ts          mở rộng luồng
    errors.ts         UserError, PendingError, DataError, UiError, InfraError
    runner.ts         chạy một TestCase: vòng lặp bước, phân loại lỗi, thu kết quả
  excel/
    reader.ts         đọc sheet TC-*, cột theo tên tiêu đề
    result-writer.ts  ghi bản sao có kết quả (không sửa file gốc)
  keywords/           mỗi file một keyword hoặc một nhóm nhỏ
    open.ts  input.ts  select.ts  tick.ts  click.ts
    check-has.ts  check-table.ts  check-field.ts  check-enabled.ts
    close.ts  call-flow.ts
  resolver/
    locate.ts         locate(ctx, component, name, scope) → Locator
    strategies/       override.ts  role.ts  label.ts  placeholder.ts  text.ts
  adapters/           table.ts  select.ts  tabs.ts  menu.ts  pagination.ts  dialog.ts
  report/
    html.ts  xlsx-result.ts  bug-draft.ts  summary.ts  manual-sheet.ts
  data/
    tokens.ts         {rand} {today} {env.X}
    test-data.ts      dữ liệu mẫu, kiểm tiền điều kiện
config/
  labels.json  flows.json  screens.json  overrides.json
tools/
  lint-tc.ts  harvest-labels.ts  dry-run.ts  export-manual-sheet.ts  gen-docs.ts
tests/
  setup/auth.setup.ts
  tc.spec.ts          spec động duy nhất
  unit/               kiểm thử mã của runner với HTML mẫu
```

## 4. Mô hình dữ liệu chính

```ts
type Action = 'Mở' | 'Nhập' | 'Chọn' | 'Tick' | 'Bỏ tick' | 'Bấm' | 'Kiểm tra' | 'Đóng' | 'Gọi';

interface Step {            // đã có trong tools/lib/steps.ts
  action: Action;
  component?: string;       // do QA ghi hoặc suy ra từ danh mục nhãn
  name: string;
  data: string;
  raw: string;              // dòng gốc trong Excel, dùng làm tên bước trong báo cáo
  line: number;
  pending?: boolean;        // còn [?: …]
  viaFlow?: string;
}

interface TestCase {
  id: string; sheet: string; row: number;
  summary: string; priority: 'P1' | 'P2' | 'P3'; role?: string;
  auto: boolean; tags: string[];
  serialGroup?: string; dependsOn?: string[];   // đọc từ thẻ trong Note
  steps: Step[];
  expectedText: string;     // cột Expected Results, để hiển thị
}

interface RunContext {
  page: Page;
  tc: TestCase;
  vars: Map<string, string>;
  catalog: Catalog; overrides: Overrides; screens: Screens;
  log: (msg: string) => void;
}

interface KeywordHandler {
  id: string;
  action: Action;
  components: string[];
  validate(step: Step, cat: Catalog): Issue[];       // dùng chung với lint
  run(ctx: RunContext, step: Step): Promise<void>;
  describe(step: Step): string;                       // dùng cho dry-run và phiếu chạy tay
  manual(step: Step): string;                         // câu hướng dẫn chạy tay
}
```

Mỗi keyword có `validate`, `run`, `describe` và `manual` cùng một nơi, nên lint, chạy, dry-run và phiếu chạy tay luôn khớp nhau.

## 5. Luồng thực thi

```
1  nạp cấu hình (labels, flows, screens, overrides) và file Excel
2  reader.readTestCases() → TestCase[]   (chỉ [Auto: Yes], lọc theo --tc, thẻ, module)
3  lint nhanh toàn bộ: có lỗi (error) thì dừng, in danh sách, không chạy
4  tc.spec.ts: với mỗi TestCase tạo test('<ID> <Summary>') trong test.describe (serial nếu có nhóm)
5  mỗi bước: test.step(step.raw) { registry.find(action, component).run(ctx, step) }
6  lỗi bắt trong runner.ts, gắn loại (UserError, DataError, UiError, InfraError), ghi StepResult
7  sau khi chạy xong: result-writer ghi bản sao Excel; html.ts và summary.ts tạo báo cáo; bug-draft.ts soạn bug cho TC fail do UiError
```

### Hàm tìm phần tử (resolver)

```ts
async function locate(ctx: RunContext, component: string, name: string, scope?: string): Promise<Locator> {
  const root = scope ? scopeRoot(ctx, scope) : ctx.page;        // vùng, tab, hộp thoại
  for (const strategy of strategiesFor(component)) {            // override → role → label → placeholder → text
    const loc = strategy(root, name, ctx);
    const n = await loc.count();
    if (n === 1) return loc;
    if (n > 1) throw new UiError(ambiguousMessage(component, name, scope, await describeAll(loc)));
  }
  throw new UiError(notFoundMessage(component, name, scope, suggestFromCatalog(ctx, name)));
}
```

Không tìm thấy hoặc trùng nhiều thì dừng và báo kèm gợi ý, không đoán.

### Ví dụ một keyword

```ts
export const inputText: KeywordHandler = {
  id: 'nhap.input',
  action: 'Nhập',
  components: ['input text', 'input number', 'input date', 'textarea'],
  validate: (s, cat) => validateLabel(s, cat),
  async run(ctx, s) {
    const el = await locate(ctx, s.component!, s.name, scopeOf(s));
    await el.fill(resolveTokens(ctx, s.data === '(để trống)' ? '' : s.data));
  },
  describe: (s) => `Nhập "${s.data}" vào ô ${s.name}`,
  manual: (s) => `Gõ ${s.data} vào ô ${s.name}`,
};
```

### Adapter bảng (dùng cho mọi màn hình)

```ts
interface TableAdapter {
  columns(): Promise<string[]>;
  rows(): Promise<Record<string, string>[]>;            // theo tên cột
  selectRow(column: string, value: string): Promise<void>;
  totalAcrossPages(): Promise<number>;
  isEmpty(): Promise<boolean>;
  isSortedDesc(column: string, cmp: Collation): Promise<boolean>;
}
```

`Collation` mô phỏng thứ tự của hệ thống (ví dụ `_` thấp hơn chữ và số), cấu hình được.

## 6. Phân loại lỗi

| Loại | Ví dụ | Báo cáo gắn nhãn | Hành động |
|---|---|---|---|
| UserError | Sai cú pháp, nhãn không có trong danh mục | "Cần sửa TC" | Lint chặn trước khi chạy |
| PendingError | Còn `[?: …]` | "Chờ trả lời" | Bỏ qua, không tính fail |
| DataError | Partner mẫu không còn, dữ liệu `AUTO_` sai trạng thái | "Thiếu dữ liệu" | Dừng TC, nêu dữ liệu cần |
| UiError | Không thấy phần tử, giá trị hiển thị khác mong đợi | "Nghi bug" | Soạn bug nháp, QA xác nhận |
| InfraError | Hết thời gian, mạng, đăng nhập hết hạn | "Hạ tầng" | Chạy lại một lần, đánh cờ không ổn định |

Phân loại này giúp đạt mục tiêu "fail là do hệ thống, không phải do test" (G3).

## 7. Cấu hình

| File | Nội dung | Ai sửa |
|---|---|---|
| `labels.json` | Màn hình → phần tử (nhãn, component, vùng), tùy chọn dropdown, mẫu ô lọc nhanh | Công cụ `harvest-labels` sinh, người duyệt |
| `flows.json` | Luồng: tham số, bước | Automation |
| `screens.json` | Màn hình → menu, URL, mốc "đã tải xong" | Automation |
| `overrides.json` | Phần tử khó → locator, kèm lý do | Automation |

Phần tử khó đã biết trên Partner: dropdown Status và Company Type (nhãn không gắn với ô), nút trang trước/sau (không tên), ô lọc nhanh từng cột (không tên), ô chọn Show/Hide column (chưa quan sát).

## 8. Báo cáo và bằng chứng

- Tên bước trong báo cáo HTML bằng dòng gốc trong Excel.
- Ảnh và trace khi fail (cấu hình Playwright `trace: on-first-retry`, `screenshot: only-on-failure`).
- Bản sao Excel: thêm cột kết quả, thời gian, loại lỗi, thông báo; tô màu; **không sửa file gốc** (Constitution #5).
- Che giá trị nhập cho ô mật khẩu trong mọi báo cáo.

## 9. Kiểm thử chính runner

- **Unit:** parser, lint, mở rộng luồng, gợi ý nhãn, `Collation`, token (chạy bằng Node, không cần trình duyệt).
- **Component:** adapter và resolver chạy trên trang HTML mẫu (`page.setContent`) dựng lại markup thật của app: combobox kiểu base-ui và kiểu `button[role=combobox]`, bảng, tab, menu, checkbox `aria-checked`.
- **Hợp đồng:** vài TC mẫu chạy trên TEST (BV-003..005, đọc-chỉ) làm kiểm tra khói; đây là nơi phát hiện UI đổi.
- Mọi thay đổi runner phải qua `npm run typecheck`, unit, component trước khi vào nhánh chính.

## 10. Quy ước

- Tên tệp kebab-case; tên keyword trong mã là mã định danh tiếng Anh, tên người dùng thấy là tiếng Việt.
- Thông báo lỗi tiếng Việt, nêu: TC, dòng bước, nhãn, màn hình, gợi ý.
- Mỗi keyword mới kèm: `validate`, `run`, `describe`, `manual`, ví dụ trong Keywords, một test component.
- Không `waitForTimeout`, không `test.only`, không CSS class/XPath (ngoại lệ `data-slot` trong `overrides.json`, có ghi chú).
- Bí mật chỉ đọc từ `env`, không nhận từ Excel.

## 11. Điểm mở rộng

| Muốn thêm | Làm gì |
|---|---|
| Keyword mới | Thêm một file trong `keywords/`, đăng ký, thêm ví dụ |
| Loại component mới (ví dụ input date) | Thêm chiến lược trong `resolver/strategies/` hoặc một adapter, thêm vào danh sách component |
| Màn hình mới | Chạy `harvest-labels`, thêm vào `screens.json` |
| Luồng mới | Thêm vào `flows.json` |
| Nguồn TC khác (ví dụ định dạng một bước một dòng của bộ KDT cũ) | Thêm một reader trong `excel/` trả về cùng `TestCase[]` |
| Kiểm tra bằng API | Thêm keyword `Gọi API` dùng `request` của Playwright (giai đoạn sau) |
