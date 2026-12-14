// U.15 phần B – trang "1. Thiết lập hệ thống": chân menu (ngữ cảnh), số đếm trên menu, lịch sử thay đổi từng trang,
// ô tìm trên mọi bảng, 1.1 Project, 1.2 Module & Submodule, 1.4 Môi trường & tài khoản.
// Chạy sau ui.ts (dùng $, el, msg, api, tab). Mọi chữ từ dữ liệu gắn bằng textContent.

const fmtAt = (iso) => fmtDT(iso);
function emptyRow(tb, cols, text, btnText, onBtn) {
  const tr = el('tr'); const td = el('td'); td.colSpan = cols; const d = el('div', text, 'empty');
  if (btnText) { d.appendChild(el('br')); const b = el('button', btnText, 's'); b.onclick = onBtn; d.appendChild(b); }
  td.appendChild(d); tr.appendChild(td); tb.appendChild(tr);
}

// ---------- M8: chân menu luôn cho biết project, môi trường, chế độ, người dùng ----------
async function loadContext() {
  const c = await api('GET', '/api/qa/context');
  if (!c || !c.project) return;
  $('f-project').textContent = c.project.title || c.project.name;
  $('f-env').textContent = c.env ? c.env.label : '';
  $('f-mode').textContent = c.mode === 'nang-cao' ? 'Nâng cao' : 'Người mới';
  $('f-user').textContent = c.userName || 'chưa ghi tên';
  // Tên người dùng điền sẵn vào các ô "Tên bạn" để lịch sử ghi đúng người
  for (const id of ['m-who', 'pin-who', 'y-who']) { const i = $(id); if (i && !i.value) i.value = c.userName || ''; }
}
// Sửa tên người dùng ngay ở chân menu (không dùng hộp thoại trình duyệt)
$('f-userlink').onclick = () => {
  const foot = document.querySelector('#side .foot');
  if ($('f-useredit')) return $('f-username').focus();
  const box = el('div', ''); box.id = 'f-useredit'; box.style.gridColumn = '1 / -1'; box.style.display = 'flex'; box.style.gap = '4px';
  const inp = el('input'); inp.id = 'f-username'; inp.placeholder = 'Tên của bạn'; inp.style.padding = '3px 6px';
  inp.value = $('f-user').textContent === 'chưa ghi tên' ? '' : $('f-user').textContent;
  const ok = el('button', 'Lưu', 's'); ok.style.padding = '2px 8px';
  box.appendChild(inp); box.appendChild(ok); foot.appendChild(box); inp.focus();
  const close = () => box.remove();
  ok.onclick = async () => {
    const r = await api('POST', '/api/qa/context/user', { name: inp.value });
    if (!r.ok) { inp.classList.add('need'); inp.title = r.error || 'Không lưu được'; return; }
    close(); loadContext();
  };
  inp.onkeydown = (e) => { if (e.key === 'Enter') ok.click(); if (e.key === 'Escape') close(); };
};

// ---------- M2: số việc cần xử lý trên menu (để trống khi bằng 0) ----------
async function loadBadges() {
  const b = await api('GET', '/api/qa/badges');
  const set = (id, n) => { const x = $(id); if (x) x.textContent = n ? String(n) : ''; };
  set('bd-labels', b.labels); set('bd-env', b.env); set('bd-sync', b.sync); set('bd-lint', b.lint);
  const m = $('bd-modules'); if (m) { m.textContent = b.modules ? String(b.modules) : ''; m.classList.add('bd-neutral'); }
}

// ---------- M6: lịch sử thay đổi của từng trang (chỗ check lại ai đổi gì, lúc nào) ----------
const HIST_LIMIT = {};
async function loadHist(page) {
  const lim = HIST_LIMIT[page] || 5;
  const r = await api('GET', '/api/qa/audit?page=' + encodeURIComponent(page) + '&limit=' + lim);
  for (const card of document.querySelectorAll('.hist[data-page="' + page + '"]')) {
    const tb = card.querySelector('.hist-body'); tb.innerHTML = '';
    const list = r.entries || [];
    if (!list.length) { emptyRow(tb, 3, 'Chưa có thay đổi nào được ghi trên máy này.'); continue; }
    for (const e of list) {
      const tr = el('tr');
      tr.appendChild(el('td', fmtAt(e.at)));
      tr.appendChild(el('td', e.who || 'không ghi tên'));
      const td = el('td', e.action); if (e.detail) td.appendChild(el('div', e.detail, 'muted')); tr.appendChild(td);
      tb.appendChild(tr);
    }
    const all = card.querySelector('.hist-all');
    all.textContent = lim > 5 ? 'Thu gọn' : (list.length >= 5 ? 'Xem tất cả' : '');
  }
}
for (const a of document.querySelectorAll('.hist .hist-all')) a.onclick = (e) => {
  e.preventDefault(); const page = a.closest('.hist').dataset.page;
  HIST_LIMIT[page] = (HIST_LIMIT[page] || 5) > 5 ? 5 : 200; loadHist(page);
};

// ---------- Design System 8.5 + 11: bảng cuộn ngang trong khung, th scope="col" ----------
function prepTables(root) {
  for (const t of (root || document).querySelectorAll('table')) {
    for (const th of t.querySelectorAll('th:not([scope])')) th.setAttribute('scope', 'col');
    // Cột số (ô có class num) thì tiêu đề cũng canh phải (Design System 10)
    const first = t.tBodies[0] && t.tBodies[0].rows[0];
    if (first) [...t.querySelectorAll('thead th')].forEach((th, i) => { const td = first.cells[i]; if (td && td.classList.contains('num')) th.classList.add('num'); });
    const p = t.parentElement;
    if (t.dataset.wrapped || !p) continue;
    t.dataset.wrapped = '1';
    // Đã nằm trong khung cuộn riêng (max-height/overflow) thì chỉ cho cuộn ngang ở khung đó
    if (getComputedStyle(p).overflowY === 'auto' || getComputedStyle(p).overflow === 'auto' || p.classList.contains('box-scroll')) { p.style.overflowX = 'auto'; continue; }
    const w = el('div', '', 'tbl-wrap'); p.insertBefore(w, t); w.appendChild(t);
  }
}
prepTables();

// ---------- M5: ô tìm trên mọi bảng có data-search ----------
function filterTable(t, q) {
  for (const tr of t.tBodies[0] ? t.tBodies[0].rows : []) {
    if (tr.querySelector('.empty')) continue;
    tr.classList.toggle('hide', !!q && !tr.textContent.toLowerCase().includes(q));
  }
}
for (const t of document.querySelectorAll('table[data-search]')) {
  const inp = el('input'); inp.className = 'tsearch'; inp.placeholder = t.dataset.search; inp.type = 'search'; inp.setAttribute('aria-label', t.dataset.search);
  const host = t.parentElement.classList.contains('tbl-wrap') ? t.parentElement : t;
  host.parentElement.insertBefore(inp, host);
  inp.oninput = () => filterTable(t, inp.value.trim().toLowerCase());
  // Bảng vẽ lại (tải lại dữ liệu) thì lọc lại theo chữ đang gõ
  if (t.tBodies[0]) new MutationObserver(() => { if (inp.value) filterTable(t, inp.value.trim().toLowerCase()); }).observe(t.tBodies[0], { childList: true });
}

// ---------- Design System 8.9 + 11: nút chỉ có biểu tượng phải có aria-label (và tooltip) ----------
// ICON_LABEL và el() ở ui.ts đã gắn aria-label ngay khi tạo nút (G-48). Hàm dưới chỉ còn là lưới an toàn cho nút có sẵn trong HTML.
function a11yButtons(root) {
  for (const b of (root || document).querySelectorAll('button:not([aria-label])')) {
    const tx = (b.textContent || '').trim();
    if (/[\p{L}\p{N}]/u.test(tx)) continue;
    const name = b.title || ICON_LABEL[tx] || 'Thao tác';
    b.setAttribute('aria-label', name);
    if (!b.dataset.tip && !b.title) b.dataset.tip = name;
  }
}
let A11Y_PENDING = false;
new MutationObserver(() => {
  if (A11Y_PENDING) return; A11Y_PENDING = true;
  requestAnimationFrame(() => { A11Y_PENDING = false; a11yButtons(); prepTables(); });
}).observe(document.body, { childList: true, subtree: true });
a11yButtons();

// ---------- Design System 8.12: tab con có role tablist, phím ←/→ ----------
for (const bar of document.querySelectorAll('.subtabs')) {
  bar.setAttribute('role', 'tablist');
  const tabs = [...bar.querySelectorAll('button')];
  const sync = () => tabs.forEach((b) => { const on = b.classList.contains('on'); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  sync();
  new MutationObserver(sync).observe(bar, { attributes: true, subtree: true, attributeFilter: ['class'] });
  bar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.indexOf(document.activeElement); if (i < 0) return;
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    e.preventDefault(); n.click(); n.focus();
  });
}
for (const id of ['l-tab-list', 'l-detail', 'l-nolabel', 'l-tab-hist']) { const p = $(id); if (p) p.setAttribute('role', 'tabpanel'); }

// ---------- 1.1 Project ----------
async function loadProjects() {
  const r = await api('GET', '/api/qa/projects');
  const tb = $('pj-body'); tb.innerHTML = '';
  const list = r.projects || [];
  if (!list.length) emptyRow(tb, 6, 'Không đọc được project nào.', 'Kiểm tra máy', () => tab('health'));
  for (const p of list) {
    const tr = el('tr'); if (p.current) tr.className = 'sel';
    const n = el('td', p.title); if (isAdv()) n.appendChild(el('div', p.name, 'muted'));
    if (p.problems && p.problems.length) n.appendChild(el('div', 'Cấu hình còn lỗi: ' + p.problems.join('; '), 'c-ung-dung'));
    tr.appendChild(n);
    const st = el('td'); st.appendChild(el('span', p.current ? 'Đang mở' : (p.problems && p.problems.length ? 'Cấu hình lỗi' : 'Có trên máy'), 'st ' + (p.current ? 'st-ok' : (p.problems && p.problems.length ? 'st-err' : 'st-off')))); tr.appendChild(st);
    tr.appendChild(el('td', String(p.envs), 'num')); tr.appendChild(el('td', String(p.roles), 'num')); tr.appendChild(el('td', String(p.modules), 'num'));
    const act = el('td');
    if (!p.current && r.canSwitch) {
      const b = el('button', 'Mở project này', 's btn-sm'); b.dataset.project = p.name;
      if (p.problems && p.problems.length) { b.disabled = true; b.title = 'Sửa cấu hình project trước khi mở'; }
      b.onclick = () => openProject(p, b); act.appendChild(b);
    }
    tr.appendChild(act);
    tb.appendChild(tr);
  }
  $('pj-hint').textContent = list.length > 1
    ? 'Đổi project không làm mất gì: mỗi project giữ riêng testcase, kết quả, môi trường, tài khoản, chế độ và PIN. Lần mở Workbench sau sẽ vào project chọn gần nhất.'
    : 'Máy này mới có một project.' + (isAdv() ? ' Bấm "+ Tạo project mới" để thêm.' : '');
}
async function openProject(p, btn) {
  const ok = await confirmBox('Mở project ' + p.title + '?', 'Workbench chuyển sang project ' + p.title + '. Project đang mở không bị thay đổi; muốn quay lại thì mở lại ở trang này.', { ok: 'Mở project' });
  if (!ok) return;
  btn.disabled = true; btn.classList.add('is-loading');
  const r = await api('POST', '/api/qa/projects/switch', { name: p.name });
  if (!r.ok) { btn.disabled = false; btn.classList.remove('is-loading'); alertBox('Chưa đổi được project', r.error || 'Không đổi được'); return; }
  // Tải lại toàn trang: menu, số đếm, chế độ, môi trường đều theo project mới
  sessionStorage.setItem('wb-switched', r.project.title);
  location.hash = 'home'; location.reload();
}
if (sessionStorage.getItem('wb-switched')) { toast('ok', 'Đã mở project ' + sessionStorage.getItem('wb-switched') + '.'); sessionStorage.removeItem('wb-switched'); }
$('pj-new').onclick = () => { $('pj-form').classList.remove('hide'); $('pj-title').focus(); };
$('pj-cancel').onclick = () => { $('pj-form').classList.add('hide'); msg('pj-msg', '', ''); };
// Gợi ý mã project từ tên hiển thị (bỏ dấu, gạch ngang)
$('pj-title').oninput = () => { if ($('pj-name').dataset.touched) return; $('pj-name').value = $('pj-title').value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 31); };
$('pj-name').oninput = () => { $('pj-name').dataset.touched = '1'; };
$('pj-save').onclick = async () => {
  const body = { title: $('pj-title').value, name: $('pj-name').value, baseUrl: $('pj-url').value, loginPath: $('pj-lpath').value, userLabel: $('pj-luser').value, passLabel: $('pj-lpass').value, submitName: $('pj-lsubmit').value };
  const r = await api('POST', '/api/qa/projects', body);
  if (!r.ok) { msg('pj-msg', 'err', r.error || 'Không tạo được'); return; }
  $('pj-form').classList.add('hide');
  for (const k of ['pj-title', 'pj-name', 'pj-url', 'pj-lpath', 'pj-luser', 'pj-lpass', 'pj-lsubmit']) $(k).value = '';
  delete $('pj-name').dataset.touched;
  msg('pj-msg', 'ok', 'Đã tạo project ' + body.title + '. Bấm "Mở project này" ở dòng của nó để bắt đầu thiết lập.');
  await loadProjects(); loadHist('project');
};

// ---------- 1.2 Module & Submodule ----------
let MD = null, MDFORM = null;
async function loadModules() {
  const [m, u] = await Promise.all([api('GET', '/api/qa/modules'), api('GET', '/api/qa/units')]);
  MD = { cfg: m.cfg || { modules: [] }, units: u.units || [] };
  const tb = $('md-body'); tb.innerHTML = '';
  const byKey = Object.fromEntries(MD.units.map((x) => [x.key, x]));
  const adv = isAdv();
  if (!MD.cfg.modules.length) emptyRow(tb, 4, 'Chưa có module nào.', adv ? '+ Thêm module đầu tiên' : null, () => openMdForm('add'));
  MD.cfg.modules.forEach((mod, mi) => {
    const subs = mod.submodules || [];
    const units = subs.length ? subs.map((s) => byKey[mod.id + '.' + s.id]).filter(Boolean) : [byKey[mod.id]].filter(Boolean);
    const cases = units.reduce((a, x) => a + (x.cases || 0), 0);
    const screens = subs.length ? subs.reduce((a, s) => a + (s.screens || []).length, 0) : (mod.screens || []).length;
    const tr = el('tr', '', 'mod');
    tr.appendChild(el('td', mod.name)); tr.appendChild(el('td', cases + ' testcase')); tr.appendChild(el('td', String(screens)));
    tr.appendChild(actionsCell(mod.id, mod.name, mi, MD.cfg.modules.length, !subs.length, true));
    tb.appendChild(tr);
    subs.forEach((s, si) => {
      const x = byKey[mod.id + '.' + s.id];
      const r2 = el('tr');
      r2.appendChild(el('td', '\u2003› ' + s.name)); r2.appendChild(el('td', (x ? x.cases : 0) + ' testcase')); r2.appendChild(el('td', String((s.screens || []).length)));
      r2.appendChild(actionsCell(mod.id + '.' + s.id, s.name, si, subs.length, subs.length > 1, false));
      tb.appendChild(r2);
    });
  });
  if (m.findings && m.findings.length) msg('md-msg', 'err', 'Cấu hình module đang có lỗi:\n' + m.findings.map((f) => '• ' + f.message).join('\n'));
}
function actionsCell(key, name, i, n, canRemove, isModule) {
  const td = el('td', '', 'adv-only');
  const mk = (t, fn, cls, label) => { const b = label ? iconButton(t, label, cls || 's') : el('button', t, cls || 's'); b.style.padding = '3px 8px'; b.style.marginRight = '4px'; b.onclick = (e) => { e.stopPropagation(); fn(); }; td.appendChild(b); return b; };
  const up = mk('↑', () => mdOp({ op: 'move', key, dir: -1 }), 's', 'Lên một bậc'); up.disabled = i === 0;
  const dn = mk('↓', () => mdOp({ op: 'move', key, dir: 1 }), 's', 'Xuống một bậc'); dn.disabled = i === n - 1;
  mk('Đổi tên', () => openMdForm('rename', key, name));
  if (isModule) mk('+ Submodule', () => openMdForm('add-sub', key, name));
  if (canRemove) mk('Xóa', () => mdOp({ op: 'remove', key }), 'd');
  return td;
}
function openMdForm(op, key, name) {
  MDFORM = { op, key };
  $('md-form').classList.remove('hide'); msg('md-fmsg');
  $('md-ftitle').textContent = op === 'add' ? 'Thêm module' : op === 'add-sub' ? 'Thêm submodule vào ' + name : 'Đổi tên "' + name + '"';
  $('md-lname').textContent = op === 'add-sub' ? 'Tên submodule' : op === 'rename' ? 'Tên mới' : 'Tên module';
  $('md-subbox').classList.toggle('hide', op !== 'add');
  $('md-name').value = op === 'rename' ? name : ''; $('md-sub').value = '';
  $('md-name').focus();
}
async function mdOp(body) {
  const r = await api('POST', '/api/qa/modules', body);
  msg('md-msg', r.ok ? 'ok' : 'err', r.ok ? (r.message || 'Đã lưu') : (r.error || 'Không làm được'));
  if (r.ok) { await loadModules(); loadHist('modules'); loadBadges(); }
  return r;
}
$('md-addmod').onclick = () => openMdForm('add');
$('md-cancel').onclick = () => { $('md-form').classList.add('hide'); MDFORM = null; };
$('md-save').onclick = async () => {
  if (!MDFORM) return;
  const n = $('md-name').value;
  const body = MDFORM.op === 'add' ? { op: 'add', name: n, firstSub: $('md-sub').value }
    : MDFORM.op === 'add-sub' ? { op: 'add-sub', module: MDFORM.key, name: n }
    : { op: 'rename', key: MDFORM.key, name: n };
  const r = await api('POST', '/api/qa/modules', body);
  if (!r.ok) return msg('md-fmsg', 'err', r.error || 'Không lưu được');
  $('md-form').classList.add('hide'); MDFORM = null;
  msg('md-msg', 'ok', r.message || 'Đã lưu');
  await loadModules(); loadHist('modules'); loadBadges();
};

// ---------- 1.4 Môi trường & tài khoản ----------
const SESSION_LABEL = { 'chua-co': ['Chưa đăng nhập', 'st-err'], cu: ['Phiên cũ (quá 1 ngày)', 'st-warn'], 'con-moi': ['Còn mới', 'st-ok'] };
async function loadEnvPage() { await loadSessions(); loadEnvForm(); }
async function loadSessions() {
  const r = await api('GET', '/api/qa/env/sessions');
  const s = $('e-env'); s.innerHTML = '';
  for (const e of r.envs || []) { const o = el('option', e.label); o.value = e.id; s.appendChild(o); }
  s.value = r.env;
  const tb = $('e-sessions'); tb.innerHTML = '';
  if (!(r.roles || []).length) emptyRow(tb, 4, 'Project này chưa khai vai nào.');
  for (const x of r.roles || []) {
    const tr = el('tr');
    const n = el('td', x.label); if (x.required) n.appendChild(el('span', 'bắt buộc', 'pill')); tr.appendChild(n);
    tr.appendChild(el('td', x.hasAccount ? 'Đã điền' : 'Chưa điền', x.hasAccount ? '' : 'muted'));
    const [t, c] = SESSION_LABEL[x.session] || [x.session, 'st-off'];
    const st = el('td'); st.appendChild(el('span', t + (x.ageHours != null && x.session !== 'chua-co' ? ' · ' + x.ageHours + ' giờ trước' : ''), 'st ' + c)); tr.appendChild(st);
    const act = el('td');
    if (x.hasAccount) {
      const b = el('button', x.session === 'chua-co' ? 'Đăng nhập và lưu phiên' : 'Đăng nhập lại', x.session === 'con-moi' ? 's' : 'b');
      b.onclick = () => loginRole(x.role, b); act.appendChild(b);
    } else {
      const b = el('button', 'Điền tài khoản', 's'); b.onclick = () => $('e-card').scrollIntoView({ behavior: 'smooth' }); act.appendChild(b);
    }
    tr.appendChild(act); tb.appendChild(tr);
  }
  const busy = r.login && r.login.status === 'running';
  if (busy) msg('e-loginmsg', 'warn', 'Đang đăng nhập vai ' + r.login.label + '…');
}
async function loginRole(role, btn) {
  btn.disabled = true;
  const r = await api('POST', '/api/qa/env/login', { role });
  if (!r.ok) { btn.disabled = false; return msg('e-loginmsg', 'err', r.error || 'Không bắt đầu đăng nhập được'); }
  for (let i = 0; i < 120; i++) {
    await new Promise((ok) => setTimeout(ok, 1500));
    const s = (await api('GET', '/api/qa/health/login')).login;
    if (!s || s.status === 'running') { msg('e-loginmsg', 'warn', 'Đang đăng nhập vai ' + (s ? s.label : '') + '…'); continue; }
    msg('e-loginmsg', s.status === 'done' ? 'ok' : 'err', s.status === 'done' ? 'Đã đăng nhập vai ' + s.label + ' và lưu phiên.' : (s.error || 'Đăng nhập không thành công'));
    break;
  }
  btn.disabled = false; loadSessions(); loadHist('env'); loadBadges();
}
$('e-env').onchange = async () => {
  const r = await api('POST', '/api/qa/env/select', { env: $('e-env').value });
  msg('e-envmsg', r.ok ? 'ok' : 'err', r.ok ? 'Đã đổi sang môi trường ' + $('e-env').selectedOptions[0].textContent + '. Lượt chạy, thu nhãn và Kiểm tra máy từ giờ dùng môi trường này.' : (r.error || 'Không đổi được'));
  await loadContext(); await loadEnvPage(); loadHist('env'); loadBadges();
};
$('e-refresh').onclick = loadSessions;

// Thẻ suite/run: nút ở đầu trang dẫn tới đúng chỗ
if ($('u-new-top')) $('u-new-top').onclick = () => $('u-new').click();
if ($('s-new-top')) $('s-new-top').onclick = () => $('s-new').click();
if ($('r-gosuite')) $('r-gosuite').onclick = () => tab('suite');

loadContext();
loadBadges();
setInterval(loadBadges, 60000);
