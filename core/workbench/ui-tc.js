/* QA Workbench – Đợt 3 (file 07): testcase theo Module › Submodule (U.6), bước bằng câu tiếng Việt (U.7), nhãn theo module (U.8).
 * Chạy sau script chính của trang: dùng chung $, el, api, msg, opt, modeInfo. Mọi chữ từ dữ liệu gắn bằng textContent. */
'use strict';

/** Đếm số lần form testcase được mở (để lượt tải trang chạy song song không đóng form người dùng vừa mở) */
let FORM_SHOWN = 0;
let UNITS = null, MODS = [], UCAT = null, UCASES = [], UOPTS = null, curUnit = null, curTc = null, STEPS = [];
const TC_FIELDS = ['Function', 'Coverage Category', 'Case', 'Summary', 'Role', 'Severity', 'Priority', 'Requirement Ref', 'Precondition', 'Input Data', 'Expected Results', 'Status', 'BugID'];
const READY = { 'san-sang': ['ok', '🟢'], 'thieu-nhan': ['warn', '🟡'], 'chua-thu-thap': ['err', '⚪'] };
const COMP_LABEL = { 'nút': 'nút', tab: 'tab', 'tab con': 'tab con', link: 'liên kết', 'menu item': 'mục menu', menu: 'menu', 'hộp thoại': 'hộp thoại', dropdown: 'danh sách chọn', radio: 'nút chọn một' };

function optsWithCurrent(sel, values, cur, blank) {
  sel.innerHTML = '';
  if (blank !== undefined) { const o = el('option', blank); o.value = ''; sel.appendChild(o); }
  for (const v of values) { const o = el('option', v); o.value = v; sel.appendChild(o); }
  if (cur && !values.includes(cur)) { const o = el('option', cur + ' (giá trị cũ)'); o.value = cur; sel.appendChild(o); }
  sel.value = cur || '';
}

async function initModuleTc(keep) {
  const shown0 = FORM_SHOWN;
  if (!UOPTS) {
    UOPTS = await api('GET', '/api/qa/tc/templates');
    const t = $('u-tpl'); for (const x of UOPTS.templates) { const o = el('option', x.label); o.value = x.id; t.appendChild(o); }
  }
  const r = await api('GET', '/api/qa/units');
  UNITS = r.units || []; MODS = r.modules || [];
  const pend = PENDING_UNIT && UNITS.find((u) => u.key === PENDING_UNIT);
  const m = $('u-mod'); const cur = pend ? pend.moduleId : keep && curUnit ? curUnit.moduleId : (m.value || (MODS[0] && MODS[0].id));
  m.innerHTML = '';
  for (const x of MODS) { const us = UNITS.filter((u) => u.moduleId === x.id); const n = us.reduce((a, u) => a + u.cases, 0); const o = el('option', x.name + (n ? ' (' + n + ' TC)' : '')); o.value = x.id; m.appendChild(o); }
  m.value = cur;
  $('c-legacy').classList.toggle('hide', (modeInfo.mode || 'nguoi-moi') !== 'nang-cao');
  await onModule(keep, shown0);
}

async function onModule(keep, shown0) {
  const us = UNITS.filter((u) => u.moduleId === $('u-mod').value);
  const hasSub = us.length > 1 || (us[0] && us[0].subId);
  $('u-subbox').classList.toggle('hide', !hasSub);
  const s = $('u-sub'); const prev = PENDING_UNIT || (keep && curUnit ? curUnit.key : s.value);
  PENDING_UNIT = null;
  s.innerHTML = '';
  for (const u of us) { const o = el('option', (u.subName || u.label) + (u.cases ? ' (' + u.cases + ' TC)' : '')); o.value = u.key; s.appendChild(o); }
  if (us.some((u) => u.key === prev)) s.value = prev;
  await onUnit(keep, shown0);
}

async function onUnit(keep, shown0 = FORM_SHOWN) {
  curUnit = UNITS.find((u) => u.key === $('u-sub').value) || null;
  if (!curUnit) return;
  UCAT = await api('GET', '/api/qa/units/' + encodeURIComponent(curUnit.key) + '/catalog');
  const f = $('u-fn'); const prev = keep ? f.value : '';
  f.innerHTML = '';
  for (const sh of curUnit.sheets) { const o = el('option', sh.name.replace(/^TC-/, '') + ' (' + sh.cases + ')' + (sh.editable ? '' : ' – chỉ xem')); o.value = sh.name; f.appendChild(o); }
  if (curUnit.sheets.some((x) => x.name === prev)) f.value = prev;
  renderReady();
  const ts = $('u-tplscreen'); ts.innerHTML = ''; for (const x of UCAT.screens) { const o = el('option', x.name); o.value = x.name; ts.appendChild(o); }
  ts.classList.toggle('hide', !UCAT.screens.length); $('u-tpl').disabled = !UCAT.screens.length;
  UCASES = curUnit.exists ? ((await api('GET', '/api/qa/tc/cases?file=' + encodeURIComponent(curUnit.file))).cases || []) : [];
  renderUnitCases();
  // G-46b: người dùng bấm "+ Testcase mới" trong lúc trang còn đang tải (form đã hiện sau khi bắt đầu tải) thì không đóng form của họ
  if (!keep && FORM_SHOWN === shown0) { $('t-form').classList.add('hide'); curTc = null; }
}

function renderReady() {
  // U.15.2 (N1): tab Test case chỉ hiện chip "Nhãn: 🟢 4/4 màn" và link sang trang Màn & nhãn; quản lý màn nằm ở trang đó
  const r = curUnit.readiness; const box = $('u-ready'); box.innerHTML = '';
  const ready = r.screens.filter((x) => x.inCatalog && x.elements > 0).length;
  const [cls, ic] = READY[r.status] || ['warn', ''];
  const d = el('div', '', 'msg ' + cls);
  const line = el('div', '');
  line.appendChild(el('span', 'Nhãn: ' + ic + ' ' + ready + '/' + r.screens.length + ' màn có nhãn. '));
  const a = el('a', 'Xem màn & nhãn của ' + curUnit.label); a.href = '#'; a.onclick = (e) => { e.preventDefault(); openLabels(curUnit.key); };
  line.appendChild(a);
  d.appendChild(line);
  const adv = el('div', 'File ' + curUnit.file + (curUnit.exists ? '' : ' (chưa có, tạo khi thêm chức năng đầu tiên)') + '. Mã testcase mới: ' + curUnit.tcPrefix + '-NNN.', 'adv-only muted');
  d.appendChild(adv);
  if (r.status !== 'san-sang') d.appendChild(el('div', r.status === 'chua-thu-thap' ? 'Chưa viết được bước chạy tự động cho module này cho đến khi có nhãn. Vẫn viết được testcase chạy tay.' : 'Bước trên các màn chưa có nhãn chỉ viết được dạng làm tay.'));
  box.appendChild(d);
}

/** Mở tab Test case ở đúng Module › Submodule (từ trang Tổng quan, Màn & nhãn) */
let PENDING_UNIT = null;
function openUnitTc(key) { PENDING_UNIT = key; tab('tc'); }

function renderUnitCases() {
  const q = $('u-q').value.toLowerCase(), sheet = $('u-fn').value;
  const tb = $('u-body'); tb.innerHTML = '';
  const list = UCASES.filter((c) => c.sheet === sheet && (!q || (c.id + ' ' + c.summary).toLowerCase().includes(q)));
  list.forEach((c) => {
    const tr = el('tr'); if (curTc && curTc.id === c.id) tr.className = 'sel';
    tr.appendChild(el('td', c.fields.STT || '')); tr.appendChild(el('td', c.id)); tr.appendChild(el('td', c.summary)); tr.appendChild(el('td', c.priority));
    const td = el('td'); td.appendChild(el('span', c.auto === 'Yes' ? 'Có' : 'Không', 'st ' + (c.auto === 'Yes' ? 'Done' : 'Draft'))); if (c.bugKnown) td.appendChild(el('span', ' lỗi đã biết', 'muted')); tr.appendChild(td);
    tr.style.cursor = 'pointer'; tr.onclick = () => openTc(c); tb.appendChild(tr);
  });
  if (!list.length) { const tr = el('tr'); const td = el('td', sheet ? 'Chưa có testcase trong chức năng này.' : 'Chưa có chức năng: bấm "+ Chức năng" để tạo.', 'muted'); td.colSpan = 5; tr.appendChild(td); tb.appendChild(tr); }
}

$('u-mod').onchange = () => onModule(false);
$('u-sub').onchange = () => onUnit(false);
$('u-fn').onchange = renderUnitCases;
$('u-q').oninput = renderUnitCases;
$('u-fnnew').onclick = () => { $('u-fnbox').classList.remove('hide'); $('u-fnname').focus(); };
$('u-fncancel').onclick = () => $('u-fnbox').classList.add('hide');
$('u-fnadd').onclick = async () => {
  const r = await api('POST', '/api/qa/units/' + encodeURIComponent(curUnit.key) + '/function', { name: $('u-fnname').value });
  if (!r.ok) return msg('u-msg', 'err', r.error || 'Lỗi');
  $('u-fnbox').classList.add('hide'); $('u-fnname').value = '';
  await initModuleTc(true); $('u-fn').value = r.sheet; renderUnitCases();
  msg('u-msg', 'ok', (r.created ? 'Đã tạo file ' + r.file + ' và ' : 'Đã thêm ') + 'chức năng ' + r.sheet.replace(/^TC-/, '') + '.');
};

// ---------- Form testcase ----------
function fillSelects(f) {
  optsWithCurrent($('t-Case'), UOPTS.options.cases, f.Case, '');
  optsWithCurrent($('t-Role'), UOPTS.options.roles, f.Role, '');
  optsWithCurrent($('t-Severity'), UOPTS.options.severities, f.Severity, '');
  optsWithCurrent($('t-Priority'), UOPTS.options.priorities, f.Priority, '');
  optsWithCurrent($('t-Status'), UOPTS.options.statuses, f.Status, '');
  const dl = $('t-covlist'); dl.innerHTML = '';
  for (const v of ['UI Validation', 'Field Validation', 'Business Validation', 'Workflow Validation', 'Permission Validation', 'Data Integrity Validation', 'Filter', 'State Transition']) { const o = el('option'); o.value = v; dl.appendChild(o); }
}

// Lỗi Q-GATE: trước đây form hiện ra rồi mới chờ mã tự sinh, xong mới điền ô, nên chữ người dùng gõ ngay vào ô Tóm tắt bị xóa.
// Giờ chờ mọi dữ liệu trước, điền ô, rồi mới hiện form. Bấm mở lần nữa trong lúc chờ thì lần trước bỏ (OPEN_SEQ).
let OPEN_SEQ = 0;
async function openTc(c, preset) {
  if (!$('u-fn').value) return msg('u-msg', 'warn', 'Tạo chức năng trước (nút "+ Chức năng").');
  const seq = ++OPEN_SEQ;
  const f = (c && c.fields) || (preset && preset.fields) || {};
  const tid = c ? c.id : (await api('GET', '/api/qa/units/' + encodeURIComponent(curUnit.key) + '/next-id')).id + ' (tự sinh khi lưu)';
  let steps;
  if (preset && preset.sentences) steps = preset.sentences;
  else if (c) steps = (await api('POST', '/api/qa/tc/sentences', { lines: (f['Test Steps'] || '').split(/\n/) })).sentences || [];
  else steps = [{ kind: 'mo-man', component: 'màn hình', name: (UCAT.screens[0] && UCAT.screens[0].name) || '', data: '' }];
  if (seq !== OPEN_SEQ) return;
  curTc = c;
  $('t-title').textContent = c ? 'Sửa testcase ' + c.id : (preset && preset.title) || 'Testcase mới';
  $('t-where').textContent = curUnit.label + ' › ' + $('u-fn').value.replace(/^TC-/, '');
  $('t-id').value = tid;
  for (const k of TC_FIELDS) { const i = $('t-' + k); if (i && i.tagName !== 'SELECT') i.value = f[k] || ''; }
  if (!c && !f.Function) $('t-Function').value = $('u-fn').value.replace(/^TC-/, '');
  fillSelects(f);
  if (!c && !f.Role && curUnit.roleLabel) $('t-Role').value = curUnit.roleLabel; // G-13: vai mặc định của module
  const note = f.Note || ''; const m = /^\s*\[Auto:\s*(Yes|No)\s*(\|\s*Bug-known)?\s*\]\s*/i.exec(note);
  $('t-auto').checked = c ? c.auto === 'Yes' : !(preset && preset.manual);
  $('t-bug').checked = !!(c && c.bugKnown);
  $('t-note').value = m ? note.slice(m[0].length) : note;
  const sheet = curUnit.sheets.find((x) => x.name === $('u-fn').value);
  const editable = !c || (sheet && sheet.editable);
  $('t-save').disabled = !editable; $('t-del').classList.toggle('hide', !c); $('t-del').disabled = !editable;
  msg('t-msg', editable ? '' : 'warn', editable ? '' : 'Sheet này không đúng bộ 17 cột chuẩn nên chỉ xem.');
  $('t-out').innerHTML = '';
  STEPS = steps;
  renderSteps(); renderUnitCases();
  FORM_SHOWN++;
  $('t-form').classList.remove('hide');
  $('t-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$('u-new').onclick = () => openTc(null);
$('u-tpl').onchange = async () => {
  const id = $('u-tpl').value; $('u-tpl').value = '';
  if (!id) return;
  const screen = $('u-tplscreen').value;
  const r = await api('POST', '/api/qa/tc/template', { id, screen });
  if (r.ok === false) return msg('u-msg', 'err', r.error || 'Lỗi');
  // G-12: chọn chức năng (sheet) khớp màn của mẫu, vd màn tạo mới → sheet CreateUpdate
  const word = (screen.split(' ').pop() || '').toLowerCase();
  const match = curUnit.sheets.find((s) => s.name.toLowerCase().includes(word));
  let note = '';
  if (match && match.name !== $('u-fn').value) { $('u-fn').value = match.name; renderUnitCases(); note = ' Đã chuyển sang chức năng ' + match.name.replace(/^TC-/, '') + ' cho khớp màn ' + screen + '.'; }
  else if (!match) note = ' Chức năng đang chọn (' + $('u-fn').value.replace(/^TC-/, '') + ') có thể không khớp màn ' + screen + ': kiểm tra ô Chức năng trước khi lưu.';
  await openTc(null, { title: 'Testcase mới từ mẫu', fields: { Summary: r.summary, 'Coverage Category': r.coverage, Case: r.caseType, Priority: 'P2', Function: screen }, sentences: r.sentences });
  msg('t-msg', 'warn', 'Đã dựng các bước từ mẫu. Điền các ô còn trống (đỏ) rồi bấm Kiểm tra các bước.' + note);
};
$('t-close').onclick = () => { $('t-form').classList.add('hide'); curTc = null; renderUnitCases(); };
$('t-clone').onclick = async () => {
  const fields = collectFields();
  fields.Summary = (fields.Summary || '') + ' (bản sao)';
  await openTc(null, { title: 'Testcase mới nhân bản từ ' + (curTc ? curTc.id : 'testcase đang mở'), fields, sentences: JSON.parse(JSON.stringify(STEPS)), manual: !$('t-auto').checked });
  msg('t-msg', 'ok', 'Đã nhân bản. Sửa chỗ khác biệt rồi Lưu: testcase mới sẽ nhận mã mới.');
};

// ---------- Bước dạng câu ----------
function screensForSteps() {
  let cur = null; const out = [];
  for (const s of STEPS) {
    out.push(cur);
    if (s.kind === 'mo-man') cur = s.name || cur;
    else if (s.kind === 'mo-url') cur = null;
    else if (s.kind === 'goi' && UCAT.flows[s.name] && UCAT.flows[s.name].screen) cur = UCAT.flows[s.name].screen;
  }
  return out;
}
function screenEls(name) { return (UCAT.screens.concat(UCAT.shared).find((x) => x.name === name) || { elements: {} }).elements; }
function labelsFor(screen, comps) {
  const cur = []; const other = [];
  for (const c of comps) for (const n of screenEls(screen)[c] || []) if (!cur.includes(n)) cur.push(n);
  for (const sc of UCAT.screens.concat(UCAT.shared)) if (sc.name !== screen) for (const c of comps) for (const n of sc.elements[c] || []) if (!cur.includes(n) && !other.includes(n)) other.push(n);
  return { cur, other };
}
function labelSelect(screen, comps, value, onPick) {
  const sel = el('select'); sel.style.width = 'auto'; sel.style.minWidth = '160px';
  const { cur, other } = labelsFor(screen, comps);
  const add = (parent, v, t) => { const o = el('option', t || v); o.value = v; parent.appendChild(o); };
  add(sel, '', '– chọn –');
  if (cur.length) { const g = document.createElement('optgroup'); g.label = screen ? 'Trên màn ' + screen : 'Các màn của module'; cur.forEach((v) => add(g, v)); sel.appendChild(g); }
  if (other.length) { const g = document.createElement('optgroup'); g.label = 'Màn khác của module'; other.forEach((v) => add(g, v)); sel.appendChild(g); }
  if (value && !cur.includes(value) && !other.includes(value)) add(sel, value, value + ' (không có trong danh mục của module)');
  sel.value = value || '';
  if (!value) sel.classList.add('need');
  sel.onchange = () => onPick(sel.value);
  return sel;
}
function textInput(value, ph, onVal, width) {
  const i = el('input'); i.value = value || ''; i.placeholder = ph || ''; i.style.width = width || '180px';
  if (!value && ph !== 'không bắt buộc') i.classList.add('need');
  i.oninput = () => { if (i.value.includes('|')) { i.value = i.value.replace(/\|/g, ''); msg('t-msg', 'warn', 'Không cần gõ ký tự |, Workbench tự ghi khi lưu.'); } i.classList.toggle('need', !i.value && ph !== 'không bắt buộc'); onVal(i.value); };
  return i;
}
function multiPick(values, chosen, onChange, extra, others) {
  others = (others || []).filter((v) => !values.includes(v));
  const box = el('details'); box.className = 'mp';
  const sum = el('summary'); const set = () => { sum.textContent = chosen.length ? chosen.join('; ') : '– chọn –'; sum.classList.toggle('need', !chosen.length); }; set();
  box.appendChild(sum);
  const wrap = el('div'); wrap.className = 'mpbody';
  const all = values.concat(others); for (const c of chosen) if (!all.includes(c)) all.push(c);
  // "Chọn hết" chỉ chọn nhãn của màn đang đứng, không kéo theo nhãn màn khác
  if (values.length > 1) { const b = el('button', 'Chọn hết trên màn này', 's b'); b.style.padding = '2px 6px'; b.onclick = (e) => { e.preventDefault(); for (const v of values) if (!chosen.includes(v)) chosen.push(v); onChange(chosen); set(); wrap.querySelectorAll('input').forEach((x) => { if (values.includes(x.dataset.v)) x.checked = true; }); }; wrap.appendChild(b); }
  for (const v of all) {
    if (v === others[0] && values.length) wrap.appendChild(el('div', 'Màn khác của module', 'muted'));
    const lab = el('label'); lab.style.display = 'flex'; lab.style.gap = '6px'; lab.style.margin = '2px 0';
    const cb = el('input'); cb.type = 'checkbox'; cb.style.width = 'auto'; cb.checked = chosen.includes(v); cb.dataset.v = v;
    cb.onchange = () => { const i = chosen.indexOf(v); if (cb.checked && i < 0) chosen.push(v); if (!cb.checked && i >= 0) chosen.splice(i, 1); onChange(chosen); set(); };
    lab.appendChild(cb); lab.appendChild(el('span', v + (values.includes(v) || others.includes(v) ? '' : ' (không có trong danh mục)'))); wrap.appendChild(lab);
  }
  if (!all.length) wrap.appendChild(el('div', extra || 'Màn đang đứng chưa có nhãn loại này.', 'muted'));
  box.appendChild(wrap);
  return box;
}
function word(t) { return el('span', t, 'w'); }
/** G-46 (DS 11): mọi ô trong câu của bước có tên truy cập: "Bước N: <chữ đứng trước ô>" (kèm gợi ý nếu có) */
function nameStepControls(body, i) {
  for (const c of body.querySelectorAll('input, select, textarea')) {
    if (c.getAttribute('aria-label') || (c.labels && c.labels.length && [...c.labels].some((l) => l.textContent.trim()))) continue;
    let w = c.previousElementSibling; while (w && !w.classList.contains('w')) w = w.previousElementSibling;
    const parts = [w ? w.textContent.trim() : '', c.placeholder || ''].filter(Boolean);
    c.setAttribute('aria-label', 'Bước ' + (i + 1) + ': ' + (parts.join(' – ') || 'giá trị'));
  }
}

function stepWidgets(s, screen, rerender) {
  const W = []; const p = (s.parts = s.parts || {});
  const def = UCAT.sentences.find((d) => d.id === s.kind);
  const listOf = (comps) => labelsFor(screen, comps);
  const listPick = (comps) => {
    if (!p.items) return textInput(s.data, 'các mục, cách nhau bằng ;', (v) => { s.data = v; }, '320px');
    const l = listOf(comps); return multiPick(l.cur, p.items, (c) => { p.items = c; }, undefined, l.other);
  };
  const vung = (lab) => textInput(s.name, 'không bắt buộc', (v) => { s.name = v; }, '140px');
  switch (s.kind) {
    case 'mo-man': {
      const sel = el('select'); sel.style.width = 'auto';
      const names = UCAT.screens.concat(UCAT.shared).map((x) => x.name);
      optsWithCurrent(sel, names, s.name, '– chọn màn –'); if (!s.name) sel.classList.add('need');
      sel.onchange = () => { s.name = sel.value; rerender(); };
      W.push(word('Mở màn hình'), sel); break;
    }
    case 'mo-url': W.push(word('Mở đường dẫn'), textInput(s.data, '/duong-dan', (v) => { s.data = v; }, '300px')); break;
    case 'nhap': case 'xoa-o': {
      const comps = def.fields[0].components;
      W.push(word(s.kind === 'nhap' ? 'Nhập vào ô' : 'Xóa trống ô'), labelSelect(screen, comps, s.name, (v) => { s.name = v; s.component = compOf(screen, v, comps) || 'input text'; rerender(); }));
      if (s.kind === 'nhap') W.push(word('giá trị'), textInput(s.data, 'giá trị', (v) => { s.data = v; }));
      break;
    }
    case 'chon': {
      W.push(word('Chọn ở'), labelSelect(screen, ['dropdown', 'radio'], s.name, (v) => { s.name = v; s.component = compOf(screen, v, ['dropdown', 'radio']) || 'dropdown'; rerender(); }), word('giá trị'));
      const opts = UCAT.options[s.name];
      if (opts) { const sel = el('select'); sel.style.width = 'auto'; optsWithCurrent(sel, opts, s.data, '– chọn –'); if (!s.data) sel.classList.add('need'); sel.onchange = () => { s.data = sel.value; }; W.push(sel); }
      else W.push(textInput(s.data, 'giá trị', (v) => { s.data = v; }));
      break;
    }
    case 'tick': case 'bo-tick': {
      W.push(word(s.kind === 'tick' ? 'Tick' : 'Bỏ tick'), labelSelect(screen, ['checkbox'], s.name, (v) => { s.name = v; rerender(); }));
      if (!p.tick) { W.push(word('dữ liệu'), textInput(s.data, 'không bắt buộc', (v) => { s.data = v; })); break; }
      const sc = el('select'); sc.style.width = 'auto';
      for (const [v, t] of [['khong', '(không thêm)'], ['vung', 'trong vùng'], ['dong', 'ở dòng có']]) { const o = el('option', t); o.value = v; sc.appendChild(o); }
      sc.value = p.tick.scope; sc.onchange = () => { p.tick.scope = sc.value; rerender(); }; W.push(sc);
      if (p.tick.scope === 'vung') W.push(textInput(p.tick.vung, 'tên vùng, ví dụ Show/Hide column', (v) => { p.tick.vung = v; }));
      if (p.tick.scope === 'dong') { const l = listOf(['cột']); W.push(labelSelectFrom(l, p.tick.cot, (v) => { p.tick.cot = v; }), word('='), textInput(p.tick.giaTri, 'giá trị', (v) => { p.tick.giaTri = v; })); }
      break;
    }
    case 'bam': {
      const cs = el('select'); cs.style.width = 'auto';
      for (const c of def.components) { const o = el('option', COMP_LABEL[c] || c); o.value = c; cs.appendChild(o); }
      cs.value = s.component || 'nút'; cs.onchange = () => { s.component = cs.value; s.name = ''; rerender(); };
      W.push(word('Bấm'), cs, labelSelect(screen, [cs.value], s.name, (v) => { s.name = v; }));
      if (p.vung !== undefined) W.push(word('trong vùng'), textInput(p.vung, 'không bắt buộc', (v) => { p.vung = v; }, '160px'));
      else W.push(word('dữ liệu'), textInput(s.data, 'không bắt buộc', (v) => { s.data = v; }));
      break;
    }
    case 'kt-chu': W.push(word('Kiểm tra thấy chữ'), textInput(s.data, 'nội dung phải thấy', (v) => { s.data = v; }, '260px'), word('ở vị trí'), textInput(s.name, 'không bắt buộc', (v) => { s.name = v; }, '140px')); break;
    case 'kt-trang': W.push(word('Kiểm tra đang ở trang'), textInput(s.data, 'số', (v) => { s.data = v; }, '70px')); break;
    case 'kt-form': {
      const sel = el('select'); sel.style.width = 'auto';
      optsWithCurrent(sel, [], '', '– chọn loại kiểm tra –');
      for (const f of UCAT.formStates) { const o = el('option', f.label.replace(/ \[.*\]$/, '')); o.value = f.name; sel.appendChild(o); }
      sel.value = s.name || ''; if (!s.name) sel.classList.add('need');
      sel.onchange = () => { s.name = sel.value; if (!p.items && s.name !== 'số lỗi bắt buộc') p.items = []; rerender(); };
      W.push(sel);
      const fs = UCAT.formStates.find((x) => x.name === s.name);
      if (fs && fs.number) { delete p.items; W.push(textInput(s.data, 'số', (v) => { s.data = v; }, '70px')); }
      else if (fs) W.push(listPick(fs.components));
      break;
    }
    case 'kt-cot': W.push(word('Kiểm tra bảng có các cột'), listPick(['cột']), word('ở vùng'), vung()); break;
    case 'kt-nut': W.push(word('Kiểm tra có các nút'), listPick(['nút']), word('ở vùng'), vung()); break;
    case 'kt-nut-bam': W.push(word('Kiểm tra các nút bấm được'), listPick(['nút']), word('ở vùng'), vung()); break;
    case 'kt-bo-loc': W.push(word('Kiểm tra có các bộ lọc'), listPick(['input text', 'dropdown']), word('ở vùng'), vung()); break;
    case 'kt-tab': W.push(word('Kiểm tra có các tab'), listPick(['tab']), word('ở vùng'), vung()); break;
    case 'kt-tab-con': W.push(word('Kiểm tra tab'), labelSelect(screen, ['tab'], s.name, (v) => { s.name = v; }), word('có các tab con'), listPick(['tab con'])); break;
    case 'kt-truong-ds': W.push(word('Kiểm tra có các trường'), listPick(['trường']), word('ở vùng'), vung()); break;
    case 'kt-truong-gt': W.push(word('Kiểm tra trường'), labelSelect(screen, ['trường'], s.name, (v) => { s.name = v; }), word('có giá trị'), textInput(s.data, 'giá trị, (rỗng) nếu phải trống', (v) => { s.data = v; })); break;
    case 'kt-tuy-chon': {
      W.push(word('Kiểm tra danh sách'), labelSelect(screen, ['dropdown', 'nút'], s.name, (v) => { s.name = v; if (!p.items) p.items = []; rerender(); }), word('có các lựa chọn'));
      if (p.items) W.push(multiPick(UCAT.options[s.name] || [], p.items, (c) => { p.items = c; }, 'Danh sách này chưa có lựa chọn trong danh mục.'));
      else W.push(textInput(s.data, 'a; b', (v) => { s.data = v; }));
      break;
    }
    case 'kt-bang': {
      W.push(word('Kiểm tra bảng'), textInput(s.name, 'Result', (v) => { s.name = v; }, '90px'));
      if (!p.table) { W.push(textInput(s.data, 'điều kiện', (v) => { s.data = v; }, '300px')); break; }
      const dk = el('select'); dk.style.width = 'auto';
      for (const c of UCAT.tableConds) { const o = el('option', c.label.replace(/ \[.*$/, '')); o.value = c.id; dk.appendChild(o); }
      dk.value = p.table.dk; dk.onchange = () => { p.table.dk = dk.value; rerender(); }; W.push(dk);
      if (['chi-co', 'khong-co', 'giam-dan', 'khong-cot'].includes(p.table.dk)) W.push(labelSelectFrom(listOf(['cột']), p.table.cot, (v) => { p.table.cot = v; }));
      if (['chi-co', 'khong-co'].includes(p.table.dk)) {
        const op = el('select'); op.style.width = 'auto'; for (const v of ['chứa', 'là']) { const o = el('option', v); o.value = v; op.appendChild(o); }
        op.value = p.table.phep || 'chứa'; op.onchange = () => { p.table.phep = op.value; }; W.push(op, textInput(p.table.giaTri, 'giá trị', (v) => { p.table.giaTri = v; }));
      }
      break;
    }
    case 'dong': {
      const cs = el('select'); cs.style.width = 'auto'; for (const c of ['menu', 'hộp thoại']) { const o = el('option', c); o.value = c; cs.appendChild(o); }
      cs.value = s.component || 'menu'; cs.onchange = () => { s.component = cs.value; };
      W.push(word('Đóng'), cs, textInput(s.name, 'tên', (v) => { s.name = v; }, '140px'), word('ghi chú'), textInput(s.data, 'không bắt buộc', (v) => { s.data = v; }, '120px'));
      break;
    }
    case 'goi': {
      const sel = el('select'); sel.style.width = 'auto'; optsWithCurrent(sel, Object.keys(UCAT.flows), s.name, '– chọn việc –'); if (!s.name) sel.classList.add('need');
      sel.onchange = () => { s.name = sel.value; const f = UCAT.flows[s.name]; p.flow = { params: f ? f.params.concat(f.optional).map((k) => [k, '']) : [], bare: false }; rerender(); };
      W.push(word('Làm sẵn việc'), sel);
      const f = UCAT.flows[s.name];
      if (f && f.description) sel.title = f.description;
      if (!p.flow) { W.push(word('với'), textInput(s.data, 'Khóa = giá trị; …', (v) => { s.data = v; }, '260px')); break; }
      if (f) for (const k of f.params.concat(f.optional)) if (!p.flow.params.some((x) => x[0] === k)) p.flow.params.push([k, '']);
      for (const pr of p.flow.params) {
        const req = f && f.params.includes(pr[0]);
        W.push(word(pr[0] + (req ? '' : ' (tùy chọn)')), textInput(pr[1], req ? 'bắt buộc' : 'không bắt buộc', (v) => { pr[1] = v; }, '130px'));
      }
      break;
    }
    case 'tay': W.push(word('Làm tay:'), textInput(s.raw != null ? s.raw : s.data, 'mô tả bước làm tay', (v) => { s.raw = v; s.data = v; }, '520px')); break;
    default: W.push(el('span', 'Chọn loại bước', 'muted'));
  }
  return W;
}
function labelSelectFrom(l, value, onPick) {
  const sel = el('select'); sel.style.width = 'auto';
  const all = l.cur.concat(l.other); optsWithCurrent(sel, all, value, '– chọn cột –'); if (!value) sel.classList.add('need');
  sel.onchange = () => onPick(sel.value); return sel;
}
function compOf(screen, name, comps) {
  const els = screenEls(screen);
  for (const c of comps) if ((els[c] || []).includes(name)) return c;
  for (const sc of UCAT.screens.concat(UCAT.shared)) for (const c of comps) if ((sc.elements[c] || []).includes(name)) return c;
  return null;
}
function newSentence(kind, screen) {
  const def = UCAT.sentences.find((d) => d.id === kind);
  const s = { kind, component: def.components.length === 1 ? def.components[0] : def.components[0] || '', name: def.fixedName || '', data: '', parts: {} };
  if (kind === 'mo-man') s.name = screen || '';
  if (['kt-cot', 'kt-nut', 'kt-nut-bam', 'kt-bo-loc', 'kt-tab', 'kt-tab-con', 'kt-truong-ds', 'kt-tuy-chon'].includes(kind)) s.parts.items = [];
  if (kind === 'tick' || kind === 'bo-tick') s.parts.tick = { scope: 'khong' };
  if (kind === 'bam') s.parts.vung = '';
  if (kind === 'kt-bang') { s.name = 'Result'; s.parts.table = { dk: 'chi-co', cot: '', phep: 'chứa', giaTri: '' }; }
  if (kind === 'goi') s.parts.flow = { params: [], bare: false };
  if (kind === 'tay') s.raw = '';
  return s;
}

function renderSteps() {
  const box = $('t-steps'); box.innerHTML = '';
  const scr = screensForSteps();
  STEPS.forEach((s, i) => {
    const row = el('div'); row.className = 'step' + (s.kind === 'tay' ? ' manual' : '');
    // Q-GATE: mốc ổn định cho test hành trình (dòng bước, loại câu, phần nhập, nút)
    row.dataset.testid = 'tc-step-' + (i + 1); row.dataset.kind = s.kind;
    row.appendChild(el('span', String(i + 1) + '.', 'n'));
    const kind = el('select'); kind.className = 'kind'; kind.dataset.testid = 'tc-step-kind-' + (i + 1); kind.setAttribute('aria-label', 'Loại bước ' + (i + 1));
    const groups = {};
    for (const d of UCAT.sentences) { if (!groups[d.group]) { groups[d.group] = document.createElement('optgroup'); groups[d.group].label = d.group; kind.appendChild(groups[d.group]); } const o = el('option', d.label.replace(/ \[[^\]]*\]/g, ' …').replace(/( …)+/g, ' …')); o.value = d.id; groups[d.group].appendChild(o); }
    kind.value = s.kind;
    kind.onchange = () => { STEPS[i] = newSentence(kind.value, scr[i]); renderSteps(); };
    row.appendChild(kind);
    const body = el('span'); body.className = 'body'; body.dataset.testid = 'tc-step-body-' + (i + 1);
    for (const w of stepWidgets(s, scr[i], renderSteps)) body.appendChild(w);
    nameStepControls(body, i);
    row.appendChild(body);
    const tools = el('span'); tools.className = 'tools';
    for (const [lab, title, fn] of [['↑', 'Lên', () => { if (i > 0) { [STEPS[i - 1], STEPS[i]] = [STEPS[i], STEPS[i - 1]]; } }], ['↓', 'Xuống', () => { if (i < STEPS.length - 1) { [STEPS[i + 1], STEPS[i]] = [STEPS[i], STEPS[i + 1]]; } }], ['⧉', 'Nhân đôi bước', () => { STEPS.splice(i + 1, 0, JSON.parse(JSON.stringify(s))); }], ['✕', 'Xóa bước', () => { STEPS.splice(i, 1); }]]) {
      const b = el('button', lab, 's b'); b.title = title; b.dataset.testid = 'tc-step-' + (i + 1) + '-' + title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-'); b.style.padding = '2px 7px'; b.onclick = () => { fn(); renderSteps(); }; tools.appendChild(b);
    }
    row.appendChild(tools);
    // U.13: ví dụ cho loại bước đang chọn
    const def = UCAT.sentences.find((d) => d.id === s.kind);
    if (def && def.example) { const ex = el('div', 'Ví dụ: ' + def.example, 'muted'); ex.style.flexBasis = '100%'; ex.style.paddingLeft = '28px'; row.appendChild(ex); }
    if (scr[i] && s.kind !== 'mo-man') row.title = 'Đang ở màn ' + scr[i];
    box.appendChild(row);
  });
  const last = screensForSteps().concat([null]);
  let cur = null; for (const s of STEPS) { if (s.kind === 'mo-man') cur = s.name; else if (s.kind === 'goi' && UCAT.flows[s.name]) cur = UCAT.flows[s.name].screen || cur; }
  $('t-screen').textContent = cur ? 'Màn đang đứng ở cuối: ' + cur : '';
  void last;
}
$('t-addstep').onclick = () => {
  let cur = null; for (const s of STEPS) { if (s.kind === 'mo-man') cur = s.name; else if (s.kind === 'goi' && UCAT.flows[s.name]) cur = UCAT.flows[s.name].screen || cur; }
  STEPS.push(newSentence(cur ? 'bam' : 'mo-man', cur)); renderSteps();
};

function collectFields() {
  const f = {}; for (const k of TC_FIELDS) { const i = $('t-' + k); if (i) f[k] = i.value; }
  return f;
}
function renderCheckOut(r) {
  const b = $('t-out'); b.innerHTML = '';
  if (!r) return;
  for (const x of r.issues || []) b.appendChild(el('div', x.message, 'msg ' + (x.level === 'error' ? 'err' : 'warn')));
  if (r.ok && !(r.issues || []).length) b.appendChild(el('div', 'Các bước hợp lệ.', 'msg ok'));
  if (r.preview && r.preview.length) { b.appendChild(el('p', 'Máy sẽ làm lần lượt:', 'muted')); const ol = el('ol'); ol.className = 'muted'; for (const s of r.preview) ol.appendChild(el('li', (s.viaFlow ? '[' + s.viaFlow + '] ' : '') + s.text)); b.appendChild(ol); }
  const bad = new Set((r.issues || []).filter((x) => x.level === 'error' && x.step).map((x) => x.step));
  [...$('t-steps').children].forEach((row, i) => row.classList.toggle('bad', bad.has(i + 1)));
}
$('t-check').onclick = async () => renderCheckOut(await api('POST', '/api/qa/tc/check-sentences', { sentences: STEPS, auto: $('t-auto').checked ? 'Yes' : 'No', unit: curUnit.key }));
$('t-save').onclick = async () => {
  const body = { unit: curUnit.key, sheet: $('u-fn').value, originalId: curTc ? curTc.id : undefined, fields: collectFields(), sentences: STEPS, auto: $('t-auto').checked ? 'Yes' : 'No', bugKnown: $('t-bug').checked, noteText: $('t-note').value };
  const r = await api('POST', '/api/qa/tc/save-module', body);
  renderCheckOut(r.check);
  // G-14: lỗi bước đã hiện từng dòng bên dưới; ở đây chỉ báo tóm tắt và lỗi ngoài bước
  if (!r.ok) { const other = (r.errors || [r.error || 'Lỗi']).filter((x) => !/^Bước \d+:/.test(x) && !(r.check && r.check.issues || []).some((i) => i.message === x)); return msg('t-msg', 'err', 'Chưa lưu được.' + (other.length ? '\n' + other.map((x) => '• ' + x).join('\n') : ' Xem các lỗi bên dưới.')); }
  await initModuleTc(true);
  const c = UCASES.find((x) => x.id === r.id); if (c) await openTc(c);
  msg('t-msg', 'ok', 'Đã lưu ' + r.id + ' vào ' + r.file + ' (sheet ' + $('u-fn').value + '). Bản sao lưu: ' + r.backup + '. Nhớ bấm Đồng bộ lên để Lead QA duyệt.');
};
$('t-del').onclick = async () => {
  if (!curTc) return;
  const r = await api('POST', '/api/qa/tc/delete', { file: curUnit.file, sheet: curTc.sheet, id: curTc.id });
  if (!r.ok) return msg('t-msg', 'err', r.error || 'Lỗi');
  $('t-form').classList.add('hide'); curTc = null; await initModuleTc(true); msg('u-msg', 'ok', 'Đã xóa. Bản sao lưu: ' + r.backup);
};

// U.8 (nhãn theo module) đã chuyển sang trang Màn & nhãn (U.15.2, ui-home.js). Tab Test case chỉ còn chip trạng thái nhãn có link sang đó.
