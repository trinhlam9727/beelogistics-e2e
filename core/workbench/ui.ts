/** Trang QA Workbench (W.1 Test suite/Test plan, W.2 Test case keyword, W.3 chạy và kết quả). Không dùng thư viện ngoài; mọi chữ từ dữ liệu gắn bằng textContent. */
import { loadProject } from '../project';

const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Gợi ý ô nhập theo project (project.json placeholders), không có thì gợi ý chung */
const ph = (k: string, def: string) => esc(loadProject().placeholders?.[k] ?? def);

/** HTML Workbench, dựng theo project đang chọn (tiêu đề, gợi ý ô nhập) */
export const workbenchHtml = () => `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>QA Workbench – ${esc(loadProject().title)}</title>
<style>
  body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; margin: 0; background: #f6f7f9; color: #1f2937; }
  header { background: #fff; border-bottom: 1px solid #e5e7eb; padding: 14px 24px; display: flex; gap: 20px; align-items: center; }
  header h1 { font-size: 18px; margin: 0; }
  header a { color: #1d4ed8; text-decoration: none; font-size: 14px; }
  nav button { background: none; border: none; border-bottom: 2px solid transparent; padding: 8px 4px; margin-right: 14px; font-size: 14px; cursor: pointer; color: #4b5563; }
  nav button.on { border-color: #1d4ed8; color: #111827; font-weight: 600; }
  main { max-width: 1200px; margin: 0 auto; padding: 20px 24px; }
  .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin-bottom: 16px; }
  .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 7px 9px; border-bottom: 1px solid #eef0f3; vertical-align: top; }
  th { background: #f9fafb; font-weight: 600; }
  tr.sel td { background: #eff6ff; }
  button.b { font-size: 13px; padding: 6px 11px; border-radius: 6px; border: 1px solid #1d4ed8; background: #1d4ed8; color: #fff; cursor: pointer; }
  button.s { background: #fff; color: #1f2937; border-color: #d1d5db; }
  button.d { background: #fff; color: #b91c1c; border-color: #fecaca; }
  label { display: block; font-size: 12px; color: #4b5563; margin: 8px 0 3px; }
  input, select, textarea { width: 100%; box-sizing: border-box; font: inherit; font-size: 13px; padding: 6px 8px; border: 1px solid #d1d5db; border-radius: 6px; }
  textarea { min-height: 54px; }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; }
  .grid3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0 14px; }
  .tag { display: inline-block; background: #f3f4f6; border-radius: 4px; padding: 1px 6px; margin: 1px 3px 1px 0; font-size: 12px; }
  .st { font-weight: 600; font-size: 12px; padding: 2px 7px; border-radius: 4px; }
  .Draft { background: #f3f4f6; } .Ready { background: #dbeafe; } .Running { background: #fef3c7; } .Done { background: #dcfce7; } .Cancelled { background: #fee2e2; }
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-top: 12px; }
  .stat { border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 12px; background: #f9fafb; }
  .stat b { display: block; font-size: 22px; color: #111827; } .stat span { font-size: 12px; color: #6b7280; }
  tr.mod td { background: #f3f4f6; font-weight: 600; } tr.unit { cursor: pointer; } tr.unit:hover td { background: #eef2ff; }
  .st { display: inline-block; font-size: 11px; padding: 1px 7px; border-radius: 10px; white-space: nowrap; }
  .st-ok { background: #dcfce7; color: #166534; } .st-warn { background: #fef3c7; color: #92400e; } .st-err { background: #fee2e2; color: #991b1b; } .st-off { background: #f3f4f6; color: #4b5563; }
  .msg { font-size: 13px; padding: 8px 10px; border-radius: 6px; margin-top: 10px; white-space: pre-wrap; }
  .msg.err { background: #fee2e2; color: #991b1b; } .msg.ok { background: #dcfce7; color: #166534; } .msg.warn { background: #fef3c7; color: #92400e; }
  .muted { color: #6b7280; font-size: 12px; }
  code { background: #f3f4f6; padding: 1px 5px; border-radius: 4px; font-size: 12px; }
  .hide { display: none; }
  body.m-nguoi-moi .adv-only, body.m-nang-cao .novice-only { display: none; }
  .step { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; padding: 6px 8px; border: 1px solid #eef0f3; border-radius: 6px; margin-bottom: 6px; background: #fff; }
  .step.manual { background: #fafafa; }
  .step.bad { border-color: #fca5a5; background: #fef2f2; }
  .step .n { color: #6b7280; width: 22px; font-size: 12px; }
  .step select.kind { width: 210px; flex: none; }
  .step .body { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; flex: 1; }
  .step .body select, .step .body input { width: auto; }
  .step .w { font-size: 13px; color: #374151; }
  .step .tools { display: flex; gap: 3px; }
  .need { border-color: #f87171 !important; }
  details.mp { position: relative; display: inline-block; }
  details.mp > summary { list-style: none; cursor: pointer; border: 1px solid #d1d5db; border-radius: 6px; padding: 5px 8px; font-size: 13px; max-width: 420px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  details.mp > summary.need { border-color: #f87171; }
  details.mp .mpbody { position: absolute; z-index: 5; background: #fff; border: 1px solid #d1d5db; border-radius: 6px; padding: 8px; max-height: 260px; overflow: auto; min-width: 240px; box-shadow: 0 4px 14px rgba(0,0,0,.08); }
  .chk label { display: inline-flex; gap: 4px; align-items: center; margin: 0 10px 4px 0; font-size: 13px; color: #1f2937; }
  .chk input { width: auto; }
  .bar { height: 10px; background: #e5e7eb; border-radius: 6px; overflow: hidden; }
  .bar > div { height: 100%; background: #16a34a; width: 0; transition: width .4s; }
  .pill { display: inline-block; font-size: 11px; padding: 1px 6px; border-radius: 10px; background: #e0e7ff; color: #3730a3; margin-left: 4px; }
  .fail-box { background: #fff7ed; border: 1px solid #fed7aa; border-radius: 6px; padding: 10px; margin: 6px 0; font-size: 13px; }
  .fail-box dt { font-weight: 600; color: #374151; margin-top: 4px; }
  .fail-box dd { margin: 0 0 2px 0; }
  .fail-box img { max-width: 480px; max-height: 300px; object-fit: contain; object-position: left top; border: 1px solid #e5e7eb; border-radius: 4px; margin-top: 6px; cursor: zoom-in; display: block; }
  tr.grp { cursor: pointer; } tr.grp:hover td { background: #f8fafc; }
  .c-ung-dung { color: #b91c1c; } .c-kich-ban { color: #7c3aed; } .c-moi-truong { color: #b45309; } .c-du-lieu { color: #0369a1; } .c-bug-da-biet { color: #6b7280; } .c-bug-da-sua { color: #15803d; } .c-chua-ro { color: #374151; }
</style>
</head>
<body>
<header>
  <h1>QA Workbench</h1>
  <nav><button id="t-home" class="on">Tổng quan</button><button id="t-health">Kiểm tra máy</button><button id="t-tc">Test case</button><button id="t-labels">Màn &amp; nhãn</button><button id="t-suite">Test suite</button><button id="t-plan">Test plan</button><button id="t-lint">Kiểm tra (lint)</button><button id="t-run">Chạy &amp; kết quả <span id="run-dot"></span></button><button id="t-sync">Đồng bộ <span id="sync-dot"></span></button></nav>
  <span style="margin-left:auto" class="muted">Chế độ</span><select id="mode" style="width:auto"><option value="nguoi-moi">Người mới</option><option value="nang-cao">Nâng cao</option></select>
  <a href="/">← Test case (Excel)</a>
</header>
<main>
  <div id="ver-banner" class="msg warn hide" style="margin:0 0 12px"></div>

  <section id="v-home">
    <div class="card">
      <div class="row"><strong style="flex:1;font-size:16px">Tổng quan</strong><span id="h-env" class="muted"></span><button class="s" id="h-refresh">Làm mới</button></div>
      <div id="h-cards" class="stats"></div>
      <div id="h-next"></div>
    </div>
    <div class="card">
      <div class="row"><strong style="flex:1">Từng module</strong><label class="chk" style="margin:0"><input type="checkbox" id="h-only" /> Chỉ module có testcase hoặc nhãn</label></div>
      <p class="muted">Bấm một dòng để mở testcase của module đó. Nhãn màn hình: 🟢 đủ nhãn, 🟡 thiếu nhãn vài màn, ⚪ chưa thu nhãn (chưa viết được bước tự động).</p>
      <table><thead><tr><th>Module › Submodule</th><th>Nhãn màn hình</th><th style="width:90px">Testcase</th><th style="width:90px">Tự động</th><th>Lần chạy gần nhất</th></tr></thead><tbody id="h-units"></tbody></table>
    </div>
  </section>

  <section id="v-labels" class="hide">
    <div class="card">
      <div class="row"><strong style="flex:1;font-size:16px">Màn &amp; nhãn</strong><span id="l-sum" class="muted"></span></div>
      <p class="muted">Mỗi màn cần đường dẫn để bộ thu thập mở được. Thu xong mới viết được bước tự động trên màn đó. Thu nhãn chỉ đọc giao diện trên môi trường test bằng phiên đã đăng nhập, không lưu dữ liệu. Bấm tên một màn để xem nhãn.</p>
      <div class="row">
        <div style="flex:1"><label>Module</label><select id="l-mod"></select></div>
        <div style="flex:1" id="l-subbox"><label>Submodule</label><select id="l-sub"></select></div>
      </div>
      <table style="margin-top:10px"><thead><tr><th class="adv-only" style="width:28px"><input type="checkbox" id="l-all" title="Chọn tất cả" style="width:auto" /></th><th>Màn</th><th>Đường dẫn</th><th>Loại màn</th><th style="width:70px">Số nhãn</th><th style="width:170px">Trạng thái</th><th style="width:130px">Lần thu gần nhất</th><th style="width:80px">Testcase dùng</th><th class="adv-only" style="width:120px"></th></tr></thead><tbody id="l-screens"></tbody></table>
      <div class="row adv-only" style="margin-top:10px"><button class="b" id="l-harvest">Thu nhãn 0 màn đã chọn</button><button class="s" id="l-add">+ Thêm màn</button></div>
      <p class="muted novice-only">Thêm, sửa, xoá màn và thu nhãn do Lead QA làm ở chế độ Nâng cao. Người mới xem được danh sách màn và nhãn.</p>
      <div id="l-prog"></div>
      <div id="l-msg"></div>
    </div>
    <div class="card hide adv-only" id="l-form">
      <strong id="l-ftitle">Thêm màn</strong>
      <div class="grid3"><div><label>Tên màn</label><input id="l-name" placeholder="${ph('screenName', 'Order Search')}" /></div><div><label>Đường dẫn (sau tên miền)</label><input id="l-url" placeholder="${ph('screenUrl', '/sales/orders')}" /></div><div><label>Loại màn</label><select id="l-kind"></select></div></div>
      <div id="l-fwarn"></div>
      <div class="row" style="margin-top:8px"><input id="l-pin" type="password" placeholder="Mã PIN Lead QA" class="hide" style="width:180px" autocomplete="off" /><button class="b" id="l-save">Lưu màn</button><button class="s" id="l-cancel">Hủy</button></div>
    </div>
    <div class="card hide" id="l-detail">
      <div class="row"><strong style="flex:1" id="l-dtitle">Nhãn</strong><input id="l-q" placeholder="Tìm nhãn" style="width:220px" /><button class="s" id="l-dclose">Đóng</button></div>
      <div id="l-diff"></div>
      <div style="max-height:420px;overflow:auto"><table><thead><tr><th>Nhãn</th><th style="width:150px">Loại</th><th>Vùng</th><th style="width:110px">Testcase dùng</th></tr></thead><tbody id="l-lbody"></tbody></table></div>
    </div>
  </section>

  <section id="v-tc" class="hide">
    <div class="card">
      <div class="row">
        <div style="flex:1"><label>Module</label><select id="u-mod"></select></div>
        <div style="flex:1" id="u-subbox"><label>Submodule</label><select id="u-sub"></select></div>
        <div style="flex:1"><label>Chức năng</label><select id="u-fn"></select></div>
        <div style="align-self:flex-end"><button class="s" id="u-fnnew">+ Chức năng</button></div>
      </div>
      <div id="u-ready"></div>
      <div id="u-fnbox" class="hide row"><input id="u-fnname" placeholder="${ph('functionName', 'Tên chức năng, ví dụ Order Search')}" style="flex:1" /><button class="b" id="u-fnadd">Thêm</button><button class="s" id="u-fncancel">Hủy</button></div>
      <div id="u-msg"></div>
      <div class="row" style="margin-top:8px"><input id="u-q" placeholder="Lọc theo mã hoặc Summary" style="width:260px" /><span style="flex:1"></span>
        <select id="u-tpl" style="width:auto"><option value="">Tạo từ mẫu…</option></select><select id="u-tplscreen" style="width:auto"></select>
        <button class="b" id="u-new">+ Testcase mới</button></div>
      <div style="max-height:320px;overflow:auto"><table><thead><tr><th style="width:40px">STT</th><th>Mã</th><th>Summary</th><th>Ưu tiên</th><th>Tự động</th></tr></thead><tbody id="u-body"></tbody></table></div>
    </div>
    <div class="card hide" id="t-form">
      <div class="row"><strong id="t-title" style="flex:1">Testcase</strong><span id="t-where" class="muted"></span></div>
      <div class="grid3">
        <div><label>Mã testcase</label><input id="t-id" disabled /></div>
        <div><label>Chức năng (Function)</label><input id="t-Function" /></div>
        <div><label>Nhóm kiểm tra (Coverage Category)</label><input id="t-Coverage Category" list="t-covlist" /><datalist id="t-covlist"></datalist></div>
        <div><label>Loại case (Case)</label><select id="t-Case"></select></div>
        <div><label>Vai thực hiện (Role)</label><select id="t-Role"></select></div>
        <div><label>Mức độ (Severity)</label><select id="t-Severity"></select></div>
        <div><label>Ưu tiên (Priority)</label><select id="t-Priority"></select></div>
        <div><label>Tham chiếu yêu cầu (Requirement Ref)</label><input id="t-Requirement Ref" /></div>
        <div><label>Kết quả chạy tay (Status)</label><select id="t-Status"></select></div>
      </div>
      <label>Mô tả ngắn (Summary) *</label><input id="t-Summary" />
      <div class="grid3">
        <div><label>Điều kiện trước (Precondition)</label><textarea id="t-Precondition"></textarea></div>
        <div><label>Dữ liệu (Input Data)</label><textarea id="t-Input Data"></textarea></div>
        <div><label>Kết quả mong đợi (Expected Results)</label><textarea id="t-Expected Results"></textarea></div>
      </div>
      <div class="grid3">
        <div><label style="display:flex;gap:6px;align-items:center;font-size:13px;color:#111827"><input type="checkbox" id="t-auto" style="width:auto" /> Chạy tự động</label><p class="muted" style="margin:2px 0">Bật thì máy chạy testcase này; mọi bước phải là câu có sẵn và có ít nhất một bước Kiểm tra.</p></div>
        <div><label style="display:flex;gap:6px;align-items:center;font-size:13px;color:#111827"><input type="checkbox" id="t-bug" style="width:auto" /> Lỗi đã biết</label><label>Mã lỗi (BugID)</label><input id="t-BugID" placeholder="BUG-QUO-05" /></div>
        <div><label>Ghi chú (Note)</label><input id="t-note" /></div>
      </div>
      <div class="row" style="margin-top:14px"><strong style="flex:1">Các bước (Test Steps)</strong><span class="muted" id="t-screen"></span></div>
      <div id="t-steps"></div>
      <div class="row" style="margin-top:8px"><button class="s" id="t-addstep">+ Thêm bước</button></div>
      <div class="row" style="margin-top:12px"><button class="b" id="t-save">Lưu vào Excel</button><button class="s" id="t-check">Kiểm tra các bước</button><button class="s" id="t-clone">Nhân bản testcase</button><button class="s" id="t-close">Đóng</button><span style="flex:1"></span><button class="d" id="t-del">Xóa testcase</button></div>
      <div id="t-msg"></div>
      <div id="t-out"></div>
    </div>
    <details class="card hide" id="c-legacy"><summary><strong>Nâng cao: sửa theo cú pháp keyword ở file Excel bất kỳ</strong></summary>
    <div>
      <div class="row">
        <label style="margin:0">File</label><select id="c-file" style="width:auto;min-width:320px"></select>
        <select id="c-sheet" style="width:auto"></select>
        <input id="c-search" placeholder="Lọc theo mã hoặc Summary" style="width:220px" />
        <span style="flex:1"></span>
        <input id="c-module" placeholder="${ph('module', 'Module (vd Bán hàng)')}" style="width:170px" /><button class="s" id="c-newfile">+ File mới</button>
        <button class="b" id="c-new">+ TC mới</button>
      </div>
      <div id="c-filemsg"></div>
      <div style="max-height:300px;overflow:auto"><table><thead><tr><th>Mã</th><th>Summary</th><th>Ưu tiên</th><th>Auto</th></tr></thead><tbody id="c-body"></tbody></table></div>
    </div>
    <div class="card hide" id="c-form">
      <strong id="c-title">Test case</strong> <span id="c-ro" class="muted"></span>
      <div class="grid3">
        <div><label>TestcaseID *</label><input id="f-TestcaseID" placeholder="TC-QUO-VIEW-001" /></div>
        <div><label>Function</label><input id="f-Function" /></div>
        <div><label>Coverage Category</label><input id="f-Coverage Category" /></div>
        <div><label>Case</label><select id="f-Case"><option></option><option>Positive</option><option>Negative</option><option>Permission</option><option>Boundary</option></select></div>
        <div><label>Role</label><input id="f-Role" placeholder="${ph('role', 'Vai, ví dụ Nhân viên / Quản lý')}" /></div>
        <div><label>Severity</label><select id="f-Severity"><option></option><option>Critical</option><option>High</option><option>Medium</option><option>Low</option></select></div>
        <div><label>Priority</label><select id="f-Priority"><option></option><option>P1</option><option>P2</option><option>P3</option></select></div>
        <div><label>Requirement Ref</label><input id="f-Requirement Ref" /></div>
        <div><label>Status (kết quả tay)</label><input id="f-Status" placeholder="PASS / FAIL" /></div>
      </div>
      <label>Summary *</label><input id="f-Summary" />
      <div class="grid3">
        <div><label>Precondition</label><textarea id="f-Precondition"></textarea></div>
        <div><label>Input Data</label><textarea id="f-Input Data"></textarea></div>
        <div><label>Expected Results</label><textarea id="f-Expected Results"></textarea></div>
      </div>
      <div class="grid3">
        <div><label>Auto</label><select id="c-auto"><option>Yes</option><option>No</option></select></div>
        <div><label>BugID</label><input id="f-BugID" placeholder="BUG-XXX-01" /><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="c-bug" style="width:auto" /> Bug-known (test viết theo kỳ vọng đúng, dự kiến fail)</label></div>
        <div><label>Ghi chú (sau thẻ [Auto])</label><input id="c-note" /></div>
      </div>
      <div class="row" style="margin-top:14px"><strong style="flex:1">Test Steps (keyword)</strong><button class="s" id="c-addstep">+ Bước</button><button class="s" id="c-rawtoggle">Dán dạng chữ</button></div>
      <table id="c-steps"><thead><tr><th>#</th><th style="width:110px">Hành động</th><th style="width:140px">Component</th><th>Tên (nhãn trên màn)</th><th>Dữ liệu</th><th style="width:90px"></th></tr></thead><tbody></tbody></table>
      <div id="c-rawbox" class="hide"><p class="muted">Mỗi dòng một bước: Hành động | Component | Tên | Dữ liệu. Bấm "Áp dụng" để đổ vào bảng.</p><textarea id="c-raw" style="min-height:140px;font-family:monospace"></textarea><button class="s" id="c-rawapply">Áp dụng</button></div>
      <datalist id="dl-names"></datalist>
      <div class="row" style="margin-top:12px"><button class="b" id="c-save">Lưu vào Excel</button><button class="s" id="c-check">Kiểm tra bước</button><button class="s" id="c-cancel">Đóng</button><span style="flex:1"></span><button class="d" id="c-del">Xóa TC</button></div>
      <div id="c-msg"></div>
      <div id="c-check-out"></div>
    </div>
    </details>
  </section>

  <section id="v-suite" class="hide">
    <div class="card">
      <div class="row"><strong style="flex:1">Suite theo module</strong><select id="s-mfilter" style="width:auto"><option value="">Mọi module</option></select><label style="display:flex;gap:6px;align-items:center;margin:0;width:auto"><input type="checkbox" id="s-showempty" style="width:auto" /> Hiện cả module chưa có testcase tự động</label><button class="b" id="s-new">+ Suite mới</button></div>
      <p class="muted">Mỗi module và submodule có sẵn suite "Tất cả testcase tự động" (dòng có nhãn Mặc định). Bấm một dòng để xem, chạy, hoặc tạo suite riêng từ đó. <span id="s-emptynote"></span></p>
      <table><thead><tr><th>Suite</th><th>Module › Submodule</th><th>Chọn testcase</th><th>Số testcase sẽ chạy</th><th>Dữ liệu trên TEST</th><th>Cập nhật</th></tr></thead><tbody id="s-body"></tbody></table>
    </div>
    <details class="card" id="s-tech"><summary><strong>Bộ kỹ thuật</strong> <span class="muted">(E2E, smoke, ma trận trạng thái: do người làm automation soạn; người dùng nghiệp vụ chỉ xem và chạy theo quyền)</span></summary>
      <table style="margin-top:10px"><thead><tr><th>Mã</th><th>Tên</th><th>Chọn test theo</th><th>Dữ liệu trên TEST</th><th>Cập nhật</th></tr></thead><tbody id="s-tbody"></tbody></table>
    </details>
    <div class="card hide" id="s-form">
      <div class="row"><strong id="s-title" style="flex:1">Suite</strong><span id="s-badge"></span></div>
      <div class="grid3">
        <div><label>Module › Submodule *</label><select id="s-unit"></select></div>
        <div><label>Tên suite *</label><input id="s-name" placeholder="${ph('suiteName', 'Ví dụ: Khách hàng – kiểm tra nhanh P1')}" /></div>
        <div><label>Ưu tiên của suite</label><select id="s-priority"><option value="">–</option><option>P1</option><option>P2</option><option>P3</option></select></div>
      </div>
      <div id="s-modbox">
        <div class="grid3">
          <div><label>Lọc theo Priority</label><div id="s-f-pri" class="chk"></div></div>
          <div><label>Lọc theo Case</label><div id="s-f-case" class="chk"></div></div>
          <div><label>Lọc theo Role</label><div id="s-f-role" class="chk"></div></div>
        </div>
        <p class="muted" style="margin:4px 0 8px">Không tick ô lọc nào = lấy hết. Trong một ô lọc là HOẶC, giữa các ô là VÀ.</p>
        <div class="row" style="margin-bottom:6px">
          <label style="display:flex;gap:6px;align-items:center;margin:0"><input type="radio" name="s-pick" id="s-pick-all" value="all" style="width:auto" checked /> Mọi testcase khớp bộ lọc (testcase mới thêm sau cũng tự vào suite)</label>
          <label style="display:flex;gap:6px;align-items:center;margin:0"><input type="radio" name="s-pick" id="s-pick-tick" value="tick" style="width:auto" /> Chỉ những testcase tôi tick</label>
        </div>
        <div id="s-count" class="msg ok">Chọn module để xem testcase</div>
        <div class="row" style="margin:8px 0 4px"><input id="s-cq" placeholder="Tìm mã hoặc nội dung testcase" style="flex:1" /><button class="s" id="s-tickall">Tick hết đang hiện</button><button class="s" id="s-untick">Bỏ tick hết</button><label style="display:flex;gap:6px;align-items:center;margin:0"><input type="checkbox" id="s-showall" style="width:auto" /> Hiện cả testcase không chạy</label></div>
        <div style="max-height:340px;overflow:auto;border:1px solid #eef0f3;border-radius:6px"><table><thead><tr><th style="width:28px"></th><th>Mã</th><th>Nội dung</th><th>Priority</th><th>Case</th><th>Role</th><th>Chạy?</th></tr></thead><tbody id="s-cases"></tbody></table></div>
      </div>
      <div class="grid2">
        <div><label>Mô tả</label><textarea id="s-desc"></textarea></div>
        <div><label>Người phụ trách</label><input id="s-owner" /><p class="muted" id="s-idnote"></p></div>
      </div>
      <details id="s-adv" style="margin-top:8px"><summary class="muted">Nâng cao (ô kỹ thuật cũ: chỉ dùng cho bộ kỹ thuật, chọn "Không theo module" ở ô Module)</summary>
        <div class="grid3">
          <div><label>Mã suite</label><input id="s-id" placeholder="để trống thì tự sinh" /></div>
          <div><label>Nhóm (module tự do)</label><input id="s-module" /></div>
          <div><label>Project</label><input id="s-project" placeholder="chromium" /></div>
        </div>
        <div class="grid2">
          <div><label>File spec (mỗi dòng một file, trong tests/)</label><textarea id="s-files" placeholder="tests/tc.spec.ts"></textarea></div>
          <div><label>Tag (mỗi dòng một tag)</label><textarea id="s-tags" placeholder="@smoke"></textarea></div>
          <div><label>Mã TC (mỗi dòng một mã)</label><textarea id="s-tcids" placeholder="TC-PRS-BV-003"></textarea></div>
          <div><label>Grep (regex, tùy chọn)</label><input id="s-grep" /><label>File testcase Excel (để trống thì Workbench tự tìm file theo mã TC)</label><input id="s-tcfile" list="dl-tcfiles" placeholder="để trống" /><datalist id="dl-tcfiles"></datalist></div>
        </div>
        <p class="muted">Các điều kiện cộng dồn: file VÀ tag VÀ mã TC VÀ grep. Trong một ô, các giá trị là HOẶC.</p>
      </details>
      <div class="row" style="margin-top:12px"><button class="b" id="s-save">Lưu</button><button class="s" id="s-copy">Tạo suite riêng từ đây</button><button class="s" id="s-preview">Hỏi bộ chạy: xem đúng các test sẽ chạy</button><button class="b" id="s-run">▶ Chạy suite</button><button class="s" id="s-cancel">Đóng</button><span style="flex:1"></span><button class="d" id="s-del">Xóa suite</button></div>
      <div id="s-msg"></div>
      <div id="s-list"></div>
    </div>
  </section>

  <section id="v-plan" class="hide">
    <div class="card">
      <div class="row"><strong style="flex:1">Danh sách plan</strong><button class="b" id="p-new">+ Plan mới</button></div>
      <table><thead><tr><th>Mã</th><th>Tên</th><th>Build</th><th>Môi trường</th><th>Suite</th><th>Thời gian</th><th>Trạng thái</th><th>Lần chạy gần nhất</th></tr></thead><tbody id="p-body"></tbody></table>
    </div>
    <div class="card hide" id="p-form">
      <strong id="p-title">Plan</strong>
      <div class="grid3">
        <div><label>Mã plan *</label><input id="p-id" placeholder="PLAN-REL-0812" /></div>
        <div><label>Build / release</label><input id="p-build" placeholder="release-0812" /></div>
        <div><label>Môi trường *</label><select id="p-env"><option value="test">test</option><option value="uat">uat</option></select></div>
      </div>
      <label>Tên *</label><input id="p-name" />
      <label>Chọn module hoặc suite cho plan *</label>
      <div class="grid2">
        <div><div class="muted" style="margin-bottom:4px">Theo module (suite mặc định và suite tự tạo)</div><div id="p-suites" style="max-height:260px;overflow:auto;border:1px solid #eef0f3;border-radius:6px;padding:6px"></div>
          <details style="margin-top:6px"><summary class="muted">Bộ kỹ thuật</summary><div id="p-tsuites"></div></details></div>
        <div><div class="muted" style="margin-bottom:4px">Tổng testcase theo module</div><div id="p-count"></div></div>
      </div>
      <div class="grid3">
        <div><label>Ngày bắt đầu</label><input id="p-start" type="date" /></div>
        <div><label>Ngày kết thúc</label><input id="p-end" type="date" /></div>
        <div><label>Trạng thái <span class="muted">(tự chuyển Running khi chạy, Done khi xong; chọn tay để ghi đè)</span></label><select id="p-status"><option>Draft</option><option>Ready</option><option>Running</option><option>Done</option><option>Cancelled</option></select></div>
      </div>
      <div class="grid2">
        <div><label>Lịch chạy (mô tả)</label><input id="p-schedule" placeholder="Hằng ngày 20:00" /></div>
        <div><label>Người phụ trách</label><input id="p-owner" /></div>
      </div>
      <label>Tiêu chí đạt (exit criteria)</label><textarea id="p-exit"></textarea>
      <label>Ghi chú</label><textarea id="p-notes"></textarea>
      <div class="row" style="margin-top:12px"><button class="b" id="p-save">Lưu</button><button class="s" id="p-preview">Hỏi bộ chạy: xem test trong plan</button><button class="b" id="p-run">▶ Chạy plan</button><button class="s" id="p-cancel">Đóng</button><span style="flex:1"></span><button class="d" id="p-del">Xóa plan</button></div>
      <div id="p-msg"></div>
      <div id="p-summary"></div>
      <div id="p-list"></div>
    </div>
  </section>


  <section id="v-run" class="hide">
    <div class="card">
      <div class="row"><strong style="flex:1">Lượt chạy hiện tại</strong><span id="r-status" class="muted">Chưa chạy lượt nào từ lúc mở Workbench</span><button class="d" id="r-stop">■ Dừng</button></div>
      <div id="r-prog" class="hide"><div class="bar"><div id="r-bar"></div></div><div id="r-ptext" style="font-size:14px;margin:6px 0"></div></div>
      <div id="r-parts"></div>
      <div id="r-recent"></div>
      <details id="r-logbox" style="margin-top:8px"><summary class="muted">Log chi tiết (dành cho người làm automation)</summary>
        <pre id="r-log" style="background:#0f172a;color:#e2e8f0;padding:10px;border-radius:6px;max-height:340px;overflow:auto;font-size:12px;white-space:pre-wrap;margin:6px 0 0"></pre>
      </details>
      <p class="muted adv-only">Chạy bằng Playwright trên máy này, dùng <code>config/.env.&lt;môi trường&gt;</code>. Workbench không tự bật <code>ALLOW_IRREVERSIBLE</code>.</p>
      <p class="muted novice-only">Testcase chạy trên máy này, vào môi trường test đã chọn. Các bước không đảo ngược được (Issue, Post, Cancel…) không bao giờ tự chạy.</p>
    </div>
    <div class="card">
      <div class="row"><strong style="flex:1">Kết quả các lần chạy</strong><a href="/dashboard" target="_blank">Dashboard tổng</a><button class="s" id="r-reload">Tải lại</button></div>
      <div style="max-height:260px;overflow:auto"><table><thead><tr><th>Lúc</th><th>Chạy gì</th><th>Môi trường</th><th>Tổng</th><th>Pass</th><th>Fail</th><th>Skip</th><th>Thời gian</th></tr></thead><tbody id="r-body"></tbody></table></div>
    </div>
    <div class="card hide" id="r-detail">
      <div class="row"><strong id="r-dtitle" style="flex:1"></strong></div>
      <div id="r-env"></div>
      <div id="r-sum"></div>
      <div id="r-groups"></div>
      <div class="row" style="margin-top:10px"><select id="r-filter" style="width:auto"><option value="">Tất cả kết quả</option><option value="failed">Fail</option><option value="flaky">Flaky</option><option value="passed">Pass</option><option value="skipped">Bỏ qua</option></select><select id="r-cause" style="width:auto"><option value="">Mọi nguyên nhân</option></select><input id="r-q" placeholder="Lọc mã/tiêu đề/bug" style="width:220px" /><span id="r-gsel" class="muted"></span></div>
      <table><thead><tr><th>Mã</th><th>Testcase</th><th>Module › Submodule</th><th>Kết quả</th><th>Nguyên nhân gợi ý</th><th>Thời gian</th><th>Bug</th></tr></thead><tbody id="r-tests"></tbody></table>
    </div>
  </section>

  <div class="card hide" id="m-card">
    <strong>Chuyển sang chế độ Nâng cao</strong>
    <p class="muted">Nâng cao cho phép chạy suite tạo hoặc sửa dữ liệu trên TEST và sửa suite kỹ thuật. Chỉ Lead QA bật, bằng mã PIN. Mỗi lần đổi chế độ đều được ghi lại.</p>
    <p class="muted" id="m-hint"></p>
    <div class="row"><div style="flex:1"><label>Mã PIN của Lead QA</label><input id="m-pin" type="password" autocomplete="off" /></div><div style="flex:1"><label>Tên người bật</label><input id="m-who" placeholder="Trinh" /></div></div>
    <div class="row" style="margin-top:12px"><button class="b" id="m-ok">Bật Nâng cao</button><button class="s" id="m-cancel">Hủy, giữ Người mới</button></div>
    <div id="m-msg"></div>
    <details style="margin-top:8px"><summary class="muted">Lịch sử đổi chế độ</summary><div id="m-log" class="muted"></div></details>
  </div>

  <section id="v-health" class="hide">
    <div class="card"><div class="row"><strong style="flex:1">Kiểm tra máy trước khi chạy test</strong><button class="b" id="h-run">Kiểm tra lại</button></div>
    <p class="muted">Xanh là sẵn sàng, vàng là nên xem lại, đỏ là phải sửa trước khi chạy. Trang này không hiện mật khẩu.</p>
    <table><thead><tr><th style="width:28px"></th><th>Mục</th><th>Tình trạng</th><th>Cách sửa</th></tr></thead><tbody id="h-body"></tbody></table><div id="h-loginmsg"></div><div id="h-msg"></div></div>
    <div class="card" id="pin-card"><strong>Mã PIN Lead QA</strong>
      <p class="muted">Chỉ người có mã PIN mới bật được chế độ Nâng cao trên máy này. Lead QA đặt một lần khi cài máy; đổi PIN cần nhập PIN hiện tại. Mã chỉ lưu dạng mã hóa trên máy, không lên GitHub.</p>
      <div class="row"><div style="flex:1" id="pin-oldbox"><label>PIN hiện tại</label><input id="pin-old" type="password" autocomplete="off" /></div><div style="flex:1"><label>PIN mới (ít nhất 4 ký tự)</label><input id="pin-new" type="password" autocomplete="off" /></div><div style="flex:1"><label>Nhập lại PIN mới</label><input id="pin-new2" type="password" autocomplete="off" /></div><div style="flex:1"><label>Tên Lead QA</label><input id="pin-who" placeholder="Trinh" /></div></div>
      <div class="row" style="margin-top:12px"><button class="b" id="pin-save">Lưu PIN</button></div><div id="pin-msg"></div>
    </div>
    <div class="card"><strong>Tài khoản đăng nhập môi trường test</strong>
      <p class="muted">Điền tên đăng nhập và mật khẩu cho từng vai trò. Ô mật khẩu luôn để trống khi mở trang: ô nào để trống thì giữ nguyên giá trị cũ. Mật khẩu chỉ lưu trên máy này (file <code id="e-file">config/.env.test</code>), không đưa lên GitHub, không hiện lại ở đây.</p>
      <div id="e-fields"></div>
      <div class="row" style="margin-top:12px"><button class="b" id="e-save">Lưu tài khoản</button></div><div id="e-msg"></div>
    </div>
  </section>

  <section id="v-sync" class="hide">
    <div class="card">
      <div class="row"><strong style="flex:1">Đồng bộ với GitHub</strong><button class="s" id="y-refresh">Kiểm tra lại</button></div>
      <div id="y-status"></div>
      <p class="muted">Đồng bộ lên chỉ đưa testcase, suite, plan (thư mục specs, qa, scenarios, rules, flows) lên một <b>nhánh riêng</b>, không bao giờ đẩy thẳng main. Sau đó bấm link tạo Pull Request để Lead QA xem và gộp.</p>
      <label>Bạn đã thay đổi gì (ghi ngắn)</label><input id="y-msg" placeholder="${ph('syncMessage', 'Thêm 5 testcase tìm kiếm')}" />
      <label>Tên bạn</label><input id="y-who" placeholder="Lan" />
      <div class="row" style="margin-top:12px"><button class="b" id="y-up">⬆ Đồng bộ lên</button><button class="s" id="y-down">⬇ Lấy bản mới nhất</button></div>
      <div id="y-msgbox"></div>
    </div>
  </section>

  <section id="v-lint" class="hide">
    <div class="card"><div class="row"><strong style="flex:1">Kiểm tra qa/suites.json và qa/plans.json</strong><button class="b" id="l-run">Kiểm tra lại</button></div><div id="l-out"></div></div>
  </section>
  <p class="muted">Testcase, suite và plan lưu ngay trên máy này (mỗi lần lưu testcase có bản sao lưu tự động). Khi xong việc, bấm tab Đồng bộ để gửi lên cho Lead QA duyệt.</p>
</main>
<script>
const $ = (id) => document.getElementById(id);
const H = { 'Content-Type': 'application/json', 'x-workbench': '1' };
function el(tag, text, cls) { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
function lines(v) { return (v || '').split(/\\n/).map((x) => x.trim()).filter(Boolean); }
function msg(box, kind, text) { const b = $(box); b.innerHTML = ''; if (text) b.appendChild(el('div', text, 'msg ' + kind)); }
async function api(method, url, body) {
  const r = await fetch(url, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, ...j };
}
function tab(name) {
  for (const t of ['home', 'health', 'tc', 'labels', 'suite', 'plan', 'lint', 'run', 'sync']) { $('v-' + t).classList.toggle('hide', t !== name); $('t-' + t).classList.toggle('on', t === name); }
  if (name === 'home') loadHome();
  if (name === 'labels') initLabels();
  if (name === 'lint') runLint();
  if (name === 'health') { runHealth(); loadEnvForm(); loadPinCard(); }
  if (name === 'sync') loadSync(true);
  if (name === 'tc') { if (!CAT) initTc(); initModuleTc(); }
  if (name === 'run') { pollRun(); loadResults(); }
}
$('t-home').onclick = () => tab('home'); $('t-labels').onclick = () => tab('labels'); $('t-health').onclick = () => tab('health'); $('t-sync').onclick = () => tab('sync'); $('t-tc').onclick = () => tab('tc'); $('t-suite').onclick = () => tab('suite'); $('t-plan').onclick = () => tab('plan'); $('t-lint').onclick = () => tab('lint'); $('t-run').onclick = () => tab('run');

async function runLint() {
  const r = await api('GET', '/api/qa/lint');
  const out = $('l-out'); out.innerHTML = '';
  const f = r.findings || [];
  if (!f.length) return out.appendChild(el('div', 'Không có lỗi hay cảnh báo.', 'msg ok'));
  for (const x of f) out.appendChild(el('div', x.kind + ' ' + x.id + ': ' + x.message, 'msg ' + (x.level === 'error' ? 'err' : 'warn')));
}
$('l-run').onclick = runLint;

// ---------- W.2: Test case keyword ----------
let CAT = null, FILES = [], CASES = [], curCase = null, rawMode = false;
const FIELDS = ['TestcaseID','Function','Coverage Category','Case','Summary','Role','Severity','Priority','Requirement Ref','Precondition','Input Data','Expected Results','Status','BugID'];
function opt(sel, values, cur) { sel.innerHTML = ''; for (const v of values) { const o = el('option', v); o.value = v; if (v === cur) o.selected = true; sel.appendChild(o); } }
async function initTc() {
  CAT = await api('GET', '/api/qa/tc/catalog');
  await loadFiles();
}
async function loadFiles(selectFile) {
  FILES = (await api('GET', '/api/qa/tc/files')).files || [];
  const f = $('c-file'); f.innerHTML = '';
  for (const x of FILES) { const o = el('option', x.file + '  (' + x.sheets.reduce((a, s) => a + s.cases, 0) + ' TC)'); o.value = x.file; f.appendChild(o); }
  if (selectFile) f.value = selectFile;
  await onFile();
}
async function onFile() {
  const file = FILES.find((x) => x.file === $('c-file').value);
  opt($('c-sheet'), file ? file.sheets.map((s) => s.name) : [], null);
  msg('c-filemsg');
  if (!file) return;
  const ro = file.sheets.filter((s) => !s.editable).map((s) => s.name);
  if (ro.length) msg('c-filemsg', 'warn', 'Sheet chỉ xem (cột khác bộ chuẩn 17 cột): ' + ro.join(', ') + '. Muốn sửa, chép TC sang file Workbench.');
  CASES = (await api('GET', '/api/qa/tc/cases?file=' + encodeURIComponent(file.file))).cases || [];
  renderCases();
}
function sheetEditable() { const file = FILES.find((x) => x.file === $('c-file').value); const sh = file && file.sheets.find((s) => s.name === $('c-sheet').value); return !!(sh && sh.editable); }
function renderCases() {
  const q = $('c-search').value.toLowerCase(), sheet = $('c-sheet').value;
  const tb = $('c-body'); tb.innerHTML = '';
  for (const c of CASES.filter((c) => c.sheet === sheet && (!q || (c.id + ' ' + c.summary).toLowerCase().includes(q)))) {
    const tr = el('tr'); if (curCase && curCase.id === c.id && curCase.sheet === c.sheet) tr.className = 'sel';
    tr.appendChild(el('td', c.id)); tr.appendChild(el('td', c.summary)); tr.appendChild(el('td', c.priority));
    const td = el('td'); td.appendChild(el('span', c.auto || '–', 'st ' + (c.auto === 'Yes' ? 'Done' : 'Draft'))); if (c.bugKnown) td.appendChild(el('span', ' bug', 'muted')); tr.appendChild(td);
    tr.style.cursor = 'pointer'; tr.onclick = () => openCase(c); tb.appendChild(tr);
  }
}
$('c-file').onchange = onFile; $('c-sheet').onchange = renderCases; $('c-search').oninput = renderCases;
$('c-newfile').onclick = async () => {
  const r = await api('POST', '/api/qa/tc/new-file', { module: $('c-module').value });
  if (!r.ok) return msg('c-filemsg', 'err', r.error || 'Lỗi');
  await loadFiles(r.file); msg('c-filemsg', 'ok', 'Đã tạo ' + r.file);
};
function splitLine(line) {
  const t = line.replace(/^\\s*\\d+\\.\\s*/, '').trim(); const f = t.split('|').map((x) => x.trim());
  const action = f[0] || ''; const comps = (CAT.actionComponents[action] || []);
  if (f[1] !== undefined && comps.includes(f[1])) return { action, component: f[1], name: f[2] || '', data: f.slice(3).join(' | ') };
  return { action, component: '', name: f[1] || '', data: f.slice(2).join(' | ') };
}
function stepRow(st) {
  const tr = el('tr');
  const n = el('td', ''); n.className = 'muted';
  const a = el('select'); opt(a, ['', ...CAT.actions], st.action);
  const c = el('select');
  const name = el('input'); name.value = st.name || ''; name.setAttribute('list', 'dl-names');
  const data = el('input'); data.value = st.data || '';
  const fillComp = () => { opt(c, ['', ...(CAT.actionComponents[a.value] || [])], st.component || ''); };
  const fillNames = () => {
    const dl = $('dl-names'); dl.innerHTML = '';
    const comp = c.value || (CAT.actionComponents[a.value] || [])[0];
    for (const v of (CAT.names[comp] || [])) { const o = el('option'); o.value = v; dl.appendChild(o); }
    if (comp === 'luồng' && CAT.flows[name.value]) { const f = CAT.flows[name.value]; data.placeholder = [...f.params, ...f.optional.map((x) => x + '?')].map((p) => p + ' = …').join('; '); }
    else if (comp === 'dropdown' && CAT.options[name.value]) data.placeholder = CAT.options[name.value].join(' / ');
    else data.placeholder = '';
  };
  a.onchange = () => { st.component = ''; fillComp(); fillNames(); };
  c.onchange = fillNames; name.onfocus = fillNames; name.onchange = fillNames;
  fillComp();
  const tools = el('td');
  for (const [lab, fn] of [['↑', () => tr.previousSibling && tr.parentNode.insertBefore(tr, tr.previousSibling)], ['↓', () => tr.nextSibling && tr.parentNode.insertBefore(tr.nextSibling, tr)], ['✕', () => tr.remove()]]) {
    const b = el('button', lab, 's b'); b.style.padding = '3px 7px'; b.style.marginRight = '3px'; b.onclick = () => { fn(); numberSteps(); }; tools.appendChild(b);
  }
  for (const x of [n, a, c, name, data]) { const td = x.tagName === 'TD' ? x : el('td'); if (x.tagName !== 'TD') td.appendChild(x); tr.appendChild(td); }
  tr.appendChild(tools);
  tr._get = () => ({ action: a.value, component: c.value, name: name.value.trim(), data: data.value.trim() });
  return tr;
}
function numberSteps() { [...$('c-steps').tBodies[0].rows].forEach((r, i) => { r.cells[0].textContent = String(i + 1); }); }
function setSteps(lines) { const tb = $('c-steps').tBodies[0]; tb.innerHTML = ''; for (const l of lines) tb.appendChild(stepRow(splitLine(l))); numberSteps(); }
function getSteps() {
  if (rawMode) return $('c-raw').value.split(/\\n/).map((x) => x.trim()).filter(Boolean);
  return [...$('c-steps').tBodies[0].rows].map((r) => r._get()).filter((s) => s.action).map((s) => [s.action, s.component, s.name, s.data].filter((x, i) => i < 3 ? (x !== '' || i === 2) : x !== '').join(' | '));
}
$('c-addstep').onclick = () => { $('c-steps').tBodies[0].appendChild(stepRow({ action: '', component: '', name: '', data: '' })); numberSteps(); };
$('c-rawtoggle').onclick = () => { rawMode = !rawMode; if (rawMode) $('c-raw').value = getStepsFromTable().join('\\n'); $('c-rawbox').classList.toggle('hide', !rawMode); $('c-steps').classList.toggle('hide', rawMode); $('c-rawtoggle').textContent = rawMode ? 'Về dạng bảng' : 'Dán dạng chữ'; if (!rawMode) setSteps($('c-raw').value.split(/\\n/).filter((x) => x.trim())); };
function getStepsFromTable() { const m = rawMode; rawMode = false; const r = getSteps(); rawMode = m; return r; }
$('c-rawapply').onclick = () => { setSteps($('c-raw').value.split(/\\n/).filter((x) => x.trim())); rawMode = false; $('c-rawbox').classList.add('hide'); $('c-steps').classList.remove('hide'); $('c-rawtoggle').textContent = 'Dán dạng chữ'; };
function openCase(c) {
  curCase = c;
  $('c-form').classList.remove('hide');
  $('c-title').textContent = c ? 'Sửa ' + c.id : 'TC mới trong ' + $('c-sheet').value;
  const f = (c && c.fields) || {};
  for (const k of FIELDS) { const i = $('f-' + k); if (i) i.value = f[k] || ''; }
  const note = f.Note || ''; const m = /^\\s*\\[Auto:\\s*(Yes|No)\\s*(\\|\\s*Bug-known)?\\s*\\]\\s*/i.exec(note);
  $('c-auto').value = c ? (c.auto || 'No') : 'Yes'; $('c-bug').checked = !!(c && c.bugKnown); $('c-note').value = m ? note.slice(m[0].length) : note;
  setSteps(c ? (f['Test Steps'] || '').split(/\\n/).filter((x) => x.trim()) : ['Mở | màn hình | ', 'Kiểm tra | hiển thị | ']);
  const editable = sheetEditable();
  $('c-ro').textContent = editable ? '' : '(sheet chỉ xem)';
  $('c-save').disabled = !editable; $('c-del').disabled = !editable || !c; $('c-del').classList.toggle('hide', !c);
  msg('c-msg'); $('c-check-out').innerHTML = ''; renderCases();
}
$('c-new').onclick = () => { if (!$('c-sheet').value) return msg('c-filemsg', 'warn', 'Chọn hoặc tạo file trước'); openCase(null); };
$('c-cancel').onclick = () => { $('c-form').classList.add('hide'); curCase = null; renderCases(); };
function renderCheck(r) {
  const b = $('c-check-out'); b.innerHTML = '';
  if (!r) return;
  for (const i of r.issues || []) b.appendChild(el('div', (i.line ? 'Bước ' + i.line + ': ' : '') + i.message, 'msg ' + (i.level === 'error' ? 'err' : 'warn')));
  if (r.ok && !(r.issues || []).length) b.appendChild(el('div', 'Các bước hợp lệ.', 'msg ok'));
  if (r.steps && r.steps.length) { const ol = el('ol'); ol.className = 'muted'; for (const s of r.steps) ol.appendChild(el('li', (s.viaFlow ? '[' + s.viaFlow + '] ' : '') + s.text)); b.appendChild(el('p', 'Runner sẽ làm:', 'muted')); b.appendChild(ol); }
}
$('c-check').onclick = async () => renderCheck(await api('POST', '/api/qa/tc/validate', { steps: getSteps(), auto: $('c-auto').value }));
$('c-save').onclick = async () => {
  const fields = {}; for (const k of FIELDS) fields[k] = $('f-' + k).value;
  const body = { file: $('c-file').value, sheet: $('c-sheet').value, originalId: curCase ? curCase.id : undefined, fields, steps: getSteps(), auto: $('c-auto').value, bugKnown: $('c-bug').checked, noteText: $('c-note').value };
  const r = await api('POST', '/api/qa/tc/save', body);
  renderCheck(r.check);
  if (!r.ok) return msg('c-msg', 'err', (r.errors || [r.error || 'Lỗi']).map((x) => '• ' + x).join('\\n'));
  const file = $('c-file').value, sheet = $('c-sheet').value;
  CASES = (await api('GET', '/api/qa/tc/cases?file=' + encodeURIComponent(file))).cases || [];
  const c = CASES.find((x) => x.sheet === sheet && x.id === r.id); if (c) openCase(c);
  msg('c-msg', 'ok', 'Đã lưu ' + r.id + ' vào ' + file + '. Bản sao lưu: ' + r.backup + '. Nhớ commit file Excel.');
};
$('c-del').onclick = async () => {
  if (!curCase) return;
  const r = await api('POST', '/api/qa/tc/delete', { file: $('c-file').value, sheet: curCase.sheet, id: curCase.id });
  if (!r.ok) return msg('c-msg', 'err', r.error || 'Lỗi');
  $('c-form').classList.add('hide'); curCase = null; await onFile(); msg('c-filemsg', 'ok', 'Đã xóa. Bản sao lưu: ' + r.backup);
};


// ---------- W.3: Chạy suite/plan và kết quả ----------
async function fillTcFiles() {
  const dl = $('dl-tcfiles'); if (dl.childElementCount) return;
  const r = await api('GET', '/api/qa/tc/files');
  for (const f of r.files || []) { const o = el('option'); o.value = f.file; dl.appendChild(o); }
}
async function runHealth() {
  const tb = $('h-body'); tb.innerHTML = ''; msg('h-msg', 'warn', 'Đang kiểm tra…');
  const r = await api('GET', '/api/qa/health');
  const icon = { ok: '🟢', warn: '🟡', fail: '🔴' };
  for (const it of r.items || []) {
    const tr = el('tr');
    tr.appendChild(el('td', icon[it.status] || '')); tr.appendChild(el('td', it.label)); tr.appendChild(el('td', it.detail));
    const fx = el('td', it.fix || '');
    if (it.action) { const b = el('button', it.action.label, 'b'); b.style.marginLeft = '8px'; b.onclick = () => healthAction(it.action.id, b); fx.appendChild(b); }
    tr.appendChild(fx);
    tb.appendChild(tr);
  }
  const bad = (r.items || []).filter((x) => x.status === 'fail').length;
  const noSession = (r.items || []).filter((x) => /^role-/.test(x.id) && /chưa có phiên/.test(x.detail || ''));
  if (bad) msg('h-msg', 'err', bad + ' mục đỏ cần sửa trước khi chạy test.');
  else if (noSession.length) msg('h-msg', 'warn', 'Máy chạy được test, nhưng ' + noSession.map((x) => x.label.replace(/^Tài khoản /, '')).join(', ') + ' chưa có phiên đăng nhập: thu nhãn màn hình cần đăng nhập trước, bấm "Đăng nhập và lưu phiên" ở dòng tương ứng.');
  else msg('h-msg', 'ok', 'Máy sẵn sàng chạy test (môi trường ' + (r.env || '') + ').');
}
$('h-run').onclick = runHealth;
async function healthAction(id, btn) {
  if (id === 'set-pin') { $('pin-card').scrollIntoView({ behavior: 'smooth' }); $('pin-new').focus(); return; }
  btn.disabled = true;
  const r = await api('POST', '/api/qa/health/' + id);
  // G-41: kết quả đăng nhập ở ô riêng h-loginmsg, runHealth không ghi đè
  msg(r.login || /^login-/.test(id) ? 'h-loginmsg' : 'h-msg', r.ok ? (r.login ? 'warn' : 'ok') : 'err', r.ok ? (r.message || 'Đã xong.') : (r.error || 'Không làm được'));
  if (r.ok && r.login) return pollLogin(btn);
  if (r.ok) setTimeout(runHealth, 600); else btn.disabled = false;
}
// G-31: chờ đăng nhập xong rồi báo bằng lời thường
async function pollLogin(btn) {
  for (let i = 0; i < 120; i++) {
    await new Promise((ok) => setTimeout(ok, 1500));
    const s = (await api('GET', '/api/qa/health/login')).login;
    if (!s || s.status === 'running') { msg('h-loginmsg', 'warn', 'Đang đăng nhập vai ' + (s ? s.label : '') + '…'); continue; }
    msg('h-loginmsg', s.status === 'done' ? 'ok' : 'err', s.status === 'done' ? 'Đã đăng nhập vai ' + s.label + ' và lưu phiên lúc ' + new Date(s.endedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + '.' : 'Vai ' + s.label + ': ' + (s.error || 'Đăng nhập không thành công'));
    btn.disabled = false;
    return runHealth();
  }
}
function loadPinCard() { $('pin-oldbox').classList.toggle('hide', !modeInfo.hasPin); $('pin-save').textContent = modeInfo.hasPin ? 'Đổi PIN' : 'Đặt PIN'; }
$('pin-save').onclick = async () => {
  if ($('pin-new').value !== $('pin-new2').value) return msg('pin-msg', 'err', 'Hai lần nhập PIN mới không giống nhau');
  const r = await api('POST', '/api/qa/mode/pin', { pin: $('pin-new').value, oldPin: $('pin-old').value, who: $('pin-who').value });
  for (const k of ['pin-old', 'pin-new', 'pin-new2']) $(k).value = '';
  msg('pin-msg', r.ok ? 'ok' : 'err', r.ok ? (r.created ? 'Đã đặt PIN. Từ giờ bật Nâng cao cần PIN này.' : 'Đã đổi PIN.') : (r.error || 'Lỗi'));
  await loadMode(); loadPinCard(); if (r.ok) runHealth();
};
async function loadEnvForm() {
  const r = await api('GET', '/api/qa/env');
  const box = $('e-fields'); box.innerHTML = '';
  $('e-file').textContent = 'config/.env.' + (r.env || 'test');
  for (const f of r.fields || []) {
    const lab = el('label', f.label + (f.secret ? (f.has ? ' (đã có, để trống nếu không đổi)' : ' (chưa có)') : ''));
    const inp = el('input'); inp.dataset.key = f.key; inp.autocomplete = 'off';
    if (f.secret) inp.type = 'password';
    else if (f.key === 'BASE_URL') inp.value = f.value || '';
    else inp.placeholder = f.has ? 'đã có, để trống nếu không đổi' : 'chưa có';
    box.appendChild(lab); box.appendChild(inp);
  }
}
$('e-save').onclick = async () => {
  const values = {};
  for (const inp of $('e-fields').querySelectorAll('input')) if (inp.value.trim()) values[inp.dataset.key] = inp.value;
  const r = await api('POST', '/api/qa/env', values);
  msg('e-msg', r.ok ? 'ok' : 'err', r.ok ? 'Đã lưu: ' + r.changed.length + ' ô (' + r.changed.join(', ') + '). Bấm Kiểm tra lại để xem tài khoản đã xanh chưa.' : (r.error || 'Lỗi'));
  if (r.ok) { loadEnvForm(); runHealth(); }
};
async function loadSync(fetchMain) {
  const box = $('y-status'); box.innerHTML = ''; box.appendChild(el('div', 'Đang kiểm tra…', 'muted'));
  const r = await api('GET', '/api/qa/sync' + (fetchMain ? '' : '?fetch=0'));
  box.innerHTML = '';
  if (!r.ok) { box.appendChild(el('div', r.error || 'Lỗi', 'msg err')); return; }
  const lines = [];
  // G-37: luôn nói máy đang ở bản nào bằng lời thường; tên nhánh chỉ hiện ở Nâng cao
  lines.push(r.where || '');
  if (document.body.classList.contains('m-nang-cao')) lines.push('Nhánh: ' + r.branch);
  // G-36: chỉ báo "không kiểm tra được GitHub" khi đã thử lấy bản mới mà lỗi; lần xem nhanh (không hỏi GitHub) thì nói rõ là chưa kiểm
  if (r.behindMain > 0) lines.push('Máy đang chậm ' + r.behindMain + ' thay đổi so với main trên GitHub' + (r.dataChanges.length ? ': bấm Đồng bộ lên, hệ thống tự gộp bản mới.' : ': bấm Lấy bản mới nhất.'));
  else if (r.fetched) lines.push('Đã khớp bản mới nhất của main.');
  else if (fetchMain) lines.push('Không kiểm tra được GitHub (mạng hoặc đăng nhập Git). Bấm Kiểm tra lại sau ít phút.');
  else lines.push('Chưa hỏi lại GitHub sau thao tác vừa rồi; bấm Kiểm tra lại để xem máy có chậm so với main không.');
  const adv = document.body.classList.contains('m-nang-cao');
  lines.push(r.dataChanges.length ? r.dataChanges.length + ' file testcase/suite/plan chưa đồng bộ' + (adv ? ': ' + r.dataChanges.join(', ') : '.') : 'Không có thay đổi testcase/suite/plan nào chưa đồng bộ.');
  const real = r.otherChanges.filter((f) => !(r.eolOnly || []).includes(f));
  if ((r.eolOnly || []).length) lines.push((r.eolOnly || []).length + ' file chỉ khác ký tự xuống dòng (không phải thay đổi thật): "Lấy bản mới nhất" sẽ tự bỏ.');
  if (real.length) lines.push('Có ' + real.length + ' file không phải testcase bị sửa trên máy, sẽ KHÔNG được đồng bộ' + (adv ? ': ' + real.slice(0, 8).join(', ') : '') + '. Nếu không cố ý sửa: GitHub Desktop → chuột phải file → Discard changes.');
  box.appendChild(el('div', lines.join('\\n'), 'msg ' + (r.behindMain > 0 || r.otherChanges.length || (fetchMain && !r.fetched) ? 'warn' : 'ok')));
  $('sync-dot').textContent = r.dataChanges.length ? '•' : '';
}
$('y-refresh').onclick = () => loadSync(true);
$('y-up').onclick = async () => {
  if (!$('y-msg').value.trim()) return msg('y-msgbox', 'err', 'Ghi ngắn bạn đã thay đổi gì trước khi đồng bộ.');
  msg('y-msgbox', 'warn', 'Đang đồng bộ…');
  const r = await api('POST', '/api/qa/sync/up', { message: $('y-msg').value, who: $('y-who').value });
  const box = $('y-msgbox'); box.innerHTML = '';
  box.appendChild(el('div', ((r.log || []).join('\\n') + '\\n' + (r.ok ? 'Xong.' : (r.error || 'Lỗi'))).trim(), 'msg ' + (r.ok ? 'ok' : 'err')));
  if (r.prUrl) { const a = el('a', 'Bấm vào đây để tạo Pull Request cho Lead QA duyệt'); a.href = r.prUrl; a.target = '_blank'; a.rel = 'noopener'; box.appendChild(a); }
  loadSync(false);
};
$('y-down').onclick = async () => {
  msg('y-msgbox', 'warn', 'Đang lấy bản mới…');
  const r = await api('POST', '/api/qa/sync/down');
  msg('y-msgbox', r.ok ? 'ok' : 'err', ((r.log || []).join('\\n') + '\\n' + (r.ok ? '' : (r.error || 'Lỗi'))).trim());
  loadSync(false);
};
let modeInfo = { mode: 'nguoi-moi', hasPin: false, log: [] };
async function loadMode() {
  modeInfo = await api('GET', '/api/qa/mode'); $('mode').value = modeInfo.mode || 'nguoi-moi';
  document.body.classList.remove('m-nguoi-moi', 'm-nang-cao'); document.body.classList.add('m-' + (modeInfo.mode || 'nguoi-moi'));
  const lg = $('m-log'); lg.innerHTML = '';
  for (const x of (modeInfo.log || []).slice(0, 10)) lg.appendChild(el('div', new Date(x.at).toLocaleString('vi-VN') + ' · ' + (x.who || 'không ghi tên') + ' · ' + (x.event === 'dat-pin' ? 'đặt PIN' : x.event === 'doi-pin' ? 'đổi PIN' : x.to === 'nang-cao' ? 'bật Nâng cao' : 'về Người mới') + (x.ok === false ? ' (không được: ' + (x.reason || 'sai PIN') + ')' : '') + (x.host ? ' · máy ' + x.host : '')));
}
$('mode').onchange = async () => {
  const m = $('mode').value;
  if (m === 'nang-cao') {
    $('mode').value = modeInfo.mode || 'nguoi-moi';
    $('m-hint').textContent = modeInfo.hasPin ? 'Nhập mã PIN Lead QA đã đặt trên máy này.' : 'Máy này chưa đặt mã PIN Lead QA nên chưa bật được Nâng cao. Lead QA đặt PIN ở tab Kiểm tra máy.';
    $('m-pin').value = ''; msg('m-msg', '', ''); $('m-card').classList.remove('hide'); $('m-pin').focus();
    return;
  }
  await api('POST', '/api/qa/mode', { mode: m, who: $('m-who').value }); $('m-card').classList.add('hide'); await loadMode(); loadAll();
};
$('m-cancel').onclick = () => { $('m-card').classList.add('hide'); $('mode').value = modeInfo.mode || 'nguoi-moi'; };
$('m-ok').onclick = async () => {
  const r = await api('POST', '/api/qa/mode', { mode: 'nang-cao', pin: $('m-pin').value, who: $('m-who').value });
  $('m-pin').value = '';
  if (!r.ok) { msg('m-msg', 'err', r.error || 'Không đổi được chế độ'); await loadMode(); return; }
  $('m-card').classList.add('hide'); await loadMode(); loadAll();
};
loadMode();
// G-36: Workbench đang chạy bản lõi cũ trong khi máy đã lấy bản mới (sau pull) → nhắc đóng và mở lại
async function checkVersion() {
  const v = await api('GET', '/api/qa/version');
  const b = $('ver-banner');
  if (v && v.stale) { b.textContent = 'Có bản mới của Workbench trên máy (' + v.onDisk + ', đang chạy ' + v.running + '). Hãy đóng cửa sổ Workbench (cửa sổ đen) và mở lại để dùng bản mới; nếu không, một số nút có thể làm theo cách cũ.'; b.classList.remove('hide'); }
  else b.classList.add('hide');
}
checkVersion(); setInterval(checkVersion, 60000);
</script>
<script src="/workbench/run.js"></script>
<script src="/workbench/tc.js"></script>
<script src="/workbench/home.js"></script>
</body>
</html>`;
