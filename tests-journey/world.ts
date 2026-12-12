/**
 * Q-GATE: dựng "máy QA giả" trong thư mục tạm để test hành trình người dùng chạy đúng đường thật:
 *   <tmp>/remote.git          remote git giả (bare repo), thay GitHub
 *   <tmp>/may/                bản clone của QA (git thật, nhánh main, hook chặn đẩy main như máy thật)
 *   <tmp>/may/projects/<tên>  project chép từ repo (demo) hoặc dựng từ project.json (FMS + trang giả lập)
 *   <tmp>/may/node_modules    nối (junction/symlink) tới node_modules của repo, không cài lại
 * Workbench chạy bằng tiến trình thật: node tsx core/server.ts, QA_PROJECT_DIR = project trong máy giả.
 * Chạy được trên Windows và Ubuntu.
 */
import { spawn, spawnSync, execFileSync, type ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';

export const REPO = path.resolve(__dirname, '..');
const CORE = path.join(REPO, 'core');

export function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = (s.address() as net.AddressInfo).port;
      s.close(() => resolve(p));
    });
  });
}

function copyDir(from: string, to: string, skip: RegExp) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (skip.test(e.name)) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b, skip); else fs.copyFileSync(a, b);
  }
}

export interface World {
  base: string;
  remote: string;
  repo: string;
  project: string;
  name: string;
  port: number;
  url: string;
  log: string[];
  server?: ChildProcess;
  start(): Promise<void>;
  stop(): Promise<void>;
  /** G-39: chạy 1 công cụ kiểm của lõi (core/tools/<tên>.ts) trên dữ liệu của máy giả, như CI chạy sau khi QA đổi dữ liệu */
  check(tool: string, ...args: string[]): { code: number; out: string };
  /** Bản clone của Lead QA, đã khớp main mới nhất trên remote giả */
  lead(): string;
  /** Lead duyệt: gộp nhánh wb/… vào main ngay trên remote giả (như bấm Merge trên GitHub) */
  leadMerge(branch: string): void;
  cleanup(): void;
}

export interface WorldOptions {
  /** Project chép từ repo (projects/<from>) */
  from?: string;
  /** Hoặc project dựng tay: project.json + các file khác */
  files?: Record<string, string>;
  name: string;
  /** Biến môi trường ghi vào config/.env.test của project */
  env?: Record<string, string>;
  /** Đổi project.json sau khi chép (cổng web mẫu, địa chỉ môi trường) */
  patchProject?: (p: Record<string, any>) => void;
}

export async function createWorld(o: WorldOptions): Promise<World> {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'qgate-'));
  const remote = path.join(base, 'remote.git');
  const repo = path.join(base, 'may');
  git(base, 'init', '--bare', '-b', 'main', remote);
  fs.mkdirSync(repo);
  git(repo, 'init', '-b', 'main');
  git(repo, 'config', 'user.email', 'qa@example.invalid');
  git(repo, 'config', 'user.name', 'QA may gia');
  git(repo, 'config', 'core.autocrlf', process.platform === 'win32' ? 'true' : 'input');
  // Như máy thật: hook chặn đẩy main (cai-dat.bat bật core.hooksPath)
  copyDir(path.join(REPO, '.githooks'), path.join(repo, '.githooks'), /^$/);
  fs.copyFileSync(path.join(REPO, '.gitignore'), path.join(repo, '.gitignore'));
  fs.copyFileSync(path.join(REPO, '.gitattributes'), path.join(repo, '.gitattributes'));
  const project = path.join(repo, 'projects', o.name);
  if (o.from) copyDir(path.join(REPO, 'projects', o.from), project, /^(node_modules|results|test-results|playwright-report|\.auth|\.runner|\.env\.[a-z]+)$/);
  for (const [f, body] of Object.entries(o.files ?? {})) {
    fs.mkdirSync(path.dirname(path.join(project, f)), { recursive: true });
    fs.writeFileSync(path.join(project, f), body);
  }
  if (o.patchProject) {
    const pf = path.join(project, 'project.json');
    const pj = JSON.parse(fs.readFileSync(pf, 'utf8'));
    o.patchProject(pj);
    fs.writeFileSync(pf, JSON.stringify(pj, null, 2) + '\n');
  }
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'Bản đầu của máy giả');
  git(repo, 'remote', 'add', 'origin', remote);
  // Đẩy main lần đầu như Lead tạo repo, rồi mới bật hook chặn đẩy main như máy QA thật
  git(repo, 'push', '-q', 'origin', 'main');
  git(repo, 'branch', '--set-upstream-to=origin/main', 'main');
  git(repo, 'config', 'core.hooksPath', '.githooks');
  // File của máy (không lên git): tài khoản
  if (o.env) {
    fs.mkdirSync(path.join(project, 'config'), { recursive: true });
    fs.writeFileSync(path.join(project, 'config', '.env.test'), Object.entries(o.env).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
  }
  // Thư viện: nối tới node_modules của repo (junction trên Windows không cần quyền admin)
  fs.symlinkSync(path.join(REPO, 'node_modules'), path.join(repo, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  fs.appendFileSync(path.join(repo, '.git', 'info', 'exclude'), '\n/node_modules\n');

  const port = await freePort();
  const w: World = {
    base, remote, repo, project, name: o.name, port, url: `http://127.0.0.1:${port}`, log: [],
    async start() {
      const tsx = require.resolve('tsx/cli', { paths: [REPO] });
      const env = { ...process.env, PORT: String(port), QA_PROJECT_DIR: project, TEST_ENV: 'test', FORCE_COLOR: '0', CI: '' };
      for (const k of Object.keys(env)) if (/^(BASE_URL|DEMO_|OPS_|SALES_|TEST1_)/.test(k)) delete (env as Record<string, string | undefined>)[k];
      w.server = spawn(process.execPath, [tsx, path.join(CORE, 'server.ts')], { cwd: project, env, windowsHide: true });
      w.server.stdout?.on('data', (d) => w.log.push(String(d)));
      w.server.stderr?.on('data', (d) => w.log.push(String(d)));
      const until = Date.now() + 60_000;
      while (Date.now() < until) {
        try { if ((await fetch(`${w.url}/api/qa/version`)).ok) return; } catch { /* chưa lên */ }
        if (w.server.exitCode !== null) break;
        await new Promise((r) => setTimeout(r, 300));
      }
      throw new Error(`Workbench không lên được ở ${w.url}:\n${w.log.join('')}`);
    },
    async stop() {
      const s = w.server;
      if (!s || s.exitCode !== null) return;
      await new Promise<void>((r) => {
        s.once('exit', () => r());
        if (process.platform === 'win32') spawn('taskkill', ['/pid', String(s.pid), '/T', '/F'], { windowsHide: true });
        else s.kill();
        setTimeout(r, 5000);
      });
    },
    check(tool: string, ...args: string[]) {
      const tsx = require.resolve('tsx/cli', { paths: [REPO] });
      const r = spawnSync(process.execPath, [tsx, path.join(CORE, 'tools', `${tool}.ts`), ...args], {
        cwd: project, encoding: 'utf8', windowsHide: true, timeout: 180_000,
        env: { ...process.env, QA_PROJECT_DIR: project, FORCE_COLOR: '0' },
      });
      return { code: r.status ?? -1, out: `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? String(r.error) : ''}` };
    },
    lead() {
      const lead = path.join(base, 'lead');
      if (!fs.existsSync(lead)) {
        git(base, 'clone', '-q', remote, lead);
        git(lead, 'config', 'user.email', 'lead@example.invalid');
        git(lead, 'config', 'user.name', 'Lead QA');
      }
      git(lead, 'fetch', '-q', 'origin');
      git(lead, 'checkout', '-q', 'main');
      git(lead, 'reset', '-q', '--hard', 'origin/main');
      return lead;
    },
    leadMerge(branch: string) {
      const lead = w.lead();
      git(lead, 'merge', '--no-ff', '-q', '-m', `Merge ${branch}`, `origin/${branch}`);
      git(lead, 'push', '-q', 'origin', 'main');
    },
    cleanup() {
      try { fs.unlinkSync(path.join(repo, 'node_modules')); } catch { /* đã xoá */ }
      fs.rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    },
  };
  return w;
}

/** Design System 8.10 (PR 57): báo thành công là toast góc trên-phải, tự ẩn sau 3 giây (dừng khi rê chuột lên).
 *  Chờ toast xanh MỚI (chưa đọc) có chữ text, rồi đánh dấu đã đọc để bước sau không nhận nhầm toast cũ cùng chữ. */
export async function okToast(page: import('@playwright/test').Page, text: string | RegExp): Promise<string> {
  // Chỉ nhận thông báo chưa đọc: thông báo cùng chữ của bước trước (còn hiện vài giây) không được tính là của bước này
  const t = page.locator('#toasts .toast.ok:not([data-qgate-seen])', { hasText: text }).last();
  await t.waitFor({ state: 'visible', timeout: 30_000 });
  const out = (await t.innerText()).trim();
  await t.evaluate((e) => e.setAttribute('data-qgate-seen', '1')).catch(() => {});
  return out;
}
/** Design System 8.6 (PR 57): hộp xác nhận chuẩn thay confirm() của trình duyệt. Bấm nút đồng ý theo chữ. */
export async function confirmModal(page: import('@playwright/test').Page, ok: string | RegExp): Promise<void> {
  const dlg = page.locator('.modal[role=dialog]');
  await dlg.waitFor({ state: 'visible' });
  await dlg.getByRole('button', { name: ok }).click();
  await dlg.waitFor({ state: 'detached' });
}
