/** Trang QA Workbench (phần 1: Test suite và Test plan). Không dùng thư viện ngoài; mọi chữ từ dữ liệu gắn bằng textContent. */
export const WORKBENCH_HTML = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>QA Workbench – beelogistics-e2e</title>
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
  .msg { font-size: 13px; padding: 8px 10px; border-radius: 6px; margin-top: 10px; white-space: pre-wrap; }
  .msg.err { background: #fee2e2; color: #991b1b; } .msg.ok { background: #dcfce7; color: #166534; } .msg.warn { background: #fef3c7; color: #92400e; }
  .muted { color: #6b7280; font-size: 12px; }
  code { background: #f3f4f6; padding: 1px 5px; border-radius: 4px; font-size: 12px; }
  .hide { display: none; }
</style>
</head>
<body>
<header>
  <h1>QA Workbench</h1>
  <nav><button id="t-suite" class="on">Test suite</button><button id="t-plan">Test plan</button><button id="t-lint">Kiểm tra (lint)</button></nav>
  <a href="/" style="margin-left:auto">← Test case (Excel)</a>
</header>
<main>
  <section id="v-suite">
    <div class="card">
      <div class="row"><strong style="flex:1">Danh sách suite</strong><button class="b" id="s-new">+ Suite mới</button></div>
      <table><thead><tr><th>Mã</th><th>Tên</th><th>Module</th><th>Ưu tiên</th><th>Chọn test theo</th><th>Cập nhật</th></tr></thead><tbody id="s-body"></tbody></table>
    </div>
    <div class="card hide" id="s-form">
      <strong id="s-title">Suite</strong>
      <div class="grid3">
        <div><label>Mã suite *</label><input id="s-id" placeholder="SUITE-AUTO-A-QUOTATION" /></div>
        <div><label>Module</label><input id="s-module" /></div>
        <div><label>Ưu tiên</label><select id="s-priority"><option value="">–</option><option>P1</option><option>P2</option><option>P3</option></select></div>
      </div>
      <label>Tên *</label><input id="s-name" />
      <label>Mô tả</label><textarea id="s-desc"></textarea>
      <div class="grid2">
        <div><label>File spec (mỗi dòng một file, trong tests/)</label><textarea id="s-files" placeholder="tests/tc.spec.ts"></textarea></div>
        <div><label>Tag (mỗi dòng một tag)</label><textarea id="s-tags" placeholder="@smoke"></textarea></div>
        <div><label>Mã TC (mỗi dòng một mã)</label><textarea id="s-tcids" placeholder="TC-PRS-BV-003"></textarea></div>
        <div><label>Grep (regex, tùy chọn)</label><input id="s-grep" /><label>Project</label><input id="s-project" placeholder="chromium" /><label>Người phụ trách</label><input id="s-owner" /></div>
      </div>
      <p class="muted">Các điều kiện cộng dồn: file VÀ tag VÀ mã TC VÀ grep. Trong một ô, các giá trị là HOẶC.</p>
      <div class="row"><button class="b" id="s-save">Lưu</button><button class="s" id="s-preview">Xem test được chọn</button><button class="s" id="s-cancel">Đóng</button><span style="flex:1"></span><button class="d" id="s-del">Xóa suite</button></div>
      <div id="s-msg"></div>
      <div id="s-list"></div>
    </div>
  </section>

  <section id="v-plan" class="hide">
    <div class="card">
      <div class="row"><strong style="flex:1">Danh sách plan</strong><button class="b" id="p-new">+ Plan mới</button></div>
      <table><thead><tr><th>Mã</th><th>Tên</th><th>Build</th><th>Môi trường</th><th>Suite</th><th>Thời gian</th><th>Trạng thái</th></tr></thead><tbody id="p-body"></tbody></table>
    </div>
    <div class="card hide" id="p-form">
      <strong id="p-title">Plan</strong>
      <div class="grid3">
        <div><label>Mã plan *</label><input id="p-id" placeholder="PLAN-REL-0812" /></div>
        <div><label>Build / release</label><input id="p-build" placeholder="release-0812" /></div>
        <div><label>Môi trường *</label><select id="p-env"><option value="test">test</option><option value="uat">uat</option></select></div>
      </div>
      <label>Tên *</label><input id="p-name" />
      <label>Suite trong plan *</label><div id="p-suites"></div>
      <div class="grid3">
        <div><label>Ngày bắt đầu</label><input id="p-start" type="date" /></div>
        <div><label>Ngày kết thúc</label><input id="p-end" type="date" /></div>
        <div><label>Trạng thái</label><select id="p-status"><option>Draft</option><option>Ready</option><option>Running</option><option>Done</option><option>Cancelled</option></select></div>
      </div>
      <div class="grid2">
        <div><label>Lịch chạy (mô tả)</label><input id="p-schedule" placeholder="Hằng ngày 20:00" /></div>
        <div><label>Người phụ trách</label><input id="p-owner" /></div>
      </div>
      <label>Tiêu chí đạt (exit criteria)</label><textarea id="p-exit"></textarea>
      <label>Ghi chú</label><textarea id="p-notes"></textarea>
      <div class="row" style="margin-top:12px"><button class="b" id="p-save">Lưu</button><button class="s" id="p-preview">Xem test trong plan</button><button class="s" id="p-cancel">Đóng</button><span style="flex:1"></span><button class="d" id="p-del">Xóa plan</button></div>
      <div id="p-msg"></div>
      <div id="p-list"></div>
    </div>
  </section>

  <section id="v-lint" class="hide">
    <div class="card"><div class="row"><strong style="flex:1">Kiểm tra qa/suites.json và qa/plans.json</strong><button class="b" id="l-run">Kiểm tra lại</button></div><div id="l-out"></div></div>
  </section>
  <p class="muted">Dữ liệu lưu ở <code>qa/suites.json</code> và <code>qa/plans.json</code>. Nhớ commit sau khi sửa. Nút Run và kết quả có ở phần 3.</p>
</main>
<script>
const $ = (id) => document.getElementById(id);
const H = { 'Content-Type': 'application/json', 'x-workbench': '1' };
let suites = [], plans = [], curSuite = null, curPlan = null;
function el(tag, text, cls) { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
function lines(v) { return (v || '').split(/\\n/).map((x) => x.trim()).filter(Boolean); }
function msg(box, kind, text) { const b = $(box); b.innerHTML = ''; if (text) b.appendChild(el('div', text, 'msg ' + kind)); }
async function api(method, url, body) {
  const r = await fetch(url, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, ...j };
}
function tab(name) {
  for (const t of ['suite', 'plan', 'lint']) { $('v-' + t).classList.toggle('hide', t !== name); $('t-' + t).classList.toggle('on', t === name); }
  if (name === 'lint') runLint();
}
$('t-suite').onclick = () => tab('suite'); $('t-plan').onclick = () => tab('plan'); $('t-lint').onclick = () => tab('lint');

function filterText(f) {
  const p = [];
  if (f.files && f.files.length) p.push('file: ' + f.files.join(', '));
  if (f.tags && f.tags.length) p.push('tag: ' + f.tags.join(' '));
  if (f.tcIds && f.tcIds.length) p.push('mã TC: ' + f.tcIds.length);
  if (f.grep) p.push('grep: ' + f.grep);
  return p.join(' · ');
}
async function loadAll() {
  suites = (await api('GET', '/api/qa/suites')).suites || [];
  plans = (await api('GET', '/api/qa/plans')).plans || [];
  const sb = $('s-body'); sb.innerHTML = '';
  for (const s of suites) {
    const tr = el('tr'); if (curSuite === s.id) tr.className = 'sel';
    for (const v of [s.id, s.name, s.module || '', s.priority || '', filterText(s.filter || {}), (s.updatedAt || '').slice(0, 10)]) tr.appendChild(el('td', v));
    tr.style.cursor = 'pointer'; tr.onclick = () => openSuite(s); sb.appendChild(tr);
  }
  if (!suites.length) { const tr = el('tr'); const td = el('td', 'Chưa có suite.', 'muted'); td.colSpan = 6; tr.appendChild(td); sb.appendChild(tr); }
  const pb = $('p-body'); pb.innerHTML = '';
  for (const p of plans) {
    const tr = el('tr'); if (curPlan === p.id) tr.className = 'sel';
    for (const v of [p.id, p.name, p.build || '', p.environment]) tr.appendChild(el('td', v));
    const tdS = el('td'); for (const s of p.suites) tdS.appendChild(el('span', s, 'tag')); tr.appendChild(tdS);
    tr.appendChild(el('td', [p.startDate, p.endDate].filter(Boolean).join(' → ')));
    const tdSt = el('td'); tdSt.appendChild(el('span', p.status, 'st ' + p.status)); tr.appendChild(tdSt);
    tr.style.cursor = 'pointer'; tr.onclick = () => openPlan(p); pb.appendChild(tr);
  }
  if (!plans.length) { const tr = el('tr'); const td = el('td', 'Chưa có plan.', 'muted'); td.colSpan = 7; tr.appendChild(td); pb.appendChild(tr); }
}

function openSuite(s) {
  curSuite = s ? s.id : null;
  const f = (s && s.filter) || {};
  $('s-form').classList.remove('hide');
  $('s-title').textContent = s ? 'Sửa suite ' + s.id : 'Suite mới';
  $('s-id').value = s ? s.id : ''; $('s-id').disabled = !!s;
  $('s-name').value = s ? s.name : ''; $('s-module').value = (s && s.module) || ''; $('s-priority').value = (s && s.priority) || '';
  $('s-desc').value = (s && s.description) || ''; $('s-owner').value = (s && s.owner) || '';
  $('s-files').value = (f.files || []).join('\\n'); $('s-tags').value = (f.tags || []).join('\\n'); $('s-tcids').value = (f.tcIds || []).join('\\n');
  $('s-grep').value = f.grep || ''; $('s-project').value = f.project || '';
  $('s-del').classList.toggle('hide', !s); $('s-preview').classList.toggle('hide', !s);
  msg('s-msg'); $('s-list').innerHTML = ''; loadAll();
}
$('s-new').onclick = () => openSuite(null);
$('s-cancel').onclick = () => { $('s-form').classList.add('hide'); curSuite = null; loadAll(); };
$('s-save').onclick = async () => {
  const body = { id: $('s-id').value, name: $('s-name').value, module: $('s-module').value, priority: $('s-priority').value, description: $('s-desc').value, owner: $('s-owner').value,
    filter: { files: lines($('s-files').value), tags: lines($('s-tags').value), tcIds: lines($('s-tcids').value), grep: $('s-grep').value, project: $('s-project').value } };
  const r = await api('POST', '/api/qa/suites' + (curSuite ? '/' + encodeURIComponent(curSuite) : ''), body);
  if (!r.ok) return msg('s-msg', 'err', (r.findings || []).map((f) => '• ' + f.message).join('\\n') || r.error || 'Lỗi');
  msg('s-msg', 'ok', 'Đã lưu ' + r.suite.id + ' vào qa/suites.json'); await loadAll(); openSuite(r.suite); msg('s-msg', 'ok', 'Đã lưu ' + r.suite.id);
};
$('s-del').onclick = async () => {
  if (!curSuite) return;
  const r = await api('DELETE', '/api/qa/suites/' + encodeURIComponent(curSuite));
  if (!r.ok) return msg('s-msg', 'err', r.message || r.error);
  $('s-form').classList.add('hide'); curSuite = null; loadAll();
};
function renderTests(box, r) {
  const b = $(box); b.innerHTML = '';
  if (r.args && r.args.length) { const p = el('p', '', 'muted'); p.appendChild(document.createTextNode('Lệnh: ')); p.appendChild(el('code', 'npx playwright test ' + r.args.map((a) => /[\\s|()]/.test(a) ? JSON.stringify(a) : a).join(' '))); b.appendChild(p); }
  if (r.error) b.appendChild(el('div', r.error, 'msg ' + (r.ok ? 'warn' : 'err')));
  if (!r.ok) return;
  b.appendChild(el('p', r.tests.length + ' test được chọn', 'muted'));
  const t = el('table'); const tb = el('tbody'); t.appendChild(tb);
  for (const x of r.tests) { const tr = el('tr'); tr.appendChild(el('td', x.title)); tr.appendChild(el('td', x.file, 'muted')); tb.appendChild(tr); }
  b.appendChild(t);
}
$('s-preview').onclick = async () => {
  if (!curSuite) return;
  $('s-list').textContent = 'Đang liệt kê (playwright --list)…';
  renderTests('s-list', await api('GET', '/api/qa/suites/' + encodeURIComponent(curSuite) + '/preview'));
};

function openPlan(p) {
  curPlan = p ? p.id : null;
  $('p-form').classList.remove('hide');
  $('p-title').textContent = p ? 'Sửa plan ' + p.id : 'Plan mới';
  $('p-id').value = p ? p.id : ''; $('p-id').disabled = !!p;
  $('p-name').value = p ? p.name : ''; $('p-build').value = (p && p.build) || ''; $('p-env').value = (p && p.environment) || 'test';
  $('p-start').value = (p && p.startDate) || ''; $('p-end').value = (p && p.endDate) || ''; $('p-status').value = (p && p.status) || 'Draft';
  $('p-schedule').value = (p && p.schedule) || ''; $('p-owner').value = (p && p.owner) || ''; $('p-exit').value = (p && p.exitCriteria) || ''; $('p-notes').value = (p && p.notes) || '';
  const box = $('p-suites'); box.innerHTML = '';
  for (const s of suites) {
    const lab = el('label'); lab.style.display = 'flex'; lab.style.gap = '6px'; lab.style.alignItems = 'center';
    const cb = el('input'); cb.type = 'checkbox'; cb.value = s.id; cb.style.width = 'auto'; cb.checked = !!(p && p.suites.includes(s.id));
    lab.appendChild(cb); lab.appendChild(el('span', s.id + ' – ' + s.name)); box.appendChild(lab);
  }
  if (!suites.length) box.appendChild(el('div', 'Chưa có suite: tạo suite trước.', 'muted'));
  $('p-del').classList.toggle('hide', !p); $('p-preview').classList.toggle('hide', !p);
  msg('p-msg'); $('p-list').innerHTML = ''; loadAll();
}
$('p-new').onclick = () => openPlan(null);
$('p-cancel').onclick = () => { $('p-form').classList.add('hide'); curPlan = null; loadAll(); };
$('p-save').onclick = async () => {
  const chosen = [...$('p-suites').querySelectorAll('input:checked')].map((x) => x.value);
  const body = { id: $('p-id').value, name: $('p-name').value, build: $('p-build').value, environment: $('p-env').value, suites: chosen, startDate: $('p-start').value, endDate: $('p-end').value,
    status: $('p-status').value, schedule: $('p-schedule').value, owner: $('p-owner').value, exitCriteria: $('p-exit').value, notes: $('p-notes').value };
  const r = await api('POST', '/api/qa/plans' + (curPlan ? '/' + encodeURIComponent(curPlan) : ''), body);
  if (!r.ok) return msg('p-msg', 'err', (r.findings || []).map((f) => '• ' + f.message).join('\\n') || r.error || 'Lỗi');
  await loadAll(); openPlan(r.plan);
  const warns = (r.findings || []).filter((f) => f.level === 'warn').map((f) => '• ' + f.message).join('\\n');
  msg('p-msg', warns ? 'warn' : 'ok', 'Đã lưu ' + r.plan.id + (warns ? '\\n' + warns : ''));
};
$('p-del').onclick = async () => {
  if (!curPlan) return;
  const r = await api('DELETE', '/api/qa/plans/' + encodeURIComponent(curPlan));
  if (!r.ok) return msg('p-msg', 'err', r.message || r.error);
  $('p-form').classList.add('hide'); curPlan = null; loadAll();
};
$('p-preview').onclick = async () => {
  if (!curPlan) return;
  $('p-list').textContent = 'Đang liệt kê…';
  const r = await api('GET', '/api/qa/plans/' + encodeURIComponent(curPlan) + '/preview');
  const b = $('p-list'); b.innerHTML = '';
  let total = 0;
  for (const s of r.suites || []) {
    const box = el('div'); box.id = 'pv-' + s.suite; b.appendChild(el('h4', s.suite)); b.appendChild(box);
    renderTests(box.id, s); if (s.ok) total += s.tests.length;
  }
  b.insertBefore(el('p', 'Tổng ' + total + ' test trong plan', 'muted'), b.firstChild);
};

async function runLint() {
  const r = await api('GET', '/api/qa/lint');
  const out = $('l-out'); out.innerHTML = '';
  const f = r.findings || [];
  if (!f.length) return out.appendChild(el('div', 'Không có lỗi hay cảnh báo.', 'msg ok'));
  for (const x of f) out.appendChild(el('div', x.kind + ' ' + x.id + ': ' + x.message, 'msg ' + (x.level === 'error' ? 'err' : 'warn')));
}
$('l-run').onclick = runLint;
loadAll();
</script>
</body>
</html>`;
