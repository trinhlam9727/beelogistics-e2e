#!/usr/bin/env node
/**
 * G-32: trang giả lập màn đăng nhập FMS (chọn ENG, Username/Password, Login, Dashboard) để chạy bước setup đăng nhập
 * THẬT qua Playwright mà không cần mạng hay tài khoản TEST. CI dùng để chặn lỗi kiểu "đăng nhập kiểu mới hỏng trên máy".
 *   node tools/mock-login.js [cổng=4599]   rồi   BASE_URL=http://127.0.0.1:4599 npx playwright test --project=setup
 * Mật khẩu "wrong" bị từ chối với câu "Invalid username or password" (Q-GATE kiểm câu báo đăng nhập sai).
 */
const http = require('node:http');
const port = Number(process.argv[2]) || 4599;
const login = `<div role="combobox" tabindex="0" onclick="document.getElementById('lb').hidden=false">VIE</div>
<ul role="listbox" id="lb" hidden><li role="option">VIE</li><li role="option" onclick="document.getElementById('go').textContent='Login';document.getElementById('lb').hidden=true">ENG</li></ul>
<input placeholder="Enter username" id="u"><input placeholder="Enter password" type="password" id="p">
<button id="go" onclick="if(p.value==='wrong'){err.textContent='Invalid username or password';return}if(u.value&&p.value&&this.textContent==='Login')location.href='/dashboard'">Đăng nhập</button><p id="err" role="alert"></p>`;
const dash = '<header><span>ENG</span></header><main><h1>Dashboard</h1></main>';
http.createServer((q, s) => {
  const p = (q.url || '/').split('?')[0];
  s.setHeader('content-type', 'text/html; charset=utf-8');
  s.end(p === '/login' ? login : p === '/dashboard' ? dash : '<h1>Trang giả lập</h1>');
}).listen(port, '127.0.0.1', () => console.log(`Trang đăng nhập giả lập: http://127.0.0.1:${port}/login`));
