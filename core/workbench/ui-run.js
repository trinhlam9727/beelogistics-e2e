/* QA Workbench – Đợt 4 (file 07 mục 7.4–7.6): suite theo module (U.9), plan theo module (U.10), kết quả dễ đọc (U.11).
 * Chạy sau script chính của /workbench (dùng chung $, el, api, msg, lines, tab, fillTcFiles, modeInfo).
 * Mọi chữ từ dữ liệu gắn bằng textContent. */

let suites = [], plans = [], curSuite = null, curPlan = null;
let SCOPES = null, TICKED = new Set(), CASE_ROWS = [], countTimer = null, countSeq = 0;
let runFrom = 0, runTimer = null, runId = null;
/** Tiêu đề không lặp mã testcase; chỉ bỏ mã khi tiêu đề bắt đầu bằng đúng mã đó */
function titleOf(t) { return t.title.startsWith(t.id + ' ') ? t.title.slice(t.id.length + 1) : t.title; }
const RUN_LABEL = { running: 'Đang chạy', passed: 'Đạt', failed: 'Có testcase fail', stopped: 'Đã dừng', error: 'Lỗi khi chạy', waiting: 'Chờ' };
const ST_LABEL = { passed: 'Đạt', failed: 'Fail', timedOut: 'Fail (quá giờ)', interrupted: 'Fail (bị ngắt)', skipped: 'Bỏ qua', flaky: 'Chập chờn' };
const ST_COLOR = { passed: 'var(--color-success)', failed: 'var(--color-error)', timedOut: 'var(--color-error)', interrupted: 'var(--color-error)', flaky: 'var(--color-warning)', skipped: 'var(--color-text-muted)' };

function filterText(f) {
  const p = [];
  if (f.files && f.files.length) p.push('file: ' + f.files.join(', '));
  if (f.tags && f.tags.length) p.push('tag: ' + f.tags.join(' '));
  if (f.tcIds && f.tcIds.length) p.push('mã TC: ' + f.tcIds.length);
  if (f.grep) p.push('grep: ' + f.grep);
  return p.join(' · ');
}
function scopeText(sc) {
  if (!sc) return '';
  const p = [];
  if (sc.priority && sc.priority.length) p.push('Priority ' + sc.priority.join('/'));
  if (sc.case && sc.case.length) p.push('Case ' + sc.case.join('/'));
  if (sc.role && sc.role.length) p.push('Role ' + sc.role.join('/'));
  const f = p.length ? 'lọc ' + p.join(', ') : 'mọi testcase tự động';
  return sc.tcIds && sc.tcIds.length ? sc.tcIds.length + ' testcase đã tick (' + f + ')' : f;
}
const scopeLabel = (unit) => { const c = (SCOPES || []).find((x) => x.unit === unit); return c ? c.label.replace(' (cả module)', '') : unit; };
function impactCell(s) {
  const ti = el('td', s.impact && s.impact.readOnly ? 'Chỉ đọc' : 'Tạo/đổi dữ liệu');
  ti.title = (s.impact && s.impact.reason) || '';
  ti.style.color = s.impact && s.impact.readOnly ? 'var(--color-success)' : 'var(--color-warning)';
  return ti;
}

/** Danh sách module kèm số testcase tự động. Lấy lại từ máy chủ mỗi khi mở trang 3.1/3.2
 * (G-45: lưu testcase rồi sang Suite trong cùng phiên trang phải thấy số mới, không cần tải lại trang). */
async function loadScopes(force) {
  if (SCOPES && !force) return SCOPES;
  SCOPES = (await api('GET', '/api/qa/scopes')).scopes || [];
  const sel = $('s-unit'); const keep = sel.value; sel.innerHTML = '';
  const o0 = el('option', '– Chọn module –'); o0.value = ''; sel.appendChild(o0);
  for (const c of SCOPES) { const o = el('option', (c.subId ? '   ' : '') + c.label + (c.auto ? '  (' + c.auto + ' tự động)' : '  (chưa có testcase tự động)')); o.value = c.unit; sel.appendChild(o); }
  const o1 = el('option', 'Không theo module (bộ kỹ thuật – mục Nâng cao)'); o1.value = '-'; sel.appendChild(o1);
  sel.value = keep;
  const mf = $('s-mfilter'); const keepMf = mf.value;
  mf.innerHTML = ''; const m0 = el('option', 'Mọi module'); m0.value = ''; mf.appendChild(m0);
  for (const c of SCOPES) if (!c.subId) { const o = el('option', c.label.replace(' (cả module)', '')); o.value = c.moduleId; mf.appendChild(o); }
  mf.value = keepMf;
  return SCOPES;
}
/** Gọi khi mở trang 3.1 Suite hoặc 3.2 Plan: lấy lại module, suite, plan từ máy chủ */
function refreshSuitePlan() { return loadAll(true); }

async function loadAll(force) {
  await loadScopes(force);
  const [rs, rp] = await Promise.all([api('GET', '/api/qa/suites'), api('GET', '/api/qa/plans')]);
  suites = rs.suites || []; plans = rp.plans || [];
  const mf = $('s-mfilter').value;
  const sb = $('s-body'); sb.innerHTML = '';
  const tb = $('s-tbody'); tb.innerHTML = '';
  const modSuites = suites.filter((s) => s.scope).sort(bySuiteOrder);
  let hiddenEmpty = 0;
  for (const s of modSuites) {
    if (mf && s.scope.unit.split('.')[0] !== mf) continue;
    if (s.builtin && !s.count && !$('s-showempty').checked) { hiddenEmpty++; continue; }
    const tr = el('tr'); if (curSuite === s.id) tr.className = 'sel';
    const tdN = el('td', s.name); if (s.builtin) tdN.appendChild(el('span', 'Mặc định', 'pill')); else tdN.appendChild(el('div', s.id, 'muted'));
    tr.appendChild(tdN);
    tr.appendChild(el('td', scopeLabel(s.scope.unit)));
    tr.appendChild(el('td', scopeText(s.scope)));
    const tc = el('td', s.count == null ? '—' : String(s.count), 'num'); if (s.count === 0 || s.count == null) tc.style.color = 'var(--color-text-muted)'; tr.appendChild(tc);
    tr.appendChild(impactCell(s));
    tr.appendChild(el('td', fmtDT(s.updatedAt)));
    tr.style.cursor = 'pointer'; tr.onclick = () => openSuite(s); sb.appendChild(tr);
  }
  if (!sb.childElementCount) { const tr = el('tr'); const td = el('td', 'Chưa có suite có testcase tự động cho module này.', 'muted'); td.colSpan = 6; tr.appendChild(td); sb.appendChild(tr); }
  $('s-emptynote').textContent = hiddenEmpty ? hiddenEmpty + ' module/submodule chưa có testcase tự động đang ẩn.' : '';
  for (const s of suites.filter((x) => !x.scope)) {
    const tr = el('tr'); if (curSuite === s.id) tr.className = 'sel';
    for (const v of [s.id, s.name, filterText(s.filter || {})]) tr.appendChild(el('td', v));
    tr.appendChild(impactCell(s)); tr.appendChild(el('td', fmtDT(s.updatedAt)));
    tr.style.cursor = 'pointer'; tr.onclick = () => openSuite(s); tb.appendChild(tr);
  }
  renderPlanList();
}
$('s-mfilter').onchange = () => loadAll(); $('s-showempty').onchange = () => loadAll();
/** Thứ tự theo config/modules.json: module, rồi submodule; suite mặc định trước suite tự tạo */
function bySuiteOrder(a, b) {
  const idx = (u) => { const i = (SCOPES || []).findIndex((x) => x.unit === u); return i < 0 ? 999 : i; };
  return idx(a.scope.unit) - idx(b.scope.unit) || (a.builtin ? 0 : 1) - (b.builtin ? 0 : 1) || a.id.localeCompare(b.id);
}
/** Gom lý do không chạy thành vài nhóm dễ đọc */
function reasonGroups(rows) {
  const g = new Map();
  for (const c of rows) {
    const k = /chưa bật Chạy tự động/.test(c.reason) ? 'chưa bật chạy tự động' : /đổi trạng thái/.test(c.reason) ? 'đổi trạng thái (chỉ chạy ở Nâng cao)' : /người mới/.test(c.reason) ? 'có bước lưu/đổi dữ liệu (Người mới không chạy)' : /cách ly/.test(c.reason) ? 'đang cách ly' : 'lý do khác';
    g.set(k, (g.get(k) || 0) + 1);
  }
  return [...g.entries()].map(([k, n]) => n + ' ' + k).join(', ');
}

// ---------- U.9: form suite ----------
function checks(box, values, cur) {
  const b = $(box); b.innerHTML = '';
  if (!values.length) { b.appendChild(el('span', '(file chưa có giá trị nào)', 'muted')); return; }
  for (const v of values) {
    const lab = el('label'); const cb = el('input'); cb.type = 'checkbox'; cb.value = v; cb.checked = (cur || []).includes(v);
    cb.onchange = scheduleCount; lab.appendChild(cb); lab.appendChild(document.createTextNode(v)); b.appendChild(lab);
  }
}
const checked = (box) => [...$(box).querySelectorAll('input:checked')].map((x) => x.value);
const pickMode = () => ($('s-pick-tick').checked ? 'tick' : 'all');

function fillFilters(unit, sc) {
  const c = (SCOPES || []).find((x) => x.unit === unit);
  checks('s-f-pri', c ? c.priorities : [], sc && sc.priority);
  checks('s-f-case', c ? c.caseValues : [], sc && sc.case);
  checks('s-f-role', c ? c.roles : [], sc && sc.role);
}
function formReadOnly(ro) {
  for (const id of ['s-unit', 's-name', 's-priority', 's-desc', 's-owner', 's-pick-all', 's-pick-tick', 's-id', 's-module', 's-project', 's-files', 's-tags', 's-tcids', 's-grep', 's-tcfile']) $(id).disabled = ro;
  for (const cb of document.querySelectorAll('#s-f-pri input, #s-f-case input, #s-f-role input')) cb.disabled = ro;
  $('s-tickall').disabled = ro; $('s-untick').disabled = ro;
}
function setUnitMode(unit) {
  const tech = unit === '-';
  $('s-modbox').classList.toggle('hide', tech || !unit);
  if (tech) $('s-adv').open = true;
}

async function openSuite(s, asCopy) {
  await loadScopes();
  const builtin = !!(s && s.builtin && !asCopy);
  curSuite = s && !asCopy ? s.id : null;
  const f = (s && s.filter) || {};
  const sc = s && s.scope;
  $('s-form').classList.remove('hide');
  $('s-title').textContent = asCopy ? 'Suite mới (tạo từ ' + s.id + ')' : builtin ? s.name : s ? 'Sửa suite ' + s.id : 'Suite mới';
  $('s-badge').innerHTML = ''; if (builtin) $('s-badge').appendChild(el('span', 'Suite mặc định: chỉ xem và chạy', 'pill'));
  $('s-unit').value = sc ? sc.unit : s ? '-' : '';
  $('s-name').value = s ? (asCopy ? s.name.replace(/^Tất cả testcase tự động – /, '') + ' – riêng' : s.name) : '';
  $('s-priority').value = (s && s.priority) || '';
  $('s-desc').value = (s && s.description) || ''; $('s-owner').value = (s && s.owner) || '';
  $('s-id').value = s && !asCopy && !builtin ? s.id : ''; $('s-id').disabled = !!curSuite;
  $('s-module').value = (s && !sc && s.module) || '';
  $('s-files').value = (f.files || []).join('\n'); $('s-tags').value = (f.tags || []).join('\n'); $('s-tcids').value = (f.tcIds || []).join('\n');
  $('s-grep').value = f.grep || ''; $('s-project').value = f.project || ''; $('s-tcfile').value = f.tcFile || ''; fillTcFiles();
  $('s-adv').open = !!(s && !sc);
  TICKED = new Set((sc && sc.tcIds) || []);
  $('s-pick-tick').checked = !!(sc && sc.tcIds && sc.tcIds.length); $('s-pick-all').checked = !$('s-pick-tick').checked;
  fillFilters(sc ? sc.unit : '', sc);
  setUnitMode($('s-unit').value);
  formReadOnly(builtin);
  $('s-save').classList.toggle('hide', builtin);
  $('s-copy').classList.toggle('hide', !(s && sc && !asCopy));
  $('s-del').classList.toggle('hide', !curSuite || builtin);
  $('s-preview').classList.toggle('hide', !curSuite);
  $('s-run').classList.toggle('hide', !curSuite);
  $('s-cq').value = '';
  msg('s-msg'); $('s-list').innerHTML = '';
  refreshCount();
  $('s-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('s-new').onclick = () => openSuite(null);
$('s-copy').onclick = () => { const s = suites.find((x) => x.id === curSuite); if (s) openSuite(s, true); };
$('s-cancel').onclick = () => { $('s-form').classList.add('hide'); curSuite = null; loadAll(); };
$('s-unit').onchange = () => { TICKED = new Set(); fillFilters($('s-unit').value, null); setUnitMode($('s-unit').value); if (!$('s-name').value && $('s-unit').value && $('s-unit').value !== '-') $('s-name').value = scopeLabel($('s-unit').value) + ' – '; refreshCount(); };
$('s-pick-all').onchange = $('s-pick-tick').onchange = () => {
  // Chuyển sang tick tay: tick sẵn các testcase đang sẽ chạy, người dùng bỏ bớt
  if (pickMode() === 'tick' && !TICKED.size) for (const c of CASE_ROWS) if (c.run) TICKED.add(c.id);
  refreshCount();
};
$('s-cq').oninput = renderCases; $('s-showall').onchange = renderCases;
$('s-tickall').onclick = () => { for (const c of visibleCases()) if (c.run) TICKED.add(c.id); $('s-pick-tick').checked = true; refreshCount(); };
$('s-untick').onclick = () => { TICKED = new Set(); $('s-pick-tick').checked = true; refreshCount(); };

function suiteBody() {
  const unit = $('s-unit').value;
  const base = { id: $('s-id').value, name: $('s-name').value, priority: $('s-priority').value, description: $('s-desc').value, owner: $('s-owner').value };
  if (unit && unit !== '-') {
    return { ...base, module: scopeLabel(unit), scope: { unit, priority: checked('s-f-pri'), case: checked('s-f-case'), role: checked('s-f-role'), tcIds: pickMode() === 'tick' ? [...TICKED] : [] }, filter: {} };
  }
  return { ...base, module: $('s-module').value, filter: { files: lines($('s-files').value), tags: lines($('s-tags').value), tcIds: lines($('s-tcids').value), grep: $('s-grep').value, project: $('s-project').value, tcFile: $('s-tcfile').value } };
}
function scheduleCount() { clearTimeout(countTimer); countTimer = setTimeout(refreshCount, 250); }
async function refreshCount() {
  const unit = $('s-unit').value;
  const box = $('s-count');
  if (!unit || unit === '-') { CASE_ROWS = []; renderCases(); $('s-idnote').textContent = unit === '-' ? 'Bộ kỹ thuật: điền các ô ở mục Nâng cao.' : ''; return; }
  const seq = ++countSeq;
  box.className = 'msg'; box.textContent = 'Đang đếm testcase…';
  const r = await api('POST', '/api/qa/suites/count', suiteBody());
  if (seq !== countSeq) return;
  if (!r.ok) { box.className = 'msg err'; box.textContent = r.error || 'Không đếm được'; return; }
  CASE_ROWS = r.cases || [];
  const parts = [];
  parts.push(r.total + ' testcase sẽ chạy');
  if (r.byUnit && r.byUnit.length > 1) parts.push('(' + r.byUnit.map((b) => b.label + ': ' + b.count).join(' · ') + '; Workbench chạy lần lượt từng file rồi gộp thành một kết quả)');
  const notRun = CASE_ROWS.filter((c) => c.match && !c.run);
  if (notRun.length) parts.push('· Không chạy: ' + reasonGroups(notRun) + ' (tick "Hiện cả testcase không chạy" để xem từng testcase)');
  if (r.missing && r.missing.length) parts.push('· Không còn trong file: ' + r.missing.join(', '));
  box.className = 'msg ' + (r.total ? 'ok' : 'warn'); box.textContent = parts.join(' ');
  $('s-idnote').textContent = curSuite ? 'Mã suite: ' + curSuite : r.nextId ? 'Mã suite tự sinh khi lưu: ' + r.nextId : '';
  renderCases();
}
function visibleCases() {
  const q = $('s-cq').value.toLowerCase();
  const all = $('s-showall').checked;
  return CASE_ROWS.filter((c) => (all || (c.match && (c.run || TICKED.has(c.id)))) && (!q || (c.id + ' ' + c.summary).toLowerCase().includes(q)));
}
function renderCases() {
  const tb = $('s-cases'); tb.innerHTML = '';
  const tick = pickMode() === 'tick';
  const ro = $('s-unit').disabled;
  const rows = visibleCases();
  let lastUnit = '';
  for (const c of rows) {
    if (c.unitLabel !== lastUnit && new Set(CASE_ROWS.map((x) => x.unit)).size > 1) { const tr = el('tr'); const td = el('td', c.unitLabel); td.colSpan = 7; td.style.fontWeight = '600'; td.style.background = 'var(--color-surface-alt)'; tr.appendChild(td); tb.appendChild(tr); lastUnit = c.unitLabel; }
    const tr = el('tr');
    const td0 = el('td'); const cb = el('input'); cb.type = 'checkbox'; cb.style.width = 'auto';
    cb.checked = tick ? TICKED.has(c.id) : c.run; cb.disabled = ro || !tick || (!c.run && !TICKED.has(c.id));
    cb.onchange = () => { if (cb.checked) TICKED.add(c.id); else TICKED.delete(c.id); scheduleCount(); };
    td0.appendChild(cb); tr.appendChild(td0);
    tr.appendChild(el('td', c.id)); tr.appendChild(el('td', c.summary)); tr.appendChild(el('td', c.priority)); tr.appendChild(el('td', c.case)); tr.appendChild(el('td', c.role));
    const willRun = c.run && (!tick || TICKED.has(c.id));
    const st = el('td', willRun ? 'Sẽ chạy' : c.run ? 'Không tick' : 'Không: ' + c.reason);
    st.style.color = willRun ? 'var(--color-success)' : 'var(--color-text-muted)'; tr.appendChild(st);
    tb.appendChild(tr);
  }
  if (!rows.length) { const tr = el('tr'); const td = el('td', $('s-unit').value && $('s-unit').value !== '-' ? 'Không có testcase nào hiện theo bộ lọc. File của module có thể chưa có testcase tự động: viết ở tab Test case.' : '', 'muted'); td.colSpan = 7; tr.appendChild(td); tb.appendChild(tr); }
}
$('s-save').onclick = async () => {
  const body = suiteBody();
  if ($('s-unit').value === '') return msg('s-msg', 'err', 'Chọn Module › Submodule (hoặc "Không theo module" cho bộ kỹ thuật).');
  if (body.scope && pickMode() === 'tick' && !body.scope.tcIds.length) return msg('s-msg', 'err', 'Chưa tick testcase nào. Tick testcase, hoặc chọn "Mọi testcase khớp bộ lọc".');
  const r = await api('POST', '/api/qa/suites' + (curSuite ? '/' + encodeURIComponent(curSuite) : ''), body);
  if (!r.ok) return msg('s-msg', 'err', (r.findings || []).map((f) => '• ' + f.message).join('\n') || r.error || 'Lỗi');
  await loadAll();
  await openSuite(suites.find((x) => x.id === r.suite.id) || r.suite);
  msg('s-msg', 'ok', 'Đã lưu suite ' + r.suite.id + ' (' + r.suite.name + ')');
};
$('s-del').onclick = async () => {
  if (!curSuite || !(await confirmBox('Xóa suite?', 'Xóa suite ' + curSuite + '? Testcase trong Excel không bị xóa.', { ok: 'Xóa suite', danger: true }))) return;
  const r = await api('DELETE', '/api/qa/suites/' + encodeURIComponent(curSuite));
  if (!r.ok) return msg('s-msg', 'err', r.message || r.error);
  $('s-form').classList.add('hide'); curSuite = null; loadAll();
};
function renderTests(box, r) {
  const b = $(box); b.innerHTML = '';
  if (r.error) b.appendChild(el('div', r.error, 'msg ' + (r.ok ? 'warn' : 'err')));
  if (!r.ok) return;
  const n = (r.tests || []).length;
  const same = r.planned == null || r.planned === n;
  b.appendChild(el('div', 'Bộ chạy xác nhận ' + n + ' testcase sẽ chạy' + (r.planned != null ? (same ? ' (khớp số trên form)' : ' – KHÁC số trên form (' + r.planned + '): báo người làm automation') : ''), 'msg ' + (same ? 'ok' : 'err')));
  const t = el('table'); const tb = el('tbody'); t.appendChild(tb);
  for (const x of r.tests || []) { const tr = el('tr'); tr.appendChild(el('td', x.title)); tr.appendChild(el('td', x.file, 'muted')); tb.appendChild(tr); }
  b.appendChild(t);
  if (r.excluded && r.excluded.length) {
    const d = el('details'); d.appendChild(el('summary', r.excluded.length + ' testcase đã chọn nhưng sẽ KHÔNG chạy (bấm để xem lý do)'));
    const t2 = el('table'); const tb2 = el('tbody'); t2.appendChild(tb2);
    for (const x of r.excluded) { const tr = el('tr'); tr.appendChild(el('td', x.id)); tr.appendChild(el('td', x.reason)); tb2.appendChild(tr); }
    d.appendChild(t2); b.appendChild(d);
  }
  if (r.args && r.args.length) { const d = el('details'); d.appendChild(el('summary', 'Lệnh kỹ thuật', 'muted')); d.appendChild(el('code', 'npx playwright test ' + r.args.map((a) => /[\s|()]/.test(a) ? JSON.stringify(a) : a).join(' '))); b.appendChild(d); }
}
$('s-preview').onclick = async () => {
  if (!curSuite) return;
  $('s-list').textContent = 'Đang hỏi bộ chạy (playwright --list)…';
  renderTests('s-list', await api('GET', '/api/qa/suites/' + encodeURIComponent(curSuite) + '/preview'));
};

// ---------- U.10: plan theo module ----------
function renderPlanList() {
  const pb = $('p-body'); pb.innerHTML = '';
  for (const p of plans) {
    const tr = el('tr'); if (curPlan === p.id) tr.className = 'sel';
    for (const v of [p.id, p.name, p.build || '', p.environment]) tr.appendChild(el('td', v));
    const tdS = el('td'); for (const s of p.suites) { const su = suites.find((x) => x.id === s); tdS.appendChild(el('span', su && su.builtin ? su.module : s, 'tag')); } tr.appendChild(tdS);
    tr.appendChild(el('td', [p.startDate, p.endDate].filter(Boolean).map(fmtD).join(' → ') || '—'));
    const st = p.effectiveStatus || p.status;
    const tdSt = el('td'); tdSt.appendChild(el('span', st, 'st ' + st)); if (p.autoStatus) { const a = el('span', 'tự động', 'muted'); a.style.marginLeft = '4px'; tdSt.appendChild(a); }
    else if (p.lastRun && (p.lastRun.status === 'Error' || p.lastRun.status === 'Stopped')) {
      // G-17: lượt chạy không xong (lỗi môi trường hoặc bị dừng) thì giữ trạng thái Lead đặt, nhưng nói rõ lý do
      const a = el('div', p.lastRun.status === 'Error' ? 'Lần chạy gần nhất chưa xong (lỗi môi trường), trạng thái giữ nguyên' : 'Lần chạy gần nhất bị dừng, trạng thái giữ nguyên', 'muted'); a.style.fontSize = '12px'; tdSt.appendChild(a);
    }
    tr.appendChild(tdSt);
    tr.appendChild(el('td', p.lastRun ? fmtDT(p.lastRun.endedAt || p.lastRun.at) : ''));
    tr.style.cursor = 'pointer'; tr.onclick = () => openPlan(p); pb.appendChild(tr);
  }
  if (!plans.length) { const tr = el('tr'); const td = el('td', 'Chưa có plan.', 'muted'); td.colSpan = 8; tr.appendChild(td); pb.appendChild(tr); }
}
function suiteCheck(box, s, on) {
  const lab = el('label'); lab.style.display = 'flex'; lab.style.gap = '6px'; lab.style.alignItems = 'center'; lab.style.margin = '2px 0'; lab.style.color = 'var(--color-text)';
  const cb = el('input'); cb.type = 'checkbox'; cb.value = s.id; cb.style.width = 'auto'; cb.checked = on; cb.onchange = refreshPlanCount;
  lab.appendChild(cb);
  lab.appendChild(el('span', (s.builtin ? s.module + ' – tất cả testcase tự động' : s.name + ' (' + s.id + ')')));
  lab.appendChild(el('span', s.count == null ? '' : s.count + ' TC', 'muted'));
  $(box).appendChild(lab);
}
async function openPlan(p) {
  curPlan = p ? p.id : null;
  $('p-form').classList.remove('hide');
  $('p-title').textContent = p ? 'Sửa plan ' + p.id : 'Plan mới';
  $('p-id').value = p ? p.id : ''; $('p-id').disabled = !!p;
  $('p-name').value = p ? p.name : ''; $('p-build').value = (p && p.build) || ''; $('p-env').value = (p && p.environment) || 'test';
  $('p-start').value = (p && p.startDate) || ''; $('p-end').value = (p && p.endDate) || ''; $('p-status').value = (p && (p.effectiveStatus || p.status)) || 'Draft';
  $('p-schedule').value = (p && p.schedule) || ''; $('p-owner').value = (p && p.owner) || ''; $('p-exit').value = (p && p.exitCriteria) || ''; $('p-notes').value = (p && p.notes) || '';
  $('p-suites').innerHTML = ''; $('p-tsuites').innerHTML = '';
  const chosen = (p && p.suites) || [];
  const mod = suites.filter((s) => s.scope).sort(bySuiteOrder);
  for (const s of mod) if (s.count || chosen.includes(s.id) || !s.builtin) suiteCheck('p-suites', s, chosen.includes(s.id));
  const hidden = mod.filter((s) => s.builtin && !s.count && !chosen.includes(s.id)).length;
  if (hidden) $('p-suites').appendChild(el('div', hidden + ' module/submodule chưa có testcase tự động nên chưa hiện ở đây.', 'muted'));
  for (const s of suites.filter((x) => !x.scope)) suiteCheck('p-tsuites', s, chosen.includes(s.id));
  $('p-del').classList.toggle('hide', !p); $('p-preview').classList.toggle('hide', !p); $('p-run').classList.toggle('hide', !p);
  msg('p-msg'); $('p-list').innerHTML = ''; $('p-summary').innerHTML = '';
  renderPlanList(); refreshPlanCount();
  if (p) loadPlanSummary(p.id);
}
const planChosen = () => [...document.querySelectorAll('#p-suites input:checked, #p-tsuites input:checked')].map((x) => x.value);
async function refreshPlanCount() {
  const box = $('p-count'); box.innerHTML = '';
  const ids = planChosen();
  if (!ids.length) { box.appendChild(el('div', 'Chưa chọn suite nào.', 'muted')); return; }
  const r = await api('POST', '/api/qa/plans/count', { suites: ids });
  const t = el('table'); const tb = el('tbody'); t.appendChild(tb);
  for (const x of r.byModule || []) { const tr = el('tr'); tr.appendChild(el('td', x.label)); tr.appendChild(el('td', String(x.count))); tb.appendChild(tr); }
  const tr = el('tr'); const a = el('td', 'Tổng'); a.style.fontWeight = '600'; const b = el('td', String(r.total || 0)); b.style.fontWeight = '600'; tr.appendChild(a); tr.appendChild(b); tb.appendChild(tr);
  box.appendChild(t);
  if (r.technical && r.technical.length) box.appendChild(el('div', 'Cộng thêm bộ kỹ thuật ' + r.technical.join(', ') + ' (số test xem bằng nút "Hỏi bộ chạy").', 'muted'));
  if (r.duplicates && r.duplicates.length) box.appendChild(el('div', 'Testcase có ở hai suite trong plan nên sẽ chạy hai lần: ' + r.duplicates.slice(0, 5).join('; ') + (r.duplicates.length > 5 ? '…' : ''), 'msg warn'));
}
function groupTable(groups, onPick) {
  const t = el('table'); const th = el('thead'); const h = el('tr');
  for (const x of ['Module', 'Submodule', 'Tổng', 'Đạt', 'Fail', 'Bỏ qua', 'Chập chờn']) h.appendChild(el('th', x));
  th.appendChild(h); t.appendChild(th); const tb = el('tbody'); t.appendChild(tb);
  const sum = { total: 0, passed: 0, failed: 0, skipped: 0, flaky: 0 };
  for (const g of groups || []) {
    const tr = el('tr'); if (onPick) { tr.className = 'grp'; tr.onclick = () => onPick(g); tr.title = 'Bấm để chỉ xem testcase của dòng này'; }
    for (const v of [g.module, g.submodule || '—', g.total, g.passed, g.failed, g.skipped, g.flaky]) tr.appendChild(el('td', String(v)));
    if (g.failed) tr.cells[4].style.color = 'var(--color-error)';
    for (const k of Object.keys(sum)) sum[k] += g[k];
    tb.appendChild(tr);
  }
  const tr = el('tr'); for (const v of ['Cộng', '', sum.total, sum.passed, sum.failed, sum.skipped, sum.flaky]) { const td = el('td', String(v)); td.style.fontWeight = '600'; tr.appendChild(td); } tb.appendChild(tr);
  return t;
}
async function loadPlanSummary(id) {
  const box = $('p-summary'); box.innerHTML = '';
  const r = await api('GET', '/api/qa/plans/' + encodeURIComponent(id) + '/summary');
  if (!r.run) return;
  box.appendChild(el('h4', 'Bảng tổng lần chạy gần nhất (' + fmtDT(r.run.endedAt || r.run.at) + ', ' + r.run.status + ')'));
  if (r.error) { box.appendChild(el('div', r.error, 'msg warn')); return; }
  if (r.environmentStatus === 'ENVIRONMENT_ERROR') box.appendChild(el('div', 'Môi trường lỗi: ' + (r.environmentError || ''), 'msg err'));
  box.appendChild(groupTable(r.groups));
  if (r.suites && r.suites.length > 1) {
    const t = el('table'); const tb = el('tbody'); t.appendChild(tb);
    const h = el('tr'); for (const x of ['Suite', 'Tổng', 'Đạt', 'Fail', 'Bỏ qua']) h.appendChild(el('th', x)); tb.appendChild(h);
    for (const s of r.suites) { const tr = el('tr'); for (const v of [s.suite, s.total, s.passed, s.failed, s.skipped]) tr.appendChild(el('td', String(v))); tb.appendChild(tr); }
    box.appendChild(el('div', 'Theo suite', 'muted')); box.appendChild(t);
  }
  const a = el('a', 'Xem chi tiết từng testcase'); a.href = '#'; a.onclick = (e) => { e.preventDefault(); tab('results'); openResult(r.runId); }; box.appendChild(a);
}
$('p-new').onclick = () => openPlan(null);
$('p-cancel').onclick = () => { $('p-form').classList.add('hide'); curPlan = null; renderPlanList(); };
$('p-save').onclick = async () => {
  const body = { id: $('p-id').value, name: $('p-name').value, build: $('p-build').value, environment: $('p-env').value, suites: planChosen(), startDate: $('p-start').value, endDate: $('p-end').value,
    status: $('p-status').value, schedule: $('p-schedule').value, owner: $('p-owner').value, exitCriteria: $('p-exit').value, notes: $('p-notes').value };
  const r = await api('POST', '/api/qa/plans' + (curPlan ? '/' + encodeURIComponent(curPlan) : ''), body);
  if (!r.ok) return msg('p-msg', 'err', (r.findings || []).map((f) => '• ' + f.message).join('\n') || r.error || 'Lỗi');
  await loadAll(); await openPlan(plans.find((x) => x.id === r.plan.id) || r.plan);
  const warns = (r.findings || []).filter((f) => f.level === 'warn').map((f) => '• ' + f.message).join('\n');
  msg('p-msg', warns ? 'warn' : 'ok', 'Đã lưu ' + r.plan.id + (warns ? '\n' + warns : ''));
};
$('p-del').onclick = async () => {
  if (!curPlan || !(await confirmBox('Xóa plan?', 'Xóa plan ' + curPlan + '? Suite và kết quả cũ không bị xóa.', { ok: 'Xóa plan', danger: true }))) return;
  const r = await api('DELETE', '/api/qa/plans/' + encodeURIComponent(curPlan));
  if (!r.ok) return msg('p-msg', 'err', r.message || r.error);
  $('p-form').classList.add('hide'); curPlan = null; loadAll();
};
$('p-preview').onclick = async () => {
  if (!curPlan) return;
  $('p-list').textContent = 'Đang hỏi bộ chạy…';
  const r = await api('GET', '/api/qa/plans/' + encodeURIComponent(curPlan) + '/preview');
  const b = $('p-list'); b.innerHTML = '';
  let total = 0;
  for (const s of r.suites || []) {
    const box = el('div'); box.id = 'pv-' + s.suite; b.appendChild(el('h4', s.suite)); b.appendChild(box);
    renderTests(box.id, s); if (s.ok) total += (s.tests || []).length;
  }
  b.insertBefore(el('p', 'Tổng ' + total + ' test trong plan', 'muted'), b.firstChild);
};

// ---------- Chạy (U.11: tiến độ) ----------
async function startRunUi(kind, id, env) {
  if (!id) return;
  if (!(await confirmBox('Chạy ' + (kind === 'plan' ? 'plan ' : 'suite ') + id + '?', 'Test sẽ chạy trên máy này, đăng nhập và thao tác trên môi trường ' + (env || 'test').toUpperCase() + '.', { ok: '▶ Chạy' }))) return;
  const r = await api('POST', '/api/qa/run', { kind, id });
  if (!r.ok) { alertBox('Không chạy được', r.error || 'Không chạy được'); return; }
  runFrom = 0; $('r-log').textContent = ''; tab('run');
}
$('s-run').onclick = () => startRunUi('suite', curSuite, 'test');
$('p-run').onclick = () => startRunUi('plan', curPlan, $('p-env').value);
$('r-stop').onclick = async () => { const r = await api('POST', '/api/qa/run/stop', {}); if (!r.ok) alertBox('Không dừng được', r.error || ''); };
async function pollRun() {
  clearTimeout(runTimer);
  const r = await api('GET', '/api/qa/run?from=' + runFrom);
  const run = r.run;
  if (!run) { $('r-stop').classList.add('hide'); $('run-dot').textContent = ''; return; }
  if (runId !== run.id) { runId = run.id; if (runFrom > (r.next || 0)) runFrom = 0; }
  const logBox = $('r-log'); const atBottom = logBox.scrollTop + logBox.clientHeight >= logBox.scrollHeight - 20;
  if (r.log && r.log.length) { logBox.textContent += r.log.join('\n') + '\n'; if (logBox.textContent.length > 400000) logBox.textContent = logBox.textContent.slice(-300000); }
  runFrom = r.next || runFrom;
  if (atBottom) logBox.scrollTop = logBox.scrollHeight;
  $('r-status').textContent = (run.kind === 'plan' ? 'Plan ' : 'Suite ') + run.target + ' · ' + (RUN_LABEL[run.status] || run.status) + ' · bắt đầu ' + fmtHM(run.startedAt) + (run.endedAt ? ' · xong ' + fmtHM(run.endedAt) : '');
  $('r-stop').classList.toggle('hide', run.status !== 'running');
  $('run-dot').textContent = run.status === 'running' ? '●' : ''; $('run-dot').style.color = 'var(--color-success)';
  const pg = r.progress || { done: 0, total: 0 };
  $('r-prog').classList.remove('hide');
  $('r-bar').style.width = (pg.total ? Math.round((pg.done / pg.total) * 100) : 0) + '%';
  $('r-bar').classList.toggle('bar-fail', !!pg.failed);
  const head = run.status === 'running' ? (pg.current && pg.current !== 'đăng nhập' ? 'Đang chạy testcase ' + Math.min(pg.done + 1, pg.total || pg.done + 1) + '/' + (pg.total || '?') + ' (' + pg.current + ')' : pg.current === 'đăng nhập' ? 'Đang đăng nhập vào môi trường test…' : 'Đã xong ' + pg.done + '/' + (pg.total || '?') + ' testcase')
    : 'Xong ' + pg.done + '/' + pg.total + ' testcase';
  $('r-ptext').textContent = head + (pg.unknown ? ' (bộ kỹ thuật chưa chạy nên chưa biết tổng)' : '') + ' · Đạt ' + (pg.passed || 0) + ' · Fail ' + (pg.failed || 0) + ' · Bỏ qua ' + (pg.skipped || 0) + (pg.notRun ? ' · Không chạy được ' + pg.notRun + ' (xem kết quả bên dưới)' : '');
  const parts = $('r-parts'); parts.innerHTML = '';
  if (run.parts.length > 1) for (const p of run.parts) {
    const t = p.total != null ? p.total : p.planned;
    parts.appendChild(el('span', p.label + ': ' + (RUN_LABEL[p.status] || p.status) + (t != null ? ' ' + p.done + '/' + t : ''), 'tag'));
  }
  const rec = $('r-recent'); rec.innerHTML = '';
  const last = (run.recent || []).slice(-8).reverse();
  if (last.length) {
    rec.appendChild(el('div', 'Testcase vừa xong:', 'muted'));
    for (const x of last) { const s = el('span', x.id + ' ' + (x.status === 'expected-fail' ? 'lỗi đã biết' : ST_LABEL[x.status] || x.status), 'tag'); s.style.color = ST_COLOR[x.status] || ''; rec.appendChild(s); }
  }
  if (run.status === 'running') runTimer = setTimeout(pollRun, 1500);
  else {
    loadResults();
    if (!$('r-detail').dataset.run || $('r-detail').dataset.run === run.id || $('r-detail').classList.contains('hide')) openResult(run.id, true);
  }
}

// ---------- U.11: kết quả dễ đọc ----------
const dur = (ms) => ms == null ? '' : ms >= 60000 ? Math.round(ms / 60000) + ' ph' : Math.round(ms / 1000) + ' s';
async function loadResults() {
  const r = await api('GET', '/api/qa/results');
  const tb = $('r-body'); tb.innerHTML = '';
  if (!(r.results || []).length) { const tr = el('tr'); const td = el('td', 'Máy này chưa có kết quả chạy nào.', 'muted'); td.colSpan = 8; tr.appendChild(td); tb.appendChild(tr); return; }
  for (const x of r.results) {
    const s = x.summary || {}; const tr = el('tr'); tr.style.cursor = 'pointer'; tr.onclick = () => openResult(x.runId);
    const what = x.kind ? (x.kind === 'plan' ? 'Plan ' : 'Suite ') + x.target : x.runId;
    for (const v of [fmtDT(x.generatedAt), what, x.environment + (x.environmentStatus === 'ENVIRONMENT_ERROR' ? ' (lỗi môi trường)' : ''), s.total, s.passed, s.failed, s.skipped, dur(s.durationMs)]) tr.appendChild(el('td', v == null ? '' : String(v)));
    if (s.failed) tr.cells[5].style.color = 'var(--color-error)';
    if (x.environmentStatus === 'ENVIRONMENT_ERROR') tr.cells[2].style.color = 'var(--color-warning)';
    tb.appendChild(tr);
  }
}
$('r-reload').onclick = loadResults;
let RES = null, GSEL = null;
async function openResult(id, quiet) {
  const r = await api('GET', '/api/qa/results/' + encodeURIComponent(id));
  if (r.error) { if (!quiet) alertBox('Không mở được kết quả', r.error); return; }
  RES = r; GSEL = null;
  $('r-detail').classList.remove('hide'); $('r-detail').dataset.run = id;
  $('r-dtitle').textContent = (RES.kind ? (RES.kind === 'plan' ? 'Plan ' : 'Suite ') + RES.target + ' · ' : '') + 'chạy lúc ' + fmtDT(RES.generatedAt) + ' · ' + (RES.environment || '') + (RES.build && RES.build !== 'unknown' ? ' · build ' + RES.build : '');
  const env = $('r-env'); env.innerHTML = '';
  if (RES.environmentStatus === 'ENVIRONMENT_ERROR') env.appendChild(el('div', 'Lỗi môi trường: ' + (RES.environmentError || '') + '. Không phải lỗi testcase: kiểm tra tab Kiểm tra máy hoặc thử mở TEST bằng tay, rồi chạy lại.', 'msg err'));
  for (const p of RES.parts || []) if (p.note) env.appendChild(el('div', p.label + ': ' + p.note, 'msg warn'));
  const s = RES.summary || {};
  $('r-sum').textContent = 'Tổng ' + s.total + ' · Đạt ' + s.passed + ' · Fail ' + s.failed + ' · Bỏ qua ' + s.skipped + (s.flaky ? ' · Chập chờn ' + s.flaky : '') + (RES.notRun ? ' · Không chạy được ' + RES.notRun : '') + ' · ' + dur(s.durationMs);
  const g = $('r-groups'); g.innerHTML = '';
  const groups = RES.groups || groupLocal(RES.tests || []);
  if (groups.length) { g.appendChild(el('div', 'Theo module › submodule (bấm một dòng để lọc)', 'muted')); g.appendChild(groupTable(groups, (x) => { GSEL = x; renderResultTests(); })); }
  const causes = [...new Set((RES.tests || []).filter((t) => t.failure).map((t) => t.failure.causeLabel))];
  const cs = $('r-cause'); cs.innerHTML = ''; const o0 = el('option', 'Mọi nguyên nhân'); o0.value = ''; cs.appendChild(o0);
  for (const c of causes) { const o = el('option', c); o.value = c; cs.appendChild(o); }
  $('r-filter').value = s.failed ? 'failed' : '';
  renderResultTests();
  if (!quiet) $('r-detail').scrollIntoView({ behavior: 'smooth' });
}
function groupLocal(tests) {
  const m = new Map();
  for (const t of tests) {
    if (t.module === 'Đăng nhập') continue;
    const k = t.module + '|' + (t.submodule || '');
    const r = m.get(k) || { module: t.module, submodule: t.submodule || '', total: 0, passed: 0, failed: 0, skipped: 0, flaky: 0 };
    r.total++; if (t.flaky) r.flaky++; else if (t.status === 'passed') r.passed++; else if (t.status === 'skipped') r.skipped++; else r.failed++;
    m.set(k, r);
  }
  return [...m.values()];
}
const shotUrl = (p) => '/api/qa/file?path=' + encodeURIComponent(p);
function failBox(t) {
  const f = t.failure;
  const box = el('div', null, 'fail-box');
  const dl = el('dl');
  const add = (k, v, cls) => { if (!v) return; dl.appendChild(el('dt', k)); const dd = el('dd', v); if (cls) dd.className = cls; dl.appendChild(dd); };
  add('Nguyên nhân gợi ý', f.causeLabel, 'c-' + f.cause);
  add('Bước lỗi', f.stepNo ? 'Bước ' + f.stepNo + ': ' + f.stepText : 'Lỗi trước khi vào các bước (đăng nhập, mở trình duyệt)');
  add('Màn hình', f.screen);
  add('Mong đợi', f.expected);
  add('Thực tế', f.actual);
  add('Nên làm', f.hint);
  box.appendChild(dl);
  for (const sc of t.screenshots || []) { const img = el('img'); img.src = shotUrl(sc); img.alt = 'Ảnh màn hình lúc fail'; img.loading = 'lazy'; img.onclick = () => window.open(img.src, '_blank'); box.appendChild(img); }
  if (!(t.screenshots || []).length && t.status !== 'passed') box.appendChild(el('div', 'Không có ảnh chụp cho testcase này.', 'muted'));
  const row = el('div', null, 'row'); row.style.marginTop = '8px';
  if (f.cause !== 'bug-da-biet' && f.cause !== 'moi-truong') { const b = el('button', 'Tạo bug nháp', 'b'); b.onclick = () => showDraft(t, box); row.appendChild(b); }
  box.appendChild(row);
  if (t.error) { const d = el('details'); d.appendChild(el('summary', 'Lỗi gốc (dành cho người làm automation)', 'muted')); const pre = el('pre', t.error); pre.style.whiteSpace = 'pre-wrap'; pre.style.fontSize = '11px'; d.appendChild(pre); box.appendChild(d); }
  return box;
}
/** U.11: bug nháp điền sẵn để chép sang bug log */
function bugDraftText(t) {
  const f = t.failure || {};
  const mod = t.module + (t.submodule ? ' › ' + t.submodule : '');
  const tc = t.tc || {};
  const steps = (f.repro || []).map((x, i) => (i + 1) + '. ' + x).join('\n');
  return [
    'Tiêu đề: [' + mod + '] ' + (tc.summary || titleOf(t)) + ' – ' + (f.actual || '').slice(0, 120),
    'Mã testcase: ' + t.id,
    'Module: ' + mod,
    'Mức độ gợi ý: ' + ({ P1: 'High', P2: 'Medium', P3: 'Low' }[tc.priority || t.priority] || '(chọn)'),
    'Môi trường: ' + (RES.environment || '').toUpperCase() + (RES.build && RES.build !== 'unknown' ? ', build ' + RES.build : '') + ', chạy lúc ' + fmtDT(RES.generatedAt),
    '',
    'Tiền điều kiện:', tc.precondition || '(không ghi)',
    '',
    'Bước tái hiện:', steps || '(xem testcase)',
    '',
    'Kết quả mong đợi:', f.expected || '',
    '',
    'Kết quả thực tế:', (f.actual || '') + (f.screen && !(f.actual || '').includes(f.screen) ? ' (màn ' + f.screen + ')' : ''),
    '',
    'Ảnh: ' + ((t.screenshots || []).join(', ') || '(không có)'),
    'Gợi ý nguyên nhân: ' + (f.causeLabel || ''),
    'BugID: (điền sau khi tạo trên Jira)',
  ].join('\n');
}
function showDraft(t, box) {
  let d = box.querySelector('.draft');
  if (d) { d.remove(); return; }
  d = el('div', null, 'draft');
  const ta = el('textarea'); ta.value = bugDraftText(t); ta.style.minHeight = '260px'; ta.style.fontSize = '12px';
  const row = el('div', null, 'row'); row.style.marginTop = '6px';
  const copy = el('button', 'Chép bug nháp', 'b');
  const note = el('span', 'Sửa lại cho đúng rồi chép sang bug log. Workbench không tự gửi bug.', 'muted');
  copy.onclick = async () => { try { await navigator.clipboard.writeText(ta.value); note.textContent = 'Đã chép. Dán vào bug log.'; } catch { ta.select(); document.execCommand('copy'); note.textContent = 'Đã chép (cách dự phòng).'; } };
  row.appendChild(copy); row.appendChild(note);
  d.appendChild(ta); d.appendChild(row); box.appendChild(d);
}
function renderResultTests() {
  if (!RES) return;
  const f = $('r-filter').value, q = $('r-q').value.toLowerCase(), cause = $('r-cause').value;
  $('r-gsel').textContent = GSEL ? 'Đang xem: ' + GSEL.module + (GSEL.submodule ? ' › ' + GSEL.submodule : '') + ' ' : '';
  if (GSEL) { const x = el('a', '(bỏ lọc)'); x.href = '#'; x.onclick = (e) => { e.preventDefault(); GSEL = null; renderResultTests(); }; $('r-gsel').appendChild(x); }
  const tb = $('r-tests'); tb.innerHTML = '';
  const tests = (RES.tests || []).slice().sort((a, b) => ((a.module + (a.submodule || '')).localeCompare(b.module + (b.submodule || ''))) || a.id.localeCompare(b.id));
  let shown = 0;
  for (const t of tests) {
    const st = t.flaky ? 'flaky' : (t.status === 'timedOut' || t.status === 'interrupted') ? 'failed' : t.status;
    if (f && st !== f) continue;
    if (cause && !(t.failure && t.failure.causeLabel === cause)) continue;
    if (GSEL && !(t.module === GSEL.module && (t.submodule || '') === (GSEL.submodule || ''))) continue;
    if (q && !(t.id + ' ' + t.title + ' ' + (t.bugId || '')).toLowerCase().includes(q)) continue;
    shown++;
    const tr = el('tr');
    const isLogin = t.module === 'Đăng nhập';
    tr.appendChild(el('td', isLogin ? '(bước chuẩn bị)' : t.id, isLogin ? 'muted' : ''));
    const tdT = el('td', titleOf(t));
    tr.appendChild(tdT); tr.appendChild(el('td', t.module + (t.submodule ? ' › ' + t.submodule : '')));
    const k = el('td', (ST_LABEL[st] || st) + (t.quarantined ? ' (cách ly)' : '')); k.style.color = ST_COLOR[st] || ''; k.style.fontWeight = '600'; tr.appendChild(k);
    const c = el('td', t.failure ? t.failure.causeLabel : ''); if (t.failure) c.className = 'c-' + t.failure.cause; tr.appendChild(c);
    tr.appendChild(el('td', dur(t.durationMs))); tr.appendChild(el('td', t.bugId || ''));
    tb.appendChild(tr);
    if (t.failure) {
      tr.style.cursor = 'pointer'; tr.title = 'Bấm để xem bước lỗi, ảnh và tạo bug nháp';
      const dtr = el('tr'); dtr.className = 'hide'; const dtd = el('td'); dtd.colSpan = 7; dtr.appendChild(dtd); tb.appendChild(dtr);
      tr.onclick = () => { if (!dtd.firstChild) dtd.appendChild(failBox(t)); dtr.classList.toggle('hide'); };
      if (st === 'failed' && shown <= 3) { dtd.appendChild(failBox(t)); dtr.classList.remove('hide'); }
    }
  }
  if (!shown) { const tr = el('tr'); const td = el('td', 'Không có testcase nào theo bộ lọc.', 'muted'); td.colSpan = 7; tr.appendChild(td); tb.appendChild(tr); }
}
$('r-filter').onchange = renderResultTests; $('r-q').oninput = renderResultTests; $('r-cause').onchange = renderResultTests;

pollRun();
loadAll();
