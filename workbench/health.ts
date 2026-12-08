import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import dotenv from 'dotenv';
import { readRunLock, describeLock } from '../runner/run-lock';

/**
 * U.3 – trang "Kiểm tra máy": báo xanh/vàng/đỏ từng điều kiện để chạy test, kèm cách sửa bằng lời thường.
 * Không bao giờ trả giá trị mật khẩu hay tài khoản, chỉ báo có/không.
 */

export type HealthStatus = 'ok' | 'warn' | 'fail';
export interface HealthItem { id: string; label: string; status: HealthStatus; detail: string; fix?: string }

const ROOT = process.cwd();
const ROLES: { role: string; user: string; pass: string; label: string; required: boolean }[] = [
  { role: 'ops', user: 'OPS_USER', pass: 'OPS_PASS', label: 'Operation', required: true },
  { role: 'test1', user: 'TEST1_USER', pass: 'TEST1_PASS', label: 'test1 (Costing)', required: false },
  { role: 'sales', user: 'SALES_USER', pass: 'SALES_PASS', label: 'Sales', required: false },
  { role: 'pricing', user: 'PRICING_USER', pass: 'PRICING_PASS', label: 'Pricing', required: false },
  { role: 'manager', user: 'MANAGER_USER', pass: 'MANAGER_PASS', label: 'Manager', required: false },
];

function git(args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    execFile('git', args, { cwd: ROOT, timeout: 8_000, windowsHide: true }, (err, out) => resolve(err ? null : String(out).trim()));
  });
}

function ageText(ms: number): string {
  const h = Math.floor(ms / 3_600_000);
  if (h < 1) return 'dưới 1 giờ';
  if (h < 48) return `${h} giờ`;
  return `${Math.floor(h / 24)} ngày`;
}

export async function checkMachine(envName = (process.env.TEST_ENV ?? 'test').toLowerCase()): Promise<{ env: string; items: HealthItem[] }> {
  const items: HealthItem[] = [];

  // 1. Node
  const major = Number(process.versions.node.split('.')[0]);
  items.push(major >= 18
    ? { id: 'node', label: 'Node.js', status: 'ok', detail: `Phiên bản ${process.versions.node}` }
    : { id: 'node', label: 'Node.js', status: 'fail', detail: `Phiên bản ${process.versions.node} quá cũ`, fix: 'Cài Node.js bản LTS từ nodejs.org rồi bấm đúp cai-dat.bat' });

  // 2. Thư viện
  let pw: { chromium: { executablePath(): string } } | null = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    pw = require(require.resolve('@playwright/test', { paths: [ROOT] }));
    items.push({ id: 'deps', label: 'Thư viện (npm)', status: 'ok', detail: 'Đã cài' });
  } catch {
    items.push({ id: 'deps', label: 'Thư viện (npm)', status: 'fail', detail: 'Chưa cài thư viện', fix: 'Bấm đúp cai-dat.bat' });
  }

  // 3. Trình duyệt
  if (pw) {
    let exe = '';
    try { exe = pw.chromium.executablePath(); } catch { /* chưa có */ }
    items.push(exe && fs.existsSync(exe)
      ? { id: 'browser', label: 'Trình duyệt Chromium', status: 'ok', detail: 'Đã cài' }
      : { id: 'browser', label: 'Trình duyệt Chromium', status: 'fail', detail: 'Chưa có trình duyệt cho Playwright', fix: 'Bấm đúp cai-dat.bat (bước cài trình duyệt)' });
  }

  // 4. File cấu hình môi trường
  const envFile = path.join(ROOT, 'config', `.env.${envName}`);
  let vars: Record<string, string> = {};
  if (!fs.existsSync(envFile)) {
    items.push({ id: 'envfile', label: `File config/.env.${envName}`, status: 'fail', detail: 'Chưa có file', fix: `Bấm đúp cai-dat.bat để tạo từ mẫu, rồi mở config\\.env.${envName} bằng Notepad điền BASE_URL và tài khoản` });
  } else {
    vars = dotenv.parse(fs.readFileSync(envFile));
    const base = (vars.BASE_URL ?? '').trim();
    items.push(base
      ? { id: 'envfile', label: `File config/.env.${envName}`, status: 'ok', detail: `Có file, BASE_URL = ${base}` }
      : { id: 'envfile', label: `File config/.env.${envName}`, status: 'fail', detail: 'Thiếu BASE_URL', fix: `Mở config\\.env.${envName} bằng Notepad, thêm dòng BASE_URL=https://…` });
  }

  // 5. Tài khoản và phiên đăng nhập từng vai (không in giá trị)
  for (const r of ROLES) {
    const has = Boolean((vars[r.user] ?? '').trim() && (vars[r.pass] ?? '').trim());
    const auth = path.join(ROOT, '.auth', `${envName}-${r.role}.json`);
    const st = fs.existsSync(auth) ? fs.statSync(auth) : null;
    const age = st ? Date.now() - st.mtimeMs : 0;
    let status: HealthStatus = 'ok';
    let detail = has ? 'Có tài khoản' : 'Chưa có tài khoản';
    let fix: string | undefined;
    if (!has) {
      status = r.required ? 'fail' : 'warn';
      fix = `Điền ${r.user} và ${r.pass} trong config\\.env.${envName}${r.required ? '' : ' (chỉ cần khi chạy test của vai này)'}`;
    } else if (!st) {
      status = 'warn';
      detail += ', chưa đăng nhập lần nào';
      fix = 'Lần chạy đầu sẽ tự đăng nhập; hoặc chạy suite có bước setup';
    } else {
      detail += `, phiên đăng nhập lưu cách đây ${ageText(age)}`;
      if (age > 24 * 3_600_000) { status = 'warn'; fix = 'Phiên có thể đã hết hạn; lượt chạy tới sẽ đăng nhập lại ở bước setup'; }
    }
    items.push({ id: 'role-' + r.role, label: `Tài khoản ${r.label}`, status, detail, fix });
  }

  // 6. Vào được TEST
  const base = (vars.BASE_URL ?? '').trim();
  if (base) {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 8_000);
      const r = await fetch(base, { signal: ctl.signal, redirect: 'manual' });
      clearTimeout(t);
      items.push(r.status < 500
        ? { id: 'reach', label: 'Vào được môi trường test', status: 'ok', detail: `${base} trả về ${r.status}` }
        : { id: 'reach', label: 'Vào được môi trường test', status: 'fail', detail: `${base} lỗi máy chủ ${r.status}`, fix: 'Môi trường test đang lỗi, báo dev hoặc thử lại sau' });
    } catch (e) {
      items.push({ id: 'reach', label: 'Vào được môi trường test', status: 'fail', detail: `Không mở được ${base} (${(e as Error).name === 'AbortError' ? 'quá 8 giây' : (e as Error).message})`, fix: 'Kiểm tra mạng/VPN, mở thử địa chỉ này bằng trình duyệt' });
    }
  }

  // 7. Git: nhánh và thay đổi chưa lưu (chi tiết đồng bộ ở U.4)
  const branch = await git(['rev-parse', '--abbrev-ref', 'HEAD']);
  if (branch === null) {
    items.push({ id: 'git', label: 'Git', status: 'warn', detail: 'Không đọc được git trong thư mục này', fix: 'Cài Git for Windows, hoặc mở Workbench từ thư mục đã clone repo' });
  } else {
    const dirty = (await git(['status', '--porcelain']))?.split('\n').filter(Boolean).length ?? 0;
    items.push({ id: 'git', label: 'Git', status: branch === 'main' && dirty ? 'warn' : 'ok', detail: `Nhánh ${branch}, ${dirty} file thay đổi chưa đồng bộ`, fix: branch === 'main' && dirty ? 'Đang sửa trực tiếp trên main: không tự push lên main, dùng nút Đồng bộ (sắp có) để đẩy lên nhánh riêng' : undefined });
  }

  // 8. Lượt chạy đang giữ thư mục
  const lock = readRunLock();
  items.push(lock
    ? { id: 'lock', label: 'Lượt chạy đang chạy', status: 'warn', detail: describeLock(lock), fix: 'Đợi lượt này xong rồi mới chạy lượt mới' }
    : { id: 'lock', label: 'Lượt chạy đang chạy', status: 'ok', detail: 'Không có, sẵn sàng chạy' });

  return { env: envName, items };
}
