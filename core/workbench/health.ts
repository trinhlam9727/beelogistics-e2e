import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { hasLeadPin } from './mode';
import dotenv from 'dotenv';
import { loadEnvFile } from '../env-file';
import { readRunLock, describeLock } from '../runner/run-lock';
import { projectRoot } from '../paths';
import { healthRoles, projectBaseUrl } from '../project';
import { legacyLeftovers } from '../tools/migrate-layout';
import { loginStatus } from './session';

/**
 * U.3 – trang "Kiểm tra máy": báo xanh/vàng/đỏ từng điều kiện để chạy test, kèm cách sửa bằng lời thường.
 * Không bao giờ trả giá trị mật khẩu hay tài khoản, chỉ báo có/không.
 */

export type HealthStatus = 'ok' | 'warn' | 'fail';
/** detail/fix: lời thường cho mọi người dùng. tech: chi tiết kỹ thuật (tên nhánh…), giao diện chỉ hiện ở chế độ Nâng cao (G-43). */
export interface HealthItem { id: string; label: string; status: HealthStatus; detail: string; fix?: string; tech?: string; action?: { id: string; label: string } }

const root = () => projectRoot();
/** Vai và biến tài khoản lấy từ project.json của project đang chọn (S.2.3) */
const ROLES = () => healthRoles().map((r) => ({ role: r.id, user: r.userVar, pass: r.passVar, label: r.label, required: Boolean(r.required) }));

function git(args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    execFile('git', args, { cwd: root(), timeout: 8_000, windowsHide: true }, (err, out) => resolve(err ? null : String(out).trim()));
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
    pw = require(require.resolve('@playwright/test', { paths: [root()] }));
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
  const envFile = path.join(root(), 'config', `.env.${envName}`);
  let vars: Record<string, string> = {};
  if (!fs.existsSync(envFile)) {
    items.push({ id: 'envfile', label: `Cấu hình môi trường ${envName.toUpperCase()}`, status: 'fail', detail: 'Chưa có địa chỉ và tài khoản', fix: 'Vào trang 1.4 Môi trường & tài khoản, điền địa chỉ môi trường và tài khoản rồi bấm Lưu (Workbench tự tạo cấu hình)' });
  } else {
    vars = dotenv.parse(fs.readFileSync(envFile));
    const base = (vars.BASE_URL ?? '').trim();
    const fromProject = projectBaseUrl(envName);
    items.push(base || fromProject
      ? { id: 'envfile', label: `Cấu hình môi trường ${envName.toUpperCase()}`, status: 'ok', detail: base ? `Có, địa chỉ ${base}` : `Có, địa chỉ theo cấu hình project: ${fromProject}` }
      : { id: 'envfile', label: `Cấu hình môi trường ${envName.toUpperCase()}`, status: 'fail', detail: 'Chưa có địa chỉ môi trường', fix: 'Vào trang 1.4 Môi trường & tài khoản, điền "Địa chỉ môi trường test" rồi bấm Lưu' });
  }

  // 5. Tài khoản và phiên đăng nhập từng vai (không in giá trị)
  for (const r of ROLES()) {
    const has = Boolean((vars[r.user] ?? '').trim() && (vars[r.pass] ?? '').trim());
    const auth = path.join(root(), '.auth', `${envName}-${r.role}.json`);
    const st = fs.existsSync(auth) ? fs.statSync(auth) : null;
    const age = st ? Date.now() - st.mtimeMs : 0;
    let status: HealthStatus = 'ok';
    let detail = has ? 'Có tài khoản' : 'Chưa có tài khoản';
    let fix: string | undefined;
    let action: HealthItem['action'];
    if (!has) {
      status = r.required ? 'fail' : 'warn';
      fix = `Điền tên đăng nhập và mật khẩu ${r.label} ở trang 1.4 Môi trường & tài khoản${r.required ? '' : ' (chỉ cần khi chạy test của vai này)'}`;
    } else if (!st) {
      status = 'warn';
      detail += ', chưa đăng nhập lần nào (chưa có phiên)';
      // G-31: thu nhãn cần phiên có sẵn hoặc tự đăng nhập; báo rõ thay vì "lần chạy đầu sẽ tự đăng nhập"
      fix = 'Thu nhãn màn hình và chạy test cần phiên đăng nhập: bấm "Đăng nhập và lưu phiên" (thu nhãn cũng tự đăng nhập một lần nếu chưa có phiên)';
      action = { id: 'login-' + r.role, label: 'Đăng nhập và lưu phiên' };
    } else {
      detail += `, phiên đăng nhập lưu cách đây ${ageText(age)}`;
      if (age > 24 * 3_600_000) { status = 'warn'; fix = 'Phiên có thể đã hết hạn: bấm "Đăng nhập lại" trước khi thu nhãn'; }
      // G-40: vai nào có phiên cũng có nút Đăng nhập lại, kể cả phiên còn hạn
      action = { id: 'login-' + r.role, label: 'Đăng nhập lại' };
    }
    // G-41: lần đăng nhập gần nhất của vai này hỏng (sau lần lưu phiên cuối) thì dòng vai đỏ, kèm câu lỗi dễ hiểu
    const lj = loginStatus();
    if (has && lj && lj.role === r.role && lj.status === 'failed' && (!st || Date.parse(lj.endedAt ?? lj.startedAt) > st.mtimeMs)) {
      status = 'fail';
      detail += `. Lần đăng nhập lúc ${new Date(lj.endedAt ?? lj.startedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} không thành công`;
      fix = lj.error ?? 'Đăng nhập không thành công: kiểm tra tài khoản rồi bấm Đăng nhập lại';
      action = { id: 'login-' + r.role, label: 'Đăng nhập lại' };
    }
    items.push({ id: 'role-' + r.role, label: `Tài khoản ${r.label}`, status, detail, fix, ...(action ? { action } : {}) });
  }

  // 6. Vào được TEST (BASE_URL của máy, không có thì địa chỉ trong project.json như khi chạy test)
  const base = (vars.BASE_URL ?? '').trim() || projectBaseUrl(envName);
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
    items.push({ id: 'git', label: 'Bản trên máy', status: 'warn', detail: 'Chưa đọc được bản trên máy (thư mục chưa nối với GitHub)', fix: 'Cài Git for Windows, hoặc mở Workbench từ thư mục đã clone repo' });
  } else {
    const dirty = (await git(['status', '--porcelain']))?.split('\n').filter(Boolean).length ?? 0;
    // G-43: lời thường, tên nhánh chỉ ở phần kỹ thuật (Nâng cao)
    const where = branch === 'main' || branch === 'master' ? 'Máy đang ở bản chính' : branch.startsWith('wb/') ? 'Máy đang ở bản gửi duyệt' : 'Máy đang ở bản làm riêng';
    const changes = dirty ? `, ${dirty} file đã sửa chưa gửi lên` : ', không có file nào sửa chưa gửi lên';
    items.push({ id: 'git', label: 'Bản trên máy', status: branch === 'main' && dirty ? 'warn' : 'ok', detail: where + changes, tech: `nhánh ${branch}`, fix: branch === 'main' && dirty ? 'Đang sửa thẳng trên bản chính: vào trang 1.6 Đồng bộ GitHub để gửi bản sửa cho Lead QA duyệt' : undefined });
  }

  // 7a. G-29: file kiểu cũ (trước tách lõi) còn nằm ở gốc repo
  const lo = legacyLeftovers(root());
  if (lo) {
    const names = (l: string[]) => l.map((f) => f.replace(/\\/g, '/')).join(', ');
    const what = 'mật khẩu, phiên đăng nhập, PIN, kết quả của bản trước tách lõi';
    if (lo.willMove.length) {
      items.push({ id: 'legacy', label: 'File kiểu cũ ở gốc repo', status: 'warn', detail: `Còn ${names(lo.willMove)} (${what}) ở gốc repo, Workbench đang không đọc các file này`, fix: 'Đóng cửa sổ Workbench rồi bấm đúp mo-workbench.bat: file tự chuyển vào đúng chỗ, bản cũ được sao lưu ra thư mục "-sao-luu-" cạnh repo' });
    }
    if (lo.shadowed.length) {
      items.push({ id: 'legacy-dup', label: 'File kiểu cũ bị trùng', status: 'warn', detail: `${names(lo.shadowed)} có cả ở gốc repo và trong projects/${lo.project}. Workbench chỉ dùng bản trong projects/${lo.project}`, fix: `Mở hai bản so xem bản nào đúng (thường bản ở gốc là bản cũ có mật khẩu thật). Nếu bản ở gốc đúng thì chép đè vào projects/${lo.project}, rồi xoá bản ở gốc. Không chắc thì hỏi Lead QA` });
    }
    if (!lo.willMove.length && !lo.shadowed.length) items.push({ id: 'legacy', label: 'File kiểu cũ ở gốc repo', status: 'ok', detail: 'Không còn, mọi file đã ở đúng chỗ' });
  }

  // 7b. Chặn đẩy thẳng main (G-03): máy phải bật .githooks/pre-push
  if (branch !== null) {
    const hooks = (await git(['config', '--get', 'core.hooksPath'])) ?? '';
    items.push(hooks.replace(/\\/g, '/').replace(/\/$/, '') === '.githooks'
      ? { id: 'hook', label: 'Chặn gửi thẳng lên bản chính', status: 'ok', detail: 'Đã bật: máy này không gửi thẳng được lên bản chính, mọi thay đổi phải qua Lead QA duyệt', tech: 'pre-push hook chặn main' }
      : { id: 'hook', label: 'Chặn gửi thẳng lên bản chính', status: 'warn', detail: 'Chưa bật trên máy này: thay đổi có thể đi thẳng lên bản chính mà không qua Lead QA duyệt', tech: 'git config core.hooksPath .githooks', fix: 'Bấm nút bên cạnh để bật', action: { id: 'install-hook', label: 'Bật chặn' } });
  }

  // G-09: mã PIN Lead QA (bật chế độ Nâng cao)
  items.push(hasLeadPin()
    ? { id: 'pin', label: 'Mã PIN Lead QA', status: 'ok', detail: 'Đã đặt (chỉ người có PIN bật được chế độ Nâng cao)' }
    : { id: 'pin', label: 'Mã PIN Lead QA', status: 'warn', detail: 'Chưa đặt: máy chỉ dùng được chế độ Người mới', fix: 'Lead QA đặt PIN ở trang 1.5 Chế độ & PIN', action: { id: 'set-pin', label: 'Đặt PIN' } });

  // 8. Lượt chạy đang giữ thư mục
  const lock = readRunLock();
  items.push(lock
    ? { id: 'lock', label: 'Lượt chạy đang chạy', status: 'warn', detail: describeLock(lock), fix: 'Đợi lượt này xong rồi mới chạy lượt mới' }
    : { id: 'lock', label: 'Lượt chạy đang chạy', status: 'ok', detail: 'Không có, sẵn sàng chạy' });

  return { env: envName, items };
}

/** G-03: bật chặn đẩy thẳng main cho máy này */
export async function installHook(): Promise<{ ok: boolean; error?: string }> {
  const top = (await git(['rev-parse', '--show-toplevel'])) ?? root();
  if (!fs.existsSync(path.join(top, '.githooks', 'pre-push'))) return { ok: false, error: 'Thiếu file .githooks/pre-push (lấy bản mới nhất trước)' };
  const r = await git(['config', 'core.hooksPath', '.githooks']);
  return r === null ? { ok: false, error: 'Không chạy được git config' } : { ok: true };
}

/** G-04: các ô của form tài khoản. Chỉ báo có/không, không bao giờ trả mật khẩu hay tên đăng nhập. */
export const ENV_FIELDS = () => [
  { key: 'BASE_URL', label: 'Địa chỉ môi trường test', secret: false },
  ...ROLES().flatMap((r) => [
    { key: r.user, label: `${r.label}: tên đăng nhập`, secret: false },
    { key: r.pass, label: `${r.label}: mật khẩu`, secret: true },
  ]),
];

export function envFormState(envName = (process.env.TEST_ENV ?? 'test').toLowerCase()) {
  const file = path.join(root(), 'config', `.env.${envName}`);
  const vars = fs.existsSync(file) ? dotenv.parse(fs.readFileSync(file)) : {};
  return { env: envName, exists: fs.existsSync(file), fields: ENV_FIELDS().map((f) => ({ ...f, has: Boolean((vars[f.key] ?? '').trim()), value: f.key === 'BASE_URL' ? vars.BASE_URL ?? '' : undefined })) };
}

/**
 * G-04: ghi các ô người dùng điền vào config/.env.<env>. Ô để trống thì giữ giá trị cũ; dòng khác trong file giữ nguyên.
 * Không ghi ra log, không trả lại giá trị.
 */
export function saveEnvForm(values: Record<string, unknown>, envName = (process.env.TEST_ENV ?? 'test').toLowerCase()): { ok: boolean; error?: string; changed: string[] } {
  if (!/^[a-z0-9_-]{2,20}$/.test(envName)) return { ok: false, error: 'Tên môi trường không hợp lệ', changed: [] };
  const allowed = new Set(ENV_FIELDS().map((f) => f.key));
  const updates: Record<string, string> = {};
  for (const [k, v] of Object.entries(values ?? {})) {
    if (!allowed.has(k)) continue;
    const val = String(v ?? '').trim();
    if (!val) continue;
    if (/[\r\n]/.test(val)) return { ok: false, error: `Giá trị ${k} không được xuống dòng`, changed: [] };
    if (k === 'BASE_URL' && !/^https?:\/\/\S+$/i.test(val)) return { ok: false, error: 'Địa chỉ môi trường phải bắt đầu bằng http:// hoặc https://', changed: [] };
    updates[k] = val;
  }
  if (!Object.keys(updates).length) return { ok: false, error: 'Chưa điền ô nào', changed: [] };
  const file = path.join(root(), 'config', `.env.${envName}`);
  const example = path.join(root(), 'config', '.env.example');
  let lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split(/\r?\n/) : fs.existsSync(example) ? fs.readFileSync(example, 'utf8').split(/\r?\n/) : [];
  // dotenv: trong nháy đơn giữ nguyên ký tự; có nháy đơn thì dùng nháy kép, có cả hai thì dùng dấu huyền
  const quote = (v: string) => (!/[\s#"'`=\\$]/.test(v) ? v : !v.includes("'") ? `'${v}'` : !v.includes('"') ? `"${v}"` : '`' + v + '`');
  for (const [k, v] of Object.entries(updates)) {
    const i = lines.findIndex((l) => new RegExp(`^\\s*#?\\s*${k}\\s*=`).test(l));
    if (i >= 0) lines[i] = `${k}=${quote(v)}`;
    else lines.push(`${k}=${quote(v)}`);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.join('\n').replace(/\n*$/, '\n'), 'utf8');
  // Q-GATE: Workbench và mọi tiến trình con (đăng nhập, chạy suite) dùng ngay giá trị vừa lưu
  if (envName === (process.env.TEST_ENV ?? 'test').toLowerCase()) loadEnvFile(file);
  return { ok: true, changed: Object.keys(updates) };
}
