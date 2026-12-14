/* QA Workbench – U.15 (plan giao diện của giám sát): trang Tổng quan (U.15.1), trang Màn & nhãn (U.15.2), tiến độ thu nhãn (U.15.3).
 * Chạy sau script chính và tc.js: dùng chung $, el, api, msg, tab, modeInfo, openUnitTc. Mọi chữ từ dữ liệu gắn bằng textContent. */
'use strict';

const CHIP_CLASS = { 'san-sang': 'st-ok', 'can-xem': 'st-warn', 'phai-sua': 'st-err', 'chua-lam': 'st-off' };
const SCREEN_CHIP = { 'da-thu': ['st-ok', '🟢'], 'co-nhan-thieu-duong-dan': ['st-warn', '🟡'], 'du-kien': ['st-off', '⚪'], 'thieu-duong-dan': ['st-off', '⚪'], 'dang-thu': ['st-warn', '⏳'], loi: ['st-err', '🔴'] };
const fmtTime = (iso) => fmtDT(iso);
const isAdv = () => (modeInfo.mode || 'nguoi-moi') === 'nang-cao';
// Design System 8.5: badge có chấm màu + chữ. Bỏ biểu tượng tròn màu ở đầu chữ để không hiện hai dấu màu cạnh nhau.
function chip(text, cls) { return el('span', String(text || '').replace(/^[\u{1F7E0}-\u{1F7EB}\u{1F534}\u{1F535}\u{26AA}\u{26AB}\u{23F3}\s]+/u, ''), 'st ' + cls); }

// ---------------- U.15.1 Tổng quan ----------------
let HOME = null;
async function loadHome() {
  const r = await api('GET', '/api/qa/overview');
  if (r.ok === false) return;
  HOME = r;
  renderHome();
}
function stat(n, label) { const d = el('div', '', 'stat'); d.appendChild(el('b', String(n))); d.appendChild(el('span', label)); return d; }
function renderHome() {
  const r = HOME; if (!r) return;
  const rows = r.rows || [];
  const cards = $('h-cards'); cards.innerHTML = '';
  const count = (c) => rows.filter((x) => x.chip === c).length;
  cards.appendChild(stat(rows.length, 'module / submodule'));
  cards.appendChild(stat(count('san-sang'), '🟢 sẵn sàng'));
  cards.appendChild(stat(count('can-xem') + count('phai-sua'), '🟡🔴 cần xem / phải sửa'));
  cards.appendChild(stat(rows.reduce((a, x) => a + x.cases, 0), 'testcase'));
  cards.appendChild(stat(rows.reduce((a, x) => a + x.auto, 0), 'testcase tự động'));
  const runs = rows.filter((x) => x.lastRun).sort((a, b) => (a.lastRun.at < b.lastRun.at ? 1 : -1));
  cards.appendChild(stat(runs.length ? fmtTime(runs[0].lastRun.at) : 'chưa có', 'lần chạy gần nhất'));
  // Việc nên làm tiếp (tối đa 3)
  const nx = $('h-next'); nx.innerHTML = '';
  if ((r.next || []).length) {
    const box = el('div', '', 'msg warn'); box.appendChild(el('strong', 'Việc nên làm tiếp'));
    const ol = el('ol', ''); ol.style.margin = '6px 0 0 18px'; ol.style.padding = '0';
    for (const n of r.next) {
      const li = el('li', ''); const a = el('a', n.text); a.href = '#';
      a.onclick = (e) => { e.preventDefault(); goNext(n); };
      li.appendChild(a); ol.appendChild(li);
    }
    box.appendChild(ol); nx.appendChild(box);
  } else nx.appendChild(el('div', 'Không có việc gì đang chờ. Mọi module đã có nhãn, testcase tự động và lần chạy gần nhất không lỗi.', 'msg ok'));
  // Bảng theo module
  const only = $('h-only').checked;
  const tb = $('h-units'); tb.innerHTML = '';
  const filter = $('h-filter') ? $('h-filter').value : '';
  for (const m of r.modules || []) {
    const keys = r.units.filter((u) => u.moduleId === m.id).map((u) => u.key);
    let list = rows.filter((x) => keys.includes(x.key));
    if (only) list = list.filter((x) => x.cases || x.screensReady);
    if (filter) list = list.filter((x) => x.chip === filter);
    if (!list.length) continue;
    if (m.hasSub) { const tr = el('tr', '', 'mod'); const td = el('td', m.name); td.colSpan = 5; tr.appendChild(td); tb.appendChild(tr); }
    for (const x of list) {
      const tr = el('tr', '', 'unit');
      const u = r.units.find((y) => y.key === x.key);
      const name = el('td', ''); name.appendChild(el('div', m.hasSub ? '› ' + (u.subName || x.label) : x.label));
      if (x.gaps.length) name.appendChild(el('div', x.gaps.join(' · '), 'muted'));
      const lab = el('td', ''); lab.appendChild(chip(x.chipLabel, CHIP_CLASS[x.chip])); lab.appendChild(el('div', x.screensReady + '/' + x.screens + ' màn có nhãn', 'muted'));
      lab.onclick = (e) => { e.stopPropagation(); openLabels(x.key); };
      tr.appendChild(name); tr.appendChild(lab);
      tr.appendChild(el('td', String(x.cases), 'num'));
      tr.appendChild(el('td', String(x.auto), 'num'));
      const run = el('td', '');
      if (x.lastRun) {
        run.appendChild(el('div', fmtTime(x.lastRun.at)));
        run.appendChild(el('div', x.lastRun.passed + ' Pass · ' + x.lastRun.failed + ' Fail · ' + x.lastRun.skipped + ' Skip', x.lastRun.failed ? 'c-ung-dung' : 'muted'));
      } else run.appendChild(el('span', 'chưa chạy', 'muted'));
      tr.appendChild(run);
      tr.title = 'Mở testcase của ' + x.label;
      tr.onclick = () => openUnitTc(x.key);
      tb.appendChild(tr);
    }
  }
  if (!tb.children.length) { const tr = el('tr', ''); const td = el('td', 'Không có module nào khớp bộ lọc.'); td.colSpan = 5; tr.appendChild(td); tb.appendChild(tr); }
}
function goNext(n) {
  if (n.page === 'man-nhan') return openLabels(n.unit);
  if (n.page === 'test-case') return openUnitTc(n.unit);
  if (n.page === 'chay') return tab('run');
  if (n.page === 'moi-truong') return tab('env');
  return tab('health');
}
(function addHomeFilter() {
  const bar = $('h-only').parentElement.parentElement;
  const sel = el('select', ''); sel.id = 'h-filter'; sel.setAttribute('aria-label', 'Lọc module theo trạng thái'); sel.style.width = 'auto'; sel.style.marginLeft = '12px';
  for (const [v, t] of [['', 'Mọi trạng thái'], ['phai-sua', '🔴 Phải sửa'], ['can-xem', '🟡 Cần xem'], ['chua-lam', '⚪ Chưa làm'], ['san-sang', '🟢 Sẵn sàng']]) { const o = el('option', t); o.value = v; sel.appendChild(o); }
  sel.onchange = renderHome; bar.appendChild(sel);
})();
$('h-only').onchange = renderHome;
$('h-refresh').onclick = loadHome;

// ---------------- U.15.2 Màn & nhãn ----------------
let LUNITS = null, LMODS = [], LCUR = null, LSCREENS = null, LEDIT = null, LLABELS = null, PENDING_LABEL_UNIT = null;
function openLabels(key) { PENDING_LABEL_UNIT = key || null; tab('labels'); }
async function initLabels() {
  const r = await api('GET', '/api/qa/units');
  LUNITS = r.units || []; LMODS = r.modules || [];
  const pend = PENDING_LABEL_UNIT && LUNITS.find((u) => u.key === PENDING_LABEL_UNIT);
  const m = $('l-mod'); const cur = pend ? pend.moduleId : (LCUR ? LCUR.moduleId : (m.value || (LMODS[0] && LMODS[0].id)));
  m.innerHTML = '';
  for (const x of LMODS) { const o = el('option', x.name); o.value = x.id; m.appendChild(o); }
  m.value = cur;
  await onLabelModule();
  pollLabelHarvest(true);
}
async function onLabelModule() {
  const us = LUNITS.filter((u) => u.moduleId === $('l-mod').value);
  const hasSub = us.length > 1 || (us[0] && us[0].subId);
  $('l-subbox').classList.toggle('hide', !hasSub);
  const s = $('l-sub'); const prev = PENDING_LABEL_UNIT || (LCUR ? LCUR.key : s.value);
  PENDING_LABEL_UNIT = null;
  s.innerHTML = '';
  for (const u of us) { const o = el('option', u.subName || u.label); o.value = u.key; s.appendChild(o); }
  if (us.some((u) => u.key === prev)) s.value = prev;
  await onLabelUnit();
}
async function onLabelUnit() {
  LCUR = LUNITS.find((u) => u.key === $('l-sub').value) || null;
  $('l-form').classList.add('hide'); LLABELS = null; labelTab('list');
  await loadScreens();
}
async function loadScreens() {
  if (!LCUR) return;
  LSCREENS = await api('GET', '/api/qa/units/' + encodeURIComponent(LCUR.key) + '/screens');
  const k = $('l-kind'); if (!k.options.length) for (const [v, lab] of Object.entries(LSCREENS.kinds || {})) { const o = el('option', lab); o.value = v; k.appendChild(o); }
  renderScreens();
}
function renderScreens() {
  const list = (LSCREENS && LSCREENS.screens) || [];
  const tb = $('l-screens'); tb.innerHTML = '';
  const ready = list.filter((x) => x.elements > 0).length;
  $('l-sum').textContent = LCUR ? LCUR.label + ': ' + ready + '/' + list.length + ' màn có nhãn' : '';
  if (!list.length) {
    const tr = el('tr', ''); const td = el('td', isAdv() ? 'Module này chưa có màn nào. Bấm "+ Thêm màn" để khai màn đầu tiên (tên, đường dẫn, loại màn).' : 'Module này chưa có màn nào. Nhờ Lead QA thêm màn ở chế độ Nâng cao.');
    td.colSpan = 9; tr.appendChild(td); tb.appendChild(tr); return;
  }
  for (const x of list) {
    const tr = el('tr', '');
    // G-33: tick màn cần thu; mặc định tick màn lỗi hoặc chưa có nhãn; màn chưa có đường dẫn không tick được
    const ck = el('td', '', 'adv-only'); const cb = el('input'); cb.type = 'checkbox'; cb.className = 'l-pick'; cb.value = x.name; cb.setAttribute('aria-label', 'Chọn màn ' + x.name); cb.style.width = 'auto';
    cb.disabled = !x.url; cb.checked = Boolean(x.url) && (x.status === 'loi' || x.status === 'du-kien' || !x.elements);
    cb.title = x.url ? 'Chọn để thu nhãn màn này' : 'Chưa có đường dẫn nên chưa thu được: bấm Sửa ở dòng này để nhập đường dẫn';
    cb.onchange = updatePick; ck.appendChild(cb);
    if (!x.url) { const lk = el('span', '🔒', 'muted'); lk.title = cb.title; lk.style.marginLeft = '2px'; ck.appendChild(lk); }
    tr.appendChild(ck);
    const nm = el('td', '');
    if (x.elements) { const a = el('a', x.name); a.href = '#'; a.onclick = (e) => { e.preventDefault(); showLabels(x.name); }; nm.appendChild(a); } else nm.appendChild(el('span', x.name));
    tr.appendChild(nm);
    tr.appendChild(el('td', x.url || '—', x.url ? '' : 'muted'));
    tr.appendChild(el('td', x.kindLabel || '—', x.kindLabel ? '' : 'muted'));
    tr.appendChild(el('td', String(x.elements), 'num'));
    const st = el('td', ''); const [cls, ic] = SCREEN_CHIP[x.status] || ['st-off', ''];
    st.appendChild(chip(ic + ' ' + x.statusLabel, cls));
    if (x.error) st.appendChild(el('div', x.error, 'c-ung-dung'));
    tr.appendChild(st);
    tr.appendChild(el('td', x.lastHarvest ? fmtTime(x.lastHarvest) : '—', 'muted'));
    const tcs = el('td', String(x.tcCount)); if (x.tcCount) tcs.title = x.tcs.join(', '); tr.appendChild(tcs);
    const act = el('td', '', 'adv-only');
    const ed = el('button', 'Sửa', 's'); ed.onclick = () => editScreen(x);
    const del = el('button', 'Xóa', 'd'); del.onclick = () => removeScreen(x); del.style.marginLeft = '4px';
    act.appendChild(ed); act.appendChild(del); tr.appendChild(act);
    tb.appendChild(tr);
  }
  // G-38: nói rõ vì sao ô chọn bị khóa
  const locked = list.filter((x) => !x.url).map((x) => x.name);
  const tr = el('tr', '', 'adv-only'); tr.id = 'l-locknote';
  if (locked.length) {
    const td = el('td', '🔒 ' + locked.length + ' màn chưa có đường dẫn nên chưa chọn để thu được (' + locked.join(', ') + '): bấm Sửa ở dòng đó, nhập đường dẫn rồi Lưu.', 'muted');
    td.colSpan = 9; tr.appendChild(td); tb.appendChild(tr);
  }
  updatePick();
}
function picked() { return [...document.querySelectorAll('#l-screens .l-pick')].filter((c) => c.checked && !c.disabled).map((c) => c.value); }
function updatePick() {
  const all = [...document.querySelectorAll('#l-screens .l-pick')].filter((c) => !c.disabled);
  const n = picked().length;
  $('l-harvest').textContent = 'Thu nhãn ' + n + ' màn đã chọn';
  $('l-harvest').disabled = n < 1;
  $('l-all').checked = all.length > 0 && n === all.length;
  $('l-all').indeterminate = n > 0 && n < all.length;
}
$('l-all').onchange = () => { for (const c of document.querySelectorAll('#l-screens .l-pick')) if (!c.disabled) c.checked = $('l-all').checked; updatePick(); };
$('l-mod').onchange = onLabelModule;
$('l-sub').onchange = onLabelUnit;

function editScreen(x) {
  LEDIT = x || null;
  $('l-ftitle').textContent = x ? 'Sửa màn ' + x.name : 'Thêm màn cho ' + LCUR.label;
  $('l-name').value = x ? x.name : ''; $('l-url').value = x ? x.url : ''; if (x && x.kind) $('l-kind').value = x.kind;
  $('l-name').disabled = Boolean(x && x.elements); // màn đã có nhãn không đổi tên (testcase gọi theo tên)
  $('l-pin').classList.add('hide'); $('l-pin').value = '';
  $('l-fwarn').innerHTML = '';
  if (x && x.elements) $('l-fwarn').appendChild(el('div', 'Màn đã có nhãn nên không đổi tên được. Đổi đường dẫn thì nên thu lại nhãn.' + (x.tcCount ? ' ' + x.tcCount + ' testcase đang dùng màn này: ' + x.tcs.join(', ') + '. Đổi đường dẫn cần mã PIN Lead QA.' : ''), 'msg warn'));
  $('l-form').classList.remove('hide');
  $('l-name').focus();
}
$('l-add').onclick = () => editScreen(null);
$('l-cancel').onclick = () => { $('l-form').classList.add('hide'); LEDIT = null; };
$('l-save').onclick = async () => {
  const body = { name: $('l-name').value, url: $('l-url').value, kind: $('l-kind').value, originalName: LEDIT ? LEDIT.name : undefined, pin: $('l-pin').value || undefined };
  const r = await api('PUT', '/api/qa/units/' + encodeURIComponent(LCUR.key) + '/screen', body);
  if (r.needPin) { $('l-pin').classList.remove('hide'); $('l-pin').focus(); return msg('l-fwarn', 'warn', r.error + (r.tcs ? '\nTestcase: ' + r.tcs.join(', ') : '')); }
  if (!r.ok) return msg('l-fwarn', 'err', r.error || 'Lỗi');
  $('l-form').classList.add('hide');
  msg('l-msg', 'ok', (r.created ? 'Đã thêm màn ' : 'Đã lưu màn ') + body.name + '. Tick màn rồi bấm "Thu nhãn … màn đã chọn" để lấy nhãn.');
  LEDIT = null; await loadScreens();
};

async function removeScreen(x) {
  // Báo trước testcase bị ảnh hưởng (N3, U.15.2 b), có testcase dùng thì cần PIN
  const imp = await api('GET', '/api/qa/units/' + encodeURIComponent(LCUR.key) + '/impact?name=' + encodeURIComponent(x.name));
  const box = $('l-msg'); box.innerHTML = '';
  const d = el('div', '', 'msg ' + (imp.tcs && imp.tcs.length ? 'err' : 'warn'));
  d.appendChild(el('div', imp.tcs && imp.tcs.length
    ? 'Xóa màn ' + x.name + ' sẽ làm ' + imp.tcs.length + ' testcase không chạy được: ' + imp.tcs.join(', ') + '. ' + (x.elements ? x.elements + ' nhãn của màn cũng bị xóa (có bản sao lưu). ' : '') + 'Nhập mã PIN Lead QA để xóa.'
    : 'Xóa màn ' + x.name + '? Không testcase nào dùng màn này.' + (x.elements ? ' ' + x.elements + ' nhãn của màn sẽ bị xóa (có bản sao lưu).' : '')));
  const row = el('div', '', 'row'); row.style.marginTop = '6px';
  const pin = el('input', ''); pin.type = 'password'; pin.placeholder = 'Mã PIN Lead QA'; pin.style.width = '180px'; pin.autocomplete = 'off';
  if (!(imp.tcs && imp.tcs.length)) pin.classList.add('hide');
  const ok = el('button', 'Xóa màn', 'd'); const no = el('button', 'Không xóa', 's');
  ok.onclick = async () => {
    const r = await api('DELETE', '/api/qa/units/' + encodeURIComponent(LCUR.key) + '/screen', { name: x.name, pin: pin.value || undefined });
    if (!r.ok) return msg('l-msg', 'err', r.error || 'Lỗi');
    msg('l-msg', 'ok', 'Đã xóa màn ' + x.name + (r.keptElsewhere ? ' khỏi ' + LCUR.label + ' (module khác vẫn dùng nên giữ nhãn).' : r.removedLabels ? ', bỏ ' + r.removedLabels + ' nhãn.' : '.'));
    await loadScreens();
  };
  no.onclick = () => { box.innerHTML = ''; };
  row.appendChild(pin); row.appendChild(ok); row.appendChild(no); d.appendChild(row); box.appendChild(d);
}

async function showLabels(name) {
  const r = await api('GET', '/api/qa/units/' + encodeURIComponent(LCUR.key) + '/labels?name=' + encodeURIComponent(name));
  if (r.ok === false) return msg('l-msg', 'err', r.error || 'Lỗi');
  LLABELS = r;
  $('l-dtitle').textContent = 'Nhãn của màn ' + r.name + ' (' + r.labels.length + ')';
  const df = $('l-diff'); df.innerHTML = '';
  if (r.diff && (r.diff.fresh.length || r.diff.missing.length)) {
    const d = el('div', '', 'msg ' + (r.diff.missing.some((m) => m.tcs.length) ? 'err' : 'warn'));
    d.appendChild(el('div', 'So với lần thu ' + fmtTime(r.diff.at) + ': ' + r.diff.fresh.length + ' nhãn mới, ' + r.diff.missing.length + ' nhãn không còn thấy trên màn.'));
    if (r.diff.fresh.length) d.appendChild(el('div', 'Mới: ' + r.diff.fresh.map((x) => x.name).join(', ')));
    for (const m of r.diff.missing) d.appendChild(el('div', 'Mất: ' + m.component + ' "' + m.name + '"' + (m.tcs.length ? ', testcase cần sửa: ' + m.tcs.join(', ') : '')));
    df.appendChild(d);
  } else if (r.diff) df.appendChild(el('div', 'Lần thu ' + fmtTime(r.diff.at) + ': nhãn khớp với lần trước.', 'msg ok'));
  $('l-q').value = '';
  renderLabels();
  labelTab('labels');
  $('l-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function renderLabels() {
  const q = $('l-q').value.toLowerCase();
  const tb = $('l-lbody'); tb.innerHTML = '';
  for (const x of (LLABELS ? LLABELS.labels : []).filter((l) => !q || (l.name + ' ' + l.component + ' ' + l.scope).toLowerCase().includes(q))) {
    const tr = el('tr', '');
    tr.appendChild(el('td', x.name)); tr.appendChild(el('td', COMP_LABEL[x.component] || x.component)); tr.appendChild(el('td', x.scope || '', 'muted'));
    const t = el('td', String(x.tcCount)); if (x.tcCount) t.title = x.tcs.join(', '); tr.appendChild(t);
    tb.appendChild(tr);
  }
}
$('l-q').oninput = renderLabels;
$('l-dclose').onclick = () => { LLABELS = null; labelTab('list'); };

// ---------------- U.15.3 Tiến độ thu nhãn ----------------
let LH_TIMER = null;
$('l-harvest').onclick = async () => {
  const screens = picked();
  if (!screens.length) return msg('l-msg', 'err', 'Chưa chọn màn nào: tick ít nhất một màn.');
  const r = await api('POST', '/api/qa/units/' + encodeURIComponent(LCUR.key) + '/harvest', { screens });
  if (!r.ok) return msg('l-msg', 'err', r.error || 'Lỗi');
  $('l-msg').innerHTML = '';
  pollLabelHarvest();
};
async function pollLabelHarvest(quiet) {
  clearTimeout(LH_TIMER);
  const r = await api('GET', '/api/qa/harvest');
  const j = r.job; const box = $('l-prog');
  if (!j) { box.innerHTML = ''; return; }
  // Chỉ hiện lượt thu của module đang xem, hoặc lượt đang chạy (để biết vì sao chưa bấm được)
  if (quiet && LCUR && j.unitKey !== LCUR.key && j.status !== 'running') { box.innerHTML = ''; return; }
  box.innerHTML = '';
  const total = (j.screens || []).length || 1;
  const done = (j.screens || []).filter((s) => s.status === 'xong' || s.status === 'loi').length;
  const curS = (j.screens || []).find((s) => s.status === 'dang') || (j.screens || []).find((s) => s.status === 'cho');
  const errs = (j.screens || []).filter((s) => s.status === 'loi');
  const head = j.status === 'running' ? 'Đang thu nhãn ' + j.unit + ': màn ' + Math.min(done + 1, total) + '/' + total + (curS ? ' – ' + curS.name : '')
    : j.status === 'done' ? (errs.length ? 'Thu nhãn ' + j.unit + ' xong, ' + errs.length + ' màn lỗi' : 'Thu nhãn ' + j.unit + ' xong') + ' lúc ' + fmtTime(j.endedAt)
    : 'Thu nhãn ' + j.unit + ' lỗi' + (j.endedAt ? ' lúc ' + fmtTime(j.endedAt) : '');
  const d = el('div', '', 'msg ' + (j.status === 'running' ? 'warn' : j.status === 'failed' || errs.length ? 'err' : 'ok'));
  d.appendChild(el('strong', head));
  const bar = el('div', '', 'bar'); bar.style.margin = '6px 0'; const fill = el('div', ''); fill.style.width = Math.round((done / total) * 100) + '%'; bar.appendChild(fill); d.appendChild(bar);
  const ul = el('ul', ''); ul.style.margin = '4px 0 0 18px'; ul.style.padding = '0';
  for (const s of j.screens || []) {
    const t = s.status === 'xong' ? '🟢 ' + s.name + ': ' + s.elements + ' nhãn' : s.status === 'loi' ? '🔴 ' + s.name + ': ' + (s.error || 'lỗi') : s.status === 'dang' ? '⏳ ' + s.name + ': đang thu…' : '⚪ ' + s.name + ': chờ';
    ul.appendChild(el('li', t));
  }
  d.appendChild(ul);
  if ((j.skipped || []).length) d.appendChild(el('div', 'Bỏ qua vì chưa có đường dẫn: ' + j.skipped.join(', ')));
  if (j.status === 'failed' && j.error) d.appendChild(el('div', j.error));
  if (j.status === 'done' && !errs.length) d.appendChild(el('div', 'Bấm tên màn để xem nhãn và phần khác so với lần thu trước.'));
  const det = el('details', ''); det.appendChild(el('summary', 'Chi tiết')); const pre = el('pre', (j.log || []).slice(-30).join('\n')); pre.style.whiteSpace = 'pre-wrap'; pre.style.fontSize = '12px'; det.appendChild(pre); d.appendChild(det);
  box.appendChild(d);
  if (j.status === 'running') LH_TIMER = setTimeout(() => pollLabelHarvest(false), 1500);
  else if (!quiet) await loadScreens();
}

// U.15.2 (M4): tab con của trang Màn & nhãn – Danh sách màn / Nhãn của màn / Lịch sử thu nhãn
function labelTab(which) {
  for (const b of document.querySelectorAll('#l-tabs button')) b.classList.toggle('on', b.dataset.lt === which);
  $('l-tab-list').classList.toggle('hide', which !== 'list');
  $('l-detail').classList.toggle('hide', which !== 'labels' || !LLABELS);
  $('l-nolabel').classList.toggle('hide', which !== 'labels' || !!LLABELS);
  $('l-tab-hist').classList.toggle('hide', which !== 'hist');
  if (which === 'hist') loadHist('labels');
}
for (const b of document.querySelectorAll('#l-tabs button')) b.onclick = () => labelTab(b.dataset.lt);
$('l-golist').onclick = () => labelTab('list');

// Trang Tổng quan mở mặc định (U.15.1 a); link sâu /workbench#<trang> mở thẳng trang đó (ví dụ #health của bộ cài)
tab((location.hash || '').slice(1) || 'home');
