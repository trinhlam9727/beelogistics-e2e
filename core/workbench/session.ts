import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import dotenv from 'dotenv';
import { projectRoot, coreFile } from '../paths';
import { loadProject } from '../project';
import { acquireRunLock, releaseRunLock } from '../runner/run-lock';
import { getEnvName, setEnvName } from './mode';

/**
 * G-31/U.15.4 – trang 1.4 Môi trường & tài khoản: chọn môi trường, đăng nhập và lưu phiên từng vai,
 * tình trạng tài khoản và phiên từng vai. Không bao giờ trả tên đăng nhập hay mật khẩu, chỉ có/không.
 */

export interface RoleSession { role: string; label: string; required: boolean; hasAccount: boolean; session: 'chua-co' | 'con-moi' | 'cu'; ageHours: number | null }
export interface LoginJob { role: string; label: string; status: 'running' | 'done' | 'failed'; startedAt: string; endedAt?: string; error?: string }

const DAY = 24 * 3_600_000;
let job: LoginJob | null = null;

/** Danh sách môi trường của project (project.json environments; không khai thì dev/test/uat) */
export function environments(): { id: string; label: string; baseUrl?: string }[] {
  const e = loadProject().environments ?? {};
  const ids = Object.keys(e).length ? Object.keys(e) : ['dev', 'test', 'uat'];
  return ids.map((id) => ({ id, label: e[id]?.label ?? id.toUpperCase(), baseUrl: e[id]?.baseUrl }));
}

export function roleSessions(envName = getEnvName()): RoleSession[] {
  const file = path.join(projectRoot(), 'config', `.env.${envName}`);
  const vars = fs.existsSync(file) ? dotenv.parse(fs.readFileSync(file)) : {};
  return loadProject().roles.filter((r) => r.showInHealth !== false).map((r) => {
    const auth = path.join(projectRoot(), '.auth', `${envName}-${r.id}.json`);
    const st = fs.existsSync(auth) ? fs.statSync(auth) : null;
    const age = st ? Date.now() - st.mtimeMs : null;
    return {
      role: r.id, label: r.label, required: Boolean(r.required),
      hasAccount: Boolean((vars[r.userVar] ?? '').trim() && (vars[r.passVar] ?? '').trim()),
      session: age === null ? 'chua-co' : age > DAY ? 'cu' : 'con-moi',
      ageHours: age === null ? null : Math.round(age / 3_600_000),
    };
  });
}

export const loginStatus = () => job;

function defaultRunner(role: string) {
  const tsx = require.resolve('tsx/cli', { paths: [projectRoot(), __dirname] });
  return spawn(process.execPath, [tsx, coreFile('tools', 'login-role.ts'), '--role', role], { cwd: projectRoot(), env: { ...process.env, TEST_ENV: getEnvName() }, windowsHide: true });
}

/** Câu dễ hiểu cho lỗi đăng nhập (không chứa giá trị tài khoản) */
export function explainLoginError(text: string): string {
  const t = String(text ?? '');
  if (/Thiếu .*(USER|PASS)|chưa có tài khoản/i.test(t)) return 'Vai này chưa có tên đăng nhập hoặc mật khẩu: điền ở khung Tài khoản (trang 1.4) rồi bấm Lưu.';
  if (/địa chỉ web|BASE_URL/i.test(t)) return 'Môi trường chưa có địa chỉ web: Lead QA khai địa chỉ ở khung Tài khoản (ô Địa chỉ môi trường).';
  if (/Executable doesn't exist|browserType\.launch/i.test(t)) return 'Máy chưa có trình duyệt cho bộ chạy: vào trang 1.7 Kiểm tra máy để cài.';
  if (/ERR_NAME_NOT_RESOLVED|ECONNREFUSED|ERR_CONNECTION|net::/i.test(t)) return 'Không vào được môi trường test: kiểm tra mạng hoặc địa chỉ môi trường.';
  if (/Timeout|timed out/i.test(t)) return 'Trang đăng nhập không phản hồi kịp hoặc sai tên đăng nhập/mật khẩu: kiểm tra tài khoản, rồi thử lại.';
  if (/đang chạy|run\.lock|khóa/i.test(t)) return t;
  return 'Đăng nhập không thành công: ' + t.slice(0, 160);
}

export function startLogin(role: string, runner: (role: string) => ReturnType<typeof spawn> = defaultRunner, onDone?: (j: LoginJob) => void): { ok: boolean; error?: string } {
  if (job?.status === 'running') return { ok: false, error: `Đang đăng nhập vai ${job.label}, đợi xong` };
  const r = loadProject().roles.find((x) => x.id === role);
  if (!r) return { ok: false, error: 'Không có vai này trong project' };
  const s = roleSessions().find((x) => x.role === role);
  if (s && !s.hasAccount) return { ok: false, error: explainLoginError('chưa có tài khoản') };
  const lock = acquireRunLock(`Workbench đăng nhập vai ${r.label}`);
  if (!lock.ok) return { ok: false, error: lock.error };
  const cur: LoginJob = { role, label: r.label, status: 'running', startedAt: new Date().toISOString() };
  job = cur;
  let out = '';
  const child = runner(role);
  child.stdout?.on('data', (b: Buffer) => { out += String(b); });
  child.stderr?.on('data', (b: Buffer) => { out += String(b); });
  child.on('close', (code) => {
    releaseRunLock();
    cur.endedAt = new Date().toISOString();
    if (code === 0 && /\bOK\b/.test(out)) cur.status = 'done';
    else {
      cur.status = 'failed';
      const m = out.match(/LỖI: (.*)/);
      cur.error = explainLoginError(m ? m[1] : out.trim().split('\n').slice(-2).join(' '));
    }
    try { onDone?.(cur); } catch { /* ghi lịch sử hỏng không được làm hỏng đăng nhập */ }
  });
  child.on('error', (e) => { releaseRunLock(); cur.status = 'failed'; cur.endedAt = new Date().toISOString(); cur.error = explainLoginError(String(e)); try { onDone?.(cur); } catch { /* như trên */ } });
  return { ok: true };
}

/**
 * Đổi môi trường lúc Workbench đang chạy. Máy chủ đã nạp biến của file .env cũ vào tiến trình; lượt chạy con thừa hưởng
 * các biến này và dotenv không ghi đè biến đã có, nên phải gỡ biến của file cũ rồi nạp file mới, nếu không lượt chạy
 * sẽ dùng tài khoản của môi trường cũ.
 */
export function switchEnv(env: string): { ok: boolean; error?: string } {
  const read = (e: string) => { const f = path.join(projectRoot(), 'config', `.env.${e}`); return fs.existsSync(f) ? dotenv.parse(fs.readFileSync(f)) : {}; };
  const oldVars = read(getEnvName());
  const r = setEnvName(env, environments().map((e) => e.id));
  if (!r.ok) return r;
  for (const [k, v] of Object.entries(oldVars)) if (process.env[k] === v) delete process.env[k];
  for (const [k, v] of Object.entries(read(getEnvName()))) process.env[k] = v;
  return { ok: true };
}

/** S.5: đổi project thì quên kết quả đăng nhập của project cũ (đang đăng nhập thì không đổi được project) */
export const loginBusy = () => job?.status === 'running';
export function resetLoginJob(): void { if (!loginBusy()) job = null; }
