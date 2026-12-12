#!/usr/bin/env node
/**
 * G-30: kiểm trước khi cài/cập nhật: Workbench hoặc một lượt chạy test còn đang mở thì npm ci sẽ hỏng
 * (Windows khoá file .exe trong node_modules → EPERM, node_modules bị xoá dở).
 *   node scripts/kiem-may-ban.js            in lý do và trả mã 1 nếu máy đang bận, 0 nếu rảnh
 *   node scripts/kiem-may-ban.js --port N   cổng Workbench (mặc định 3000, hoặc biến WORKBENCH_PORT)
 * Node thuần, không cần thư viện (chạy được cả khi node_modules đang hỏng).
 */
'use strict';
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

function portOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const s = net.connect({ host, port });
    const done = (v) => { s.destroy(); resolve(v); };
    s.once('connect', () => done(true));
    s.once('error', () => done(false));
    s.setTimeout(800, () => done(false));
  });
}

/** Lượt chạy đang giữ khoá (.runner/run.lock) ở gốc repo hoặc trong projects/<tên>; khoá của tiến trình đã chết thì bỏ qua */
function activeLocks(repo) {
  const dirs = [repo];
  const pj = path.join(repo, 'projects');
  if (fs.existsSync(pj)) for (const d of fs.readdirSync(pj)) dirs.push(path.join(pj, d));
  const out = [];
  for (const d of dirs) {
    const f = path.join(d, '.runner', 'run.lock');
    if (!fs.existsSync(f)) continue;
    let pid = 0;
    let what = '';
    try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); pid = Number(j.pid) || 0; what = j.holder || ''; } catch { /* khoá hỏng: coi như còn */ }
    let alive = true;
    if (pid) { try { process.kill(pid, 0); } catch (e) { alive = e.code === 'EPERM'; } }
    if (alive) out.push({ file: path.relative(repo, f), pid, what });
  }
  return out;
}

async function checkBusy(repo, port) {
  const reasons = [];
  if (await portOpen(port)) reasons.push(`QA Workbench đang mở (cổng ${port}). Đóng cửa sổ đen "QA Workbench" trên thanh tác vụ.`);
  for (const l of activeLocks(repo)) reasons.push(`Đang có lượt chạy test${l.what ? ` (${l.what})` : ''}${l.pid ? `, tiến trình ${l.pid}` : ''}. Đợi xong hoặc dừng lượt chạy trong Workbench.`);
  return reasons;
}

module.exports = { checkBusy, activeLocks, portOpen };

if (require.main === module) {
  const i = process.argv.indexOf('--port');
  const port = Number(i > 0 ? process.argv[i + 1] : process.env.WORKBENCH_PORT || 3000);
  const repo = path.resolve(__dirname, '..');
  checkBusy(repo, port).then((r) => {
    if (!r.length) { console.log('Máy rảnh: không có Workbench hay lượt chạy test nào đang mở.'); process.exit(0); }
    console.log('MÁY ĐANG BẬN, chưa cài được:');
    for (const s of r) console.log('  - ' + s);
    console.log('Nếu đã đóng mà vẫn báo: mở Task Manager, chọn "Node.js JavaScript Runtime" > End task.');
    process.exit(1);
  });
}
