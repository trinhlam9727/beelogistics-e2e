# Enterprise HTML Mockup — Design System

> Tài liệu chuẩn hoá **tiêu chuẩn thiết kế giao diện** cho các màn hình HTML mockup enterprise.
>
> **Phạm vi:** chỉ quy định visual design, design tokens, component, interaction state, accessibility và các nguyên tắc trình bày giao diện.
>
> **Không thuộc phạm vi của tài liệu này:** nghiệp vụ, workflow, trạng thái nghiệp vụ cụ thể, danh sách field, tên field, data model, validation nghiệp vụ, layout/section cụ thể của từng chức năng, dữ liệu mẫu, quyền người dùng hoặc quy tắc xử lý của một domain.
>
> Khi tái sử dụng Design System này, prompt của từng màn hình phải cung cấp trực tiếp các thông tin nghiệp vụ, trường dữ liệu và layout cần mockup.

- Theme: **Light**
- Primary color: **`#df761d`**
- Token source: `css/styles.css` (khối `:root`)
- Phiên bản: **2.0.0**

---

## 1. Phạm vi và nguyên tắc thiết kế

### 1.1. Nguyên tắc

| # | Nguyên tắc | Quy định |
|---|---|---|
| 1 | **Data first** | Giao diện enterprise ưu tiên mật độ thông tin. Padding vừa đủ, không dùng phong cách "airy" như marketing site. |
| 2 | **Ít màu** | Primary chỉ dùng cho hành động chính và trạng thái active. Semantic color chỉ dùng khi mang ý nghĩa trạng thái. Phần còn lại là neutral. |
| 3 | **Nhất quán** | Cùng một loại thông tin phải dùng cùng một component và cùng một cách trình bày. |
| 4 | **Rõ trạng thái** | Control cần thể hiện đầy đủ default / hover / focus / disabled / error khi trạng thái đó có ý nghĩa. |
| 5 | **Không mất context** | Modal overlay làm mờ nhưng vẫn giữ context của màn hình cha. Modal lồng nhau tăng z-index, không thay thế màn hình cha. |
| 6 | **Feedback tức thì** | Hành động async phải có loading state và feedback kết quả phù hợp. |

### 1.2. Nguyên tắc tách Design System khỏi màn hình

Prompt yêu cầu tạo từng màn hình phải tự định nghĩa:

- Mục đích và nghiệp vụ của màn hình.
- Danh sách field, kiểu dữ liệu và trạng thái dữ liệu.
- Quy tắc validation nghiệp vụ.
- Workflow và business status.
- Layout cụ thể: header, section, card, tab, table, modal, panel...
- Nội dung, label, dữ liệu mẫu và hành động nghiệp vụ.
- Quan hệ giữa các màn hình hoặc modal nếu có.

Design System này chỉ cung cấp **cách giao diện phải được render**, không quyết định **màn hình phải có gì**.

---

# 2. Color Palette

## 2.1. Primary

| Token | Hex | Dùng cho |
|---|---|---|
| `--color-primary` | `#df761d` | Button primary, link, active state, focus-related emphasis |
| `--color-primary-hover` | `#c96613` | Hover của primary action/link |
| `--color-primary-active` | `#ad560c` | Trạng thái active/pressed |
| `--color-primary-soft` | `#fdf3e9` | Selected row, soft brand background, active background |
| `--color-primary-softer` | `#fef9f4` | Hover nhẹ của table row/list item |
| `--color-primary-border` | `#f3c99b` | Border của vùng primary-soft |
| `--color-primary-ring` | `rgba(223,118,29,.22)` | Focus ring |
| `--color-on-primary` | `#ffffff` | Text/icon trên nền primary |

## 2.2. Neutral / Surface

| Token | Hex | Dùng cho |
|---|---|---|
| `--color-bg` | `#f4f5f7` | Nền app |
| `--color-surface` | `#ffffff` | Card, modal, table, surface chính |
| `--color-surface-alt` | `#fafbfc` | Section header, table header, modal footer |
| `--color-surface-sunken` | `#f0f2f5` | Input read-only / disabled và vùng recessed |
| `--color-border` | `#dfe3e8` | Border mặc định |
| `--color-border-strong` | `#c4cad2` | Border hover / divider nhấn |
| `--color-border-subtle` | `#eceef1` | Divider nhẹ trong table/list |
| `--color-overlay` | `rgba(23,28,36,.45)` | Modal backdrop |

## 2.3. Text

| Token | Hex | Dùng cho |
|---|---|---|
| `--color-text` | `#1f2733` | Text chính, value, heading |
| `--color-text-secondary` | `#5b6675` | Label, mô tả phụ |
| `--color-text-muted` | `#8b95a3` | Placeholder, caption, empty state |
| `--color-text-disabled` | `#a9b1bc` | Control disabled |
| `--color-text-inverse` | `#ffffff` | Text trên nền đậm |

## 2.4. Semantic

Semantic color chỉ được dùng để truyền tải **ý nghĩa trạng thái**, không dùng làm màu trang trí.

| Trạng thái | Main | Nền nhạt | Border |
|---|---|---|---|
| Success | `--color-success` `#1f9254` | `--color-success-soft` `#e8f6ee` | `#b6e2c8` |
| Warning | `--color-warning` `#c77700` | `--color-warning-soft` `#fdf4e3` | `#f2d9a8` |
| Error | `--color-error` `#d13438` | `--color-error-soft` `#fdecec` | `#f4bcbe` |
| Info | `--color-info` `#0a6ed1` | `--color-info-soft` `#eaf3fc` | `#b6d6f4` |
| Neutral | `--color-neutral` `#5b6675` | `--color-neutral-soft` `#eef0f3` | `#d8dce2` |

**Không quy định mapping semantic color → business status.** Mapping cụ thể phải do prompt của màn hình cung cấp.

---

# 3. Typography

```css
--font-sans: "Inter", "Segoe UI", -apple-system, "Helvetica Neue", Arial, sans-serif;
--font-mono: "JetBrains Mono", "SF Mono", "Consolas", monospace;
```

`--font-mono` dùng cho các giá trị có tính chất **code/identifier** khi màn hình yêu cầu.

| Vai trò | Token | Size / Line-height | Weight |
|---|---|---|---|
| Page title | `--fs-h1` | 20px / 28px | 600 |
| Section title | `--fs-h2` | 15px / 22px | 600 |
| Sub title | `--fs-h3` | 14px / 20px | 600 |
| Body | `--fs-body` | 13px / 20px | 400 |
| Body strong | `--fs-body` | 13px / 20px | 600 |
| Label | `--fs-label` | 12px / 16px | 500 |
| Caption | `--fs-caption` | 11px / 16px | 400 |
| Badge | `--fs-badge` | 11px / 16px | 600 |

### Quy tắc

- Không dùng quá 3 cỡ chữ trong một khối giao diện.
- Label form luôn đặt phía trên input; không dùng placeholder thay cho label.
- Số liệu nên căn phải và dùng `font-variant-numeric: tabular-nums`.

---

# 4. Spacing

Thang spacing cơ sở: **4px**.

| Token | px | Dùng cho |
|---|---:|---|
| `--sp-1` | 4 | Icon ↔ text |
| `--sp-2` | 8 | Label → input, gap nhỏ |
| `--sp-3` | 12 | Padding input, gap button |
| `--sp-4` | 16 | Card body, gap field |
| `--sp-5` | 20 | Modal body |
| `--sp-6` | 24 | Gap giữa section/card |
| `--sp-8` | 32 | Padding container ngang |
| `--sp-10` | 40 | Empty state |

Không tự tạo spacing scale khác nếu không có lý do rõ ràng.

---

# 5. Border Radius

| Token | px | Dùng cho |
|---|---:|---|
| `--radius-sm` | 4 | Badge, checkbox, tag |
| `--radius-md` | 6 | Button, input, select, dropdown item |
| `--radius-lg` | 8 | Card, modal, table wrapper |
| `--radius-xl` | 12 | Popover lớn, datepicker panel |
| `--radius-pill` | 999 | Pill badge, node tròn |

---

# 6. Shadow

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--shadow-xs` | `0 1px 2px rgba(23,28,36,.06)` | Card tĩnh |
| `--shadow-sm` | `0 2px 6px rgba(23,28,36,.08)` | Card hover, sticky header |
| `--shadow-md` | `0 6px 18px rgba(23,28,36,.12)` | Dropdown, datepicker, tooltip |
| `--shadow-lg` | `0 18px 48px rgba(23,28,36,.22)` | Modal |
| `--shadow-focus` | `0 0 0 3px var(--color-primary-ring)` | Focus ring |

---

# 7. Layout / Grid Foundation

Đây là **layout foundation**, không phải layout của một nghiệp vụ cụ thể.

- Container tối đa: `1440px`, padding ngang `--sp-8`.
- Header: sticky top, cao `56px`, nền surface, `--shadow-xs`.
- Toolbar: sticky dưới header khi màn hình cần action toolbar, cao `52px`.
- Section/card: surface + border + `radius-lg` + `shadow-xs`.
- Form grid: 12 cột, gap `--sp-4`.
- Table: full-width trong card; wrapper hỗ trợ `overflow-x: auto`.
- Layout cụ thể của từng màn hình phải do prompt yêu cầu xác định.

## Responsive rules

| Breakpoint | Hành vi |
|---|---|
| `≥ 1440px` | Grid 12 cột |
| `1200–1439px` | Grid 12 cột, giảm số lượng nội dung hiển thị trên mỗi hàng khi cần |
| `992–1199px` | Grid 12 cột; các vùng timeline/table có thể scroll ngang |
| `768–991px` | Form có thể chuyển sang 6 cột; toolbar được phép xuống dòng; modal width `calc(100vw - 32px)` |
| `< 768px` | Form 12 cột; table scroll ngang; modal full-screen |

---

# 8. Components

## 8.1. Button

| Variant | Nền | Chữ | Border | Mục đích |
|---|---|---|---|---|
| `.btn-primary` | `--color-primary` | white | none | Hành động chính |
| `.btn-secondary` | white | `--color-text` | `--color-border` | Hành động phụ |
| `.btn-ghost` | transparent | `--color-text-secondary` | none | Icon/action nhẹ |
| `.btn-danger` | `--color-error` | white | none | Hành động destructive |
| `.btn-link` | transparent | `--color-primary` | none | Inline link/action |

### Size

- `.btn-sm`: cao 28px / `--fs-caption`.
- Mặc định: cao 34px / `--fs-body`.
- `.btn-lg`: cao 40px.
- Padding ngang: `--sp-4`.
- Gap icon–text: `--sp-1`.
- Radius: `--radius-md`.

### State

| State | Style |
|---|---|
| hover | Primary → `--color-primary-hover`; secondary → `--color-surface-alt` + `--color-border-strong` |
| focus-visible | `--shadow-focus` |
| active | Primary → `--color-primary-active`; `transform: translateY(1px)` |
| disabled | `opacity:.55`, `cursor:not-allowed`, không hover |
| loading | Spinner 14px thay icon; giữ text; button disabled |

---

## 8.2. Input / Textbox

- Cao `34px`.
- Padding `0 var(--sp-3)`.
- Border `--color-border`.
- Radius `--radius-md`.
- Nền white.
- Label phía trên, `--fs-label`, `--color-text-secondary`.
- Required marker: `*` màu `--color-error`.
- Helper/error text: `--fs-caption`, cách input 4px.

| State | Style |
|---|---|
| hover | Border `--color-border-strong` |
| focus | Border `--color-primary` + `--shadow-focus` |
| disabled | Nền `--color-surface-sunken`, text `--color-text-disabled` |
| readonly | Nền `--color-surface-sunken`, border mặc định, không focus ring |
| error | Border `--color-error` + error ring |
| success | Icon ✓ màu `--color-success` bên phải |
| loading | Spinner 14px bên phải |

### Input group / Lookup

Khi một input có action phụ:

- Input và button action dính liền.
- Button action kích thước `34×34px`.
- Button dùng style secondary.
- Icon kính lúp/action dùng inline SVG.
- Radius chỉ bo phía ngoài của group.

---

## 8.3. Dropdown / Select

- Kích thước tương đương input.
- Caret ở bên phải, màu `--color-text-muted`.
- Panel: surface + `--shadow-md` + `--radius-md`.
- `max-height: 260px`, scroll khi cần.
- Item cao 32px, padding ngang `--sp-3`.

| State | Style |
|---|---|
| hover | `--color-primary-softer` |
| selected | `--color-primary-soft`, text `--color-primary`, có ✓ |

Nếu option có hai dòng:

- Dòng chính: `--fs-body`.
- Dòng phụ: `--fs-caption`, mono khi là code, muted.

---

## 8.4. Datepicker

- Trigger là input readonly + icon lịch.
- Panel: `--radius-xl`, `--shadow-md`, padding `--sp-3`, width `260px`.
- Header: navigation tháng + tên tháng `--fs-h3`.
- Calendar grid 7 cột.
- Ô ngày `32×32px`, `--radius-md`.

| State | Style |
|---|---|
| hover | `--color-primary-softer` |
| today | Border `--color-primary` |
| selected | Nền `--color-primary`, chữ trắng |
| outside month | `--color-text-muted` |
| disabled | `opacity:.4` |

Footer có thể dùng `Today` và `Clear` dưới dạng link action.

**Format ngày hiển thị mặc định:** `dd/MM/yyyy`, trừ khi prompt màn hình quy định format khác.

---

## 8.5. Table

- Wrapper: border `--color-border`, `radius-lg`, `overflow: hidden`.
- Inner wrapper: `overflow-x: auto`.
- Header: nền `--color-surface-alt`, `--fs-label`, uppercase, `letter-spacing:.4px`.
- Header sticky khi table scroll dọc.
- Row cao tối thiểu `44px`.
- Divider row: `--color-border-subtle`.
- Cell padding: `10px var(--sp-3)`.
- Numeric column: căn phải + `tabular-nums`.
- Action column: căn phải, width cố định, không wrap.

### Row states

| State | Style |
|---|---|
| hover | Nền `--color-primary-softer` |
| selected | Nền `--color-primary-soft` + left border 2px `--color-primary` |

### Long text

Dùng:

```css
text-overflow: ellipsis;
white-space: nowrap;
overflow: hidden;
```

Có `title` attribute để cung cấp tooltip native khi phù hợp.

### Empty state

Một hàng chiếm toàn bộ chiều rộng:

- Padding `--sp-10`.
- Icon muted.
- Mô tả ngắn.
- Action button chỉ khi có hành động phù hợp.

### Loading state

- 3–5 skeleton rows.
- Skeleton là các block xám có radius.
- Animation shimmer khoảng `1.2s`.

---

## 8.6. Modal

| Size | Width | Dùng cho |
|---|---:|---|
| `.modal-sm` | 420px | Confirm / nội dung ngắn |
| `.modal-md` | 620px | Lookup / form ngắn |
| `.modal-lg` | 860px | Form nhiều nội dung |
| `.modal-xl` | 1120px | Nội dung lớn / detail |

### Cấu trúc

**Header → Body → Footer**

- Header: title + optional subtitle + nút đóng.
- Body: scroll, `max-height: calc(100vh - 200px)`.
- Footer: nền `--color-surface-alt`.
- Action căn phải; primary action nằm ngoài cùng bên phải.

### Behavior

- Backdrop: `--color-overlay`.
- Form có dữ liệu không đóng khi click backdrop.
- Đóng bằng ✕, `Esc`, hoặc Cancel khi phù hợp.
- Modal lồng nhau: modal con có z-index cao hơn; backdrop riêng; modal cha vẫn hiển thị.
- Animation backdrop: fade 150ms.
- Dialog: `translateY(8px) → 0` + fade 180ms.

---

## 8.7. Badge / Status

Badge chỉ dùng để **hiển thị trạng thái**, không dùng làm action.

- Pill: `--radius-pill`.
- Padding `2px 10px`.
- Typography `--fs-badge`.
- Uppercase, `letter-spacing: .3px`.
- Cấu tạo: dot 6px + label.
- Background = semantic soft.
- Text/dot = semantic main.
- Border = semantic border.

Các variant:

```text
.badge-success
.badge-warning
.badge-error
.badge-info
.badge-primary
.badge-neutral
```

**Business status nào dùng variant nào phải do prompt màn hình quy định.**

---

## 8.8. Progress / Milestone / Timeline

Component timeline ngang dùng cho các quy trình có thứ tự.

- Node nối bằng line `2px`.
- Node hình tròn `32px`, `--radius-pill`.

Component hỗ trợ các visual state generic:

| State | Node | Connector | Label |
|---|---|---|---|
| Completed | Success + ✓ trắng | Success | Text chính |
| Current / Active | Primary + số/icon trắng + halo | Border | Primary, weight 600 |
| Pending | White + border 2px | Border | Muted |
| Failed | Error + ! trắng | Error | Error |

- Node có thể clickable khi cần expand.
- Expand panel đặt bên dưới timeline.
- Panel: `--color-surface-alt`, border-top, animation khoảng 200ms.
- Nội dung bên trong panel phải do prompt màn hình quy định.

---

## 8.9. Icon

- Inline SVG.
- Stroke `1.6px`.
- `currentColor`.
- Kích thước:
  - `16px`: button/input.
  - `14px`: badge/caption.
  - `20px`: header.
- Icon đi cùng text: `aria-hidden="true"`.
- Icon-only: bắt buộc `aria-label` + tooltip.
- Không trộn các bộ icon có phong cách khác nhau trên cùng màn hình.

---

## 8.10. Toast

- Vị trí: góc trên-phải.
- Width `320px`.
- Radius `--radius-md`.
- Shadow `--shadow-md`.
- Border trái 3px theo semantic color.
- Tự ẩn sau `3000ms`.
- Có nút ✕.
- Nhiều toast xếp dọc, gap `--sp-2`.

---

## 8.11. Tooltip

- Nền `#1f2733`.
- Chữ trắng.
- `--fs-caption`.
- Padding `4px 8px`.
- Radius `--radius-sm`.
- Delay `300ms`.

Tooltip dùng cho:

- Icon-only action.
- Nội dung bị truncate.
- Giải thích ngắn cho control khi cần.

---

## 8.12. Tabs

Dùng khi một vùng giao diện chứa nhiều nhóm nội dung ngang hàng.

- Tab bar thay thế card header khi phù hợp.
- Nền `--color-surface-alt`.
- `border-bottom: 1px solid var(--color-border)`.
- Radius phía trên theo `--radius-lg`.
- `overflow-x: auto` khi tràn.
- Tab item cao `44px`.
- Padding ngang `--sp-3`.
- Typography `--fs-body`.
- Icon 16px bên trái.

| State | Style |
|---|---|
| default | Text secondary, icon muted |
| hover | Nền `--color-primary-softer`, text chính |
| focus-visible | Inset focus ring |
| active | Text `--color-primary-active`, weight 600, icon primary, nền surface, border-bottom 2px primary |

### Tab count

`.tab-count`:

- Pill.
- `--fs-caption`, weight 600.
- `tabular-nums`.
- Default: neutral-soft.
- Active: primary-soft.

### Panel toolbar

`.panel-toolbar`:

- Padding `var(--sp-3) var(--sp-4)`.
- Border-bottom 1px `--color-border`.
- Mô tả ngắn bên trái.
- Filter/control ở giữa khi có.
- Action chính bên phải.

### Accessibility / behavior

- Chỉ panel active được hiển thị.
- Chuyển tab không reload các khu vực ngoài tab.
- Keyboard: `←` / `→`.
- Dùng `role="tablist"`, `role="tab"`, `aria-selected`, `role="tabpanel"`.
- Tab đầu tiên là default nếu prompt không quy định khác.

---

## 8.13. Status Control & Status Toggle

Hai pattern generic cho việc **thay đổi một trạng thái đã được prompt định nghĩa**.

### A. `.status-control`

Dùng trong table cell khi không gian hạn chế.

- Badge hiện tại + caret `▾`.
- Bọc trong button trong suốt.
- Hover: `--color-surface-sunken` + border.
- Focus: focus ring.
- Click mở popover.
- Danh sách option dùng visual pattern của select.
- Current option có `.is-selected`.

### B. `.status-toggle`

Dùng trong panel/modal khi có đủ không gian.

- Track: `--color-surface-sunken`, border, `--radius-md`, padding 3px.
- Segment cao 28px.
- `--fs-caption`, weight 600.
- Dot 6px theo semantic state.
- Segment selected: surface + `--shadow-xs` + text theo semantic state.
- Dùng `role="radiogroup"` và `aria-checked`.

**Không hard-code danh sách hoặc workflow status trong Design System.**

---

## 8.14. Popover / Portal

Dùng cho control nằm trong vùng có `overflow`, đặc biệt trong table hoặc panel scroll, khi dropdown `position:absolute` có nguy cơ bị cắt.

- Gắn vào `<body>`.
- `position: fixed`.
- `z-index: 300`.
- Surface + border + `--radius-md` + `--shadow-md`.
- `max-height: 300px`.
- Scroll dọc.
- Datepicker variant `.popover-dp`: `--radius-xl`, width `264px`, `overflow: visible`.
- Canh theo anchor.
- Tự lật lên trên hoặc dịch vào viewport khi cần, chừa `8px`.
- Đóng khi:
  - click outside;
  - `Esc`;
  - scroll trang;
  - resize.
- `Esc` ưu tiên đóng popover trước modal.

---

## 8.15. History / Audit Trail

Đây là **presentation pattern** cho một danh sách lịch sử/audit trail. Design System không quy định nội dung nghiệp vụ, số cột hay quy tắc audit.

Pattern đề xuất:

- Có thể đặt trong expanded row của table cha.
- Expanded area: `--color-surface-alt`, border-top `--color-border`.
- Có thể dùng dense table.
- Timestamp hiển thị theo format phù hợp với prompt.
- Thay đổi trước/sau có thể trình bày bằng visual transition `Previous → New`.
- Giá trị không thay đổi có thể dùng muted text.
- Row cha khi expanded: `--color-primary-soft`.
- Nút expand dùng caret, xoay 180° khi mở, có `aria-expanded`.

Nếu nghiệp vụ yêu cầu history bất biến/append-only, quy tắc đó phải được nêu trong prompt màn hình hoặc business specification, **không được suy ra từ Design System**.

---

## 8.16. Coming-soon Placeholder

Dùng khi prompt chỉ định một khu vực đã có navigation nhưng chưa có nghiệp vụ triển khai.

- Căn giữa.
- Padding `var(--sp-10) var(--sp-5)`.
- Icon tròn 52px.
- Icon container: `--color-surface-sunken` + border.
- Icon: `--color-text-muted`.
- Title: `--fs-h2`, weight 600.
- Description: `--fs-body`, muted, max-width `460px`.
- Có thể dùng neutral badge với icon khóa và label `Coming soon`.
- Không đặt button không hoạt động.

---

## 8.17. Inline Cell Editor

Khi prompt chỉ định một table cell có thể chỉnh sửa trực tiếp:

- Cell hiển thị như **flat button**, không biến table thành form.
- Default border trong suốt.
- Hover: border `--color-border-strong` + nền surface.
- Có icon gợi ý loại dữ liệu nếu hữu ích.
- Click mở popover, không mở modal nếu thao tác có thể hoàn tất trong popover.
- Giá trị bất thường có thể dùng semantic color + tooltip.
- User display có thể dùng `.avatar-sm` 24px + initials + tên truncate + secondary action.

---

# 9. Interaction State — Summary

| Component | Default | Hover | Focus | Active / Selected | Disabled | Error |
|---|---|---|---|---|---|---|
| Button primary | bg primary | primary-hover | ring | primary-active | opacity .55 | — |
| Button secondary | border | border-strong + alt bg | ring | sunken bg | opacity .55 | — |
| Input | border | border-strong | primary + ring | — | sunken bg | error border + ring |
| Select | như input | như input | primary | item primary-soft | sunken bg | error border |
| Table row | surface | primary-softer | primary outline khi keyboard | primary-soft + left bar | disabled text | error-soft khi cần |
| Milestone node | border | scale 1.04 | ring | active + halo | — | error |
| Checkbox | border | primary border | ring | primary + ✓ | opacity .55 | error border |
| Tab | secondary text | primary-softer | inset ring | primary + bottom border | opacity .55 | — |
| Status control | badge + caret | sunken + border | ring | popover open | opacity .55 | — |
| Status segment | secondary text | surface bg | ring | surface + shadow + semantic | opacity .55 | — |
| Inline cell editor | transparent border | border-strong + surface | ring | popover open | disabled text | semantic error text |

Mọi component interactive phải ưu tiên `:focus-visible` để keyboard user có thể nhận biết focus.

---

# 10. Content Presentation Rules

Đây là các quy tắc **trình bày**, không phải data/business specification.

| Loại | Quy tắc |
|---|---|
| Date | Mặc định `dd/MM/yyyy` |
| Date-time | Mặc định `dd/MM/yyyy HH:mm` |
| Code / Identifier | Mono, thường uppercase nếu bản thân domain yêu cầu |
| Numeric | Căn phải, `tabular-nums` |
| Empty value | `—`, màu `--color-text-muted` |
| Long text | Ellipsis + tooltip khi phù hợp |

Format cụ thể của từng field phải ưu tiên theo prompt màn hình nếu prompt quy định khác.

---

# 11. Accessibility

- Contrast tối thiểu 4.5:1 cho body text.
- `#1f2733` trên white đạt yêu cầu.
- `#df761d` trên white không đủ contrast cho body text thông thường; không dùng primary làm màu body text nhỏ.
- Mọi control có thể focus bằng keyboard.
- `:focus-visible` luôn hiển thị focus ring.
- Modal:
  - khóa focus trong modal;
  - `Esc` để đóng khi phù hợp;
  - trả focus về trigger khi đóng.
- Table dùng `<th scope="col">`.
- Icon-only button bắt buộc có `aria-label`.
- Không truyền tải thông tin **chỉ bằng màu**; trạng thái phải có text/label hoặc biểu diễn bổ sung.

---

# 12. HTML / CSS Implementation Rules

## 12.1. Token-first

- Link `css/styles.css`.
- Ưu tiên dùng design token.
- Không hard-code màu mới nếu token hiện có đáp ứng nhu cầu.
- Không tạo spacing/radius/shadow tùy ý khi đã có token tương ứng.

## 12.2. Component-first

Khi có component tương ứng trong Design System:

- Không tạo một component khác chỉ vì tên khác.
- Giữ cùng visual language.
- Chỉ tạo variant mới khi có yêu cầu giao diện thực sự khác biệt.
- Variant mới phải kế thừa token và interaction state hiện có.

## 12.3. Semantic HTML

Ưu tiên:

- `<button>` cho action.
- `<a>` cho navigation/link.
- `<input>`, `<select>`, `<textarea>` cho form control.
- `<table>`, `<thead>`, `<tbody>`, `<th>`, `<td>` cho tabular data.
- ARIA chỉ bổ sung khi native HTML semantics chưa đủ.

## 12.4. Không tạo "dead UI"

Nếu một control được hiển thị là interactive:

- Phải có state tương ứng.
- Phải có behavior tối thiểu trong mockup nếu prompt yêu cầu interaction.
- Nếu chức năng chưa được triển khai, dùng placeholder phù hợp thay vì button giả không hoạt động.

---

# 13. Screen Creation Checklist

Trước khi hoàn thành một màn hình HTML mockup:

### Design System compliance

- [ ] Link `css/styles.css`.
- [ ] Dùng token thay vì hard-code màu.
- [ ] Dùng typography scale chuẩn.
- [ ] Dùng spacing scale chuẩn.
- [ ] Dùng radius/shadow chuẩn.
- [ ] Interactive control có hover/focus/disabled/error state khi phù hợp.
- [ ] Icon dùng cùng một visual style.
- [ ] Icon-only action có `aria-label` + tooltip.
- [ ] Keyboard focus nhìn thấy rõ.

### Component compliance

- [ ] Form field dùng pattern Input/Select/Datepicker tương ứng.
- [ ] Table có empty state.
- [ ] Table async có loading skeleton.
- [ ] Modal có header/body/footer + close behavior.
- [ ] Status dùng Badge hoặc status control theo pattern.
- [ ] Tab dùng semantic roles và keyboard interaction.
- [ ] Control trong vùng overflow dùng Popover khi cần.
- [ ] Inline editor dùng Popover thay vì modal nếu phù hợp.
- [ ] Placeholder chưa triển khai không chứa button chết.

### Responsive

- [ ] Kiểm tra `≥ 1440px`.
- [ ] Kiểm tra `1200–1439px`.
- [ ] Kiểm tra `992–1199px`.
- [ ] Kiểm tra `768–991px`.
- [ ] Kiểm tra `< 768px`.
- [ ] Table không làm vỡ viewport; hỗ trợ horizontal scroll khi cần.
- [ ] Modal không vượt viewport.

### Separation of concerns

- [ ] Không đưa business workflow vào CSS/design token.
- [ ] Không hard-code business status mapping trong Design System.
- [ ] Không hard-code danh sách field của một chức năng.
- [ ] Không hard-code layout/section của một màn hình cụ thể.
- [ ] Không đưa dữ liệu mẫu hoặc nghiệp vụ của một domain cụ thể vào reusable Design System.

---

# 14. Prompt Contract khi tái sử dụng Design System

Khi tạo một màn hình mới, prompt nên cung cấp tối thiểu:

```text
SCREEN
- Screen name:
- Purpose:
- User / role:
- Business context:

LAYOUT
- Page structure:
- Sections/cards:
- Tabs:
- Tables:
- Modals:
- Responsive expectations:

DATA
- Fields:
- Data types:
- Required / readonly:
- Display format:
- Sample data:

BUSINESS RULES
- Workflow:
- Status values:
- Validation:
- Permissions:
- Actions and consequences:

INTERACTIONS
- Lookup behavior:
- Search/filter:
- Sorting/pagination:
- Inline editing:
- Modal behavior:
- Async/loading:
- Success/error feedback:

DESIGN SYSTEM
- Apply this Design System as the visual authority.
- Do not introduce a different color palette, typography scale, spacing scale,
  radius, shadow or component style unless explicitly requested.
```

**Nguyên tắc cuối cùng:**  
> Prompt màn hình quyết định **WHAT** — nghiệp vụ, data, field, layout và behavior cụ thể.  
> Design System quyết định **HOW IT LOOKS** — visual language, component, token, interaction state và accessibility.
