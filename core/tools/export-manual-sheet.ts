/**
 * Xuất phiếu chạy tay (một file HTML) từ chính các bước đã viết trong Excel.
 *   npx tsx tools/export-manual-sheet.ts "<file.xlsx>" --tc TC-PRS-BV-013,TC-PRS-FV-001 [--out results/phieu.html]
 *   npx tsx tools/export-manual-sheet.ts "<file.xlsx>" --auto
 * Mở file HTML bằng trình duyệt: tick từng bước, chọn kết quả, ghi chú, rồi bấm "Tải kết quả (CSV)".
 * Kết quả chỉ lưu trên máy; muốn đưa vào cột Status của Excel thì QA tự điền.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { readTestCases } from '../runner/excel/reader';
import { buildRegistry } from '../runner/keywords';
import { describeStep } from '../runner/core/describe';
import { prepare } from '../runner/core/prepare';
import { projectRoot } from '../paths';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nl = (s: string) => esc(s).replace(/\n/g, '<br>');

async function main() {
  const a = process.argv.slice(2);
  const file = a.find((x) => /\.xlsx$/i.test(x));
  if (!file) {
    console.error('Cách dùng: npx tsx tools/export-manual-sheet.ts "<file.xlsx>" --tc ID1,ID2 | --auto [--out file.html]');
    process.exit(2);
  }
  const get = (k: string) => {
    const i = a.indexOf(k);
    return i >= 0 ? a[i + 1] : undefined;
  };
  const ids = (get('--tc') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const all = await readTestCases(file);
  const chosen = a.includes('--auto') ? all.filter((t) => t.auto === 'Yes') : all.filter((t) => ids.includes(t.id));
  if (!chosen.length) {
    console.error('Không có TC nào được chọn (dùng --tc <mã,mã> hoặc --auto).');
    process.exit(1);
  }
  const reg = buildRegistry();
  const cards = chosen.map((tc) => {
    const p = prepare(tc, reg);
    const rows = p.steps
      .map((s, i) => `<tr><td class="n">${i + 1}</td><td>${esc(describeStep(s))}</td><td class="c"><input type="checkbox" data-step="${i + 1}"></td></tr>`)
      .join('\n');
    return `<section class="tc" data-id="${esc(tc.id)}">
<h2>${esc(tc.id)} <small>${esc(tc.summary)}</small> <span class="badge">${esc(tc.priority || '-')}</span></h2>
${tc.precondition ? `<p class="meta"><b>Tiền điều kiện:</b><br>${nl(tc.precondition)}</p>` : ''}
${tc.inputData ? `<p class="meta"><b>Dữ liệu:</b> ${nl(tc.inputData)}</p>` : ''}
<table><thead><tr><th>#</th><th>Việc cần làm</th><th>Đã làm</th></tr></thead><tbody>
${rows || '<tr><td colspan="3">TC này chưa viết bước theo keyword.</td></tr>'}
</tbody></table>
<p class="exp"><b>Kết quả mong đợi:</b><br>${nl(tc.expected || '(chưa ghi)')}</p>
<p class="res"><label>Kết quả: <select class="result"><option value="">Chưa chạy</option><option>PASS</option><option>FAIL</option><option>Pending</option></select></label>
<label>Ghi chú / mã bug: <input class="note" type="text"></label></p>
</section>`;
  });

  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Phiếu chạy tay</title>
<style>
body{font-family:Segoe UI,Arial,sans-serif;margin:24px;color:#222;max-width:980px}
h1{font-size:20px}h2{font-size:16px;margin:0 0 6px}h2 small{font-weight:400;color:#555}
.tc{border:1px solid #ccc;border-radius:8px;padding:14px 16px;margin:16px 0;break-inside:avoid}
.badge{background:#1F4E78;color:#fff;border-radius:10px;padding:1px 8px;font-size:12px;margin-left:6px}
table{border-collapse:collapse;width:100%;margin:8px 0}th,td{border:1px solid #ddd;padding:5px 8px;text-align:left;vertical-align:top}
th{background:#f3f6fa}td.n{width:32px;color:#777}td.c{width:60px;text-align:center}
.meta,.exp{background:#fafafa;padding:6px 10px;border-radius:6px}.res label{margin-right:16px}.note{width:340px}
.bar{position:sticky;top:0;background:#fff;padding:8px 0;border-bottom:1px solid #ddd}
.tc.pass{border-color:#6aa84f}.tc.fail{border-color:#cc0000}
@media print{.bar{display:none}}
</style></head><body>
<div class="bar"><b>Phiếu chạy tay</b> · ${esc(path.basename(file))} · tạo ${stamp} · ${chosen.length} TC ·
<span id="sum"></span> <button id="csv">Tải kết quả (CSV)</button></div>
<h1>Phiếu chạy tay</h1>
${cards.join('\n')}
<script>
(function(){
  var key='manual-sheet:'+${JSON.stringify(path.basename(file))}+':'+${JSON.stringify(chosen.map((t) => t.id).join(','))};
  var state={};try{state=JSON.parse(localStorage.getItem(key)||'{}')}catch(e){}
  function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch(e){}}
  function sum(){var p=0,f=0,o=0;document.querySelectorAll('.tc').forEach(function(s){var v=s.querySelector('.result').value;s.className='tc'+(v==='PASS'?' pass':v==='FAIL'?' fail':'');if(v==='PASS')p++;else if(v==='FAIL')f++;else o++});document.getElementById('sum').textContent='PASS '+p+' · FAIL '+f+' · còn lại '+o}
  document.querySelectorAll('.tc').forEach(function(s){
    var id=s.getAttribute('data-id');var st=state[id]=state[id]||{steps:{},result:'',note:''};
    s.querySelectorAll('input[data-step]').forEach(function(c){c.checked=!!st.steps[c.getAttribute('data-step')];c.onchange=function(){st.steps[c.getAttribute('data-step')]=c.checked;save()}});
    var r=s.querySelector('.result'),n=s.querySelector('.note');r.value=st.result;n.value=st.note;
    r.onchange=function(){st.result=r.value;save();sum()};n.oninput=function(){st.note=n.value;save()};
  });
  sum();
  document.getElementById('csv').onclick=function(){
    var rows=[['TestcaseID','Kết quả','Số bước đã làm','Ghi chú']];
    document.querySelectorAll('.tc').forEach(function(s){var d=s.querySelectorAll('input[data-step]:checked').length+'/'+s.querySelectorAll('input[data-step]').length;rows.push([s.getAttribute('data-id'),s.querySelector('.result').value,d,s.querySelector('.note').value])});
    var csv='\\ufeff'+rows.map(function(r){return r.map(function(c){return '"'+String(c).replace(/"/g,'""')+'"'}).join(',')}).join('\\r\\n');
    var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='ket-qua-chay-tay.csv';a.click();
  };
})();
</script></body></html>`;

  const out = path.resolve(get('--out') ?? 'results/phieu-chay-tay.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html, 'utf8');
  console.log(`Đã tạo phiếu chạy tay cho ${chosen.length} TC: ${path.relative(projectRoot(), out)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
