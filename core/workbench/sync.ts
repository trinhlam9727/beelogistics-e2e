import { execFile } from 'node:child_process';
import * as os from 'node:os';
import { projectRoot } from '../paths';

/**
 * U.4 – Đồng bộ an toàn. Nút "Đồng bộ" của Workbench:
 * 1. Lấy bản mới của main (git fetch), báo máy đang chậm bao nhiêu commit.
 * 2. Đưa thay đổi testcase/suite/plan lên một nhánh riêng `wb/<máy>-<thời điểm>`, KHÔNG BAO GIỜ đẩy thẳng main.
 * 3. Trả link tạo Pull Request để Lead QA xem rồi merge.
 * Chỉ đưa lên các thư mục dữ liệu (DATA_PATHS); code và file bí mật không bao giờ được thêm.
 */

const root = () => projectRoot();
/**
 * Thư mục/file dữ liệu người dùng Workbench được phép đồng bộ.
 * G-28: phải gồm MỌI file cấu hình mà Workbench ghi (thêm/sửa màn ghi config/harvest.json, thu nhãn ghi labels.json,
 * module ghi modules.json); thiếu thì "Đồng bộ lên" bỏ sót và thay đổi mất khi chuyển máy. Test TC-WB-G28 giữ điều này.
 * Không gồm file sinh ra (labels.harvested.json, results/) và file trên máy (.runner/, .auth/, config/.env.*).
 */
export const DATA_PATHS = ['specs', 'qa', 'scenarios', 'rules', 'flows', 'config/modules.json', 'config/labels.json', 'config/harvest.json'];
/** File (đường dẫn tính từ thư mục project, dấu /) có thuộc dữ liệu được đồng bộ không */
export const isDataPath = (f: string) => DATA_PATHS.some((p) => f === p || f.startsWith(p + '/'));
const MAIN = 'main';

function git(args: string[], timeout = 60_000, raw = false): Promise<{ ok: boolean; out: string }> {
  return new Promise((resolve) => {
    execFile('git', args, { cwd: root(), timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
      const out = String(stdout) + (err ? String(stderr || err.message) : '');
      resolve({ ok: !err, out: raw ? out : out.trim() });
    });
  });
}

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

function slug(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'may';
}

async function repoWebUrl(): Promise<string | null> {
  const r = await git(['remote', 'get-url', 'origin']);
  const m = r.ok ? r.out.match(/github\.com[:/]([^/]+)\/([^/\s]+?)(?:\.git)?$/) : null;
  return m ? `https://github.com/${m[1]}/${m[2]}` : null;
}

export interface SyncStatus {
  ok: boolean;
  error?: string;
  branch?: string;
  onMain?: boolean;
  behindMain?: number;
  aheadMain?: number;
  dataChanges: string[];
  otherChanges: string[];
  fetched?: boolean;
}

/** Trạng thái đồng bộ; fetch = true thì lấy bản mới của main trước khi so */
export async function syncStatus(fetch = true): Promise<SyncStatus> {
  const head = await git(['rev-parse', '--abbrev-ref', 'HEAD']);
  if (!head.ok) return { ok: false, error: 'Thư mục này không phải repo git (cài Git for Windows và mở Workbench từ thư mục đã clone)', dataChanges: [], otherChanges: [] };
  const fetched = fetch ? (await git(['fetch', '--quiet', 'origin', MAIN], 30_000)).ok : false;
  const counts = await git(['rev-list', '--left-right', '--count', `origin/${MAIN}...HEAD`]);
  const [behind, ahead] = counts.ok ? counts.out.split(/\s+/).map(Number) : [NaN, NaN];
  // Workbench chạy trong thư mục project (projects/<tên>/); git status trả đường dẫn tính từ gốc repo nên phải bỏ tiền tố project
  const pre = await git(['rev-parse', '--show-prefix']);
  const prefix = pre.ok ? pre.out.trim() : '';
  const st = await git(['status', '--porcelain', '-z', '--untracked-files=all'], 60_000, true);
  // -z: không trích dẫn tên file có dấu cách hay chữ có dấu; bản ghi đổi tên có thêm tên cũ ở mục kế tiếp
  const files: string[] = [];
  if (st.ok) {
    const parts = st.out.split('\0');
    for (let i = 0; i < parts.length; i++) {
      const e = parts[i];
      if (e.length < 4) continue;
      const f = e.slice(3);
      files.push(prefix && f.startsWith(prefix) ? f.slice(prefix.length) : prefix ? '/' + f : f);
      if (e[0] === 'R' || e[0] === 'C') i++;
    }
  }
  const isData = isDataPath;
  return {
    ok: true,
    branch: head.out,
    onMain: head.out === MAIN,
    behindMain: behind,
    aheadMain: ahead,
    dataChanges: files.filter(isData),
    otherChanges: files.filter((f) => !isData(f)),
    fetched,
  };
}

/**
 * Đưa thay đổi dữ liệu lên nhánh riêng. Không đụng file ngoài DATA_PATHS.
 * Đang ở main thì tạo nhánh mới; đang ở nhánh wb/ thì dùng tiếp nhánh đó.
 */
export async function syncUp(message: string, who: string): Promise<{ ok: boolean; error?: string; branch?: string; prUrl?: string; log: string[] }> {
  const log: string[] = [];
  const st = await syncStatus(true);
  if (!st.ok) return { ok: false, error: st.error, log };
  if (!st.dataChanges.length) return { ok: false, error: 'Không có thay đổi testcase, suite hay plan nào để đồng bộ', log };
  if (!st.fetched) return { ok: false, error: 'Không lấy được bản mới từ GitHub (mạng hoặc đăng nhập Git). Chưa đồng bộ gì.', log };

  let branch = st.branch!;
  if (branch === MAIN || !branch.startsWith('wb/')) {
    branch = `wb/${slug(who || os.hostname())}-${stamp()}`;
    const co = await git(['checkout', '-b', branch]);
    log.push(`Tạo nhánh riêng ${branch}`);
    if (!co.ok) return { ok: false, error: 'Không tạo được nhánh: ' + co.out, log };
  }
  if (branch === MAIN) return { ok: false, error: 'Chặn: không đẩy thẳng lên main', log };

  const add = await git(['add', '--', ...st.dataChanges]);
  if (!add.ok) return { ok: false, error: 'git add lỗi: ' + add.out, branch, log };
  const msg = (message || 'Cập nhật testcase từ Workbench').trim().slice(0, 200);
  // `-- <file>`: chỉ commit đúng các file dữ liệu, kể cả khi người dùng lỡ stage file khác
  const cm = await git(['commit', '-m', `${msg}\n\nĐồng bộ từ QA Workbench (${who || os.hostname()})`, '--', ...st.dataChanges]);
  if (!cm.ok) return { ok: false, error: 'Commit lỗi: ' + cm.out, branch, log };
  log.push(`Đã lưu ${st.dataChanges.length} file: ${st.dataChanges.join(', ')}`);

  // Gộp bản mới của main vào nhánh riêng để PR không chậm so với main; xung đột thì dừng, không ép
  const mg = await git(['merge', '--no-edit', `origin/${MAIN}`]);
  if (!mg.ok) {
    await git(['merge', '--abort']);
    return { ok: false, error: `Thay đổi của bạn trùng với thay đổi mới trên main (cùng file). Đã lưu ở nhánh ${branch} trên máy nhưng chưa đẩy lên. Nhờ Lead QA gộp giúp.`, branch, log };
  }
  if (st.behindMain) log.push(`Đã lấy ${st.behindMain} thay đổi mới của main`);

  const push = await git(['push', '-u', 'origin', `${branch}:${branch}`], 90_000);
  if (!push.ok) return { ok: false, error: 'Đẩy lên GitHub lỗi (mạng hoặc quyền): ' + push.out.split('\n').slice(-3).join(' '), branch, log };
  log.push(`Đã đẩy lên nhánh ${branch}`);
  const web = await repoWebUrl();
  return { ok: true, branch, prUrl: web ? `${web}/compare/${MAIN}...${encodeURIComponent(branch)}?expand=1` : undefined, log };
}

/** Lấy bản mới nhất của main về máy. Chỉ chạy khi không có thay đổi chưa đồng bộ. */
export async function syncDown(): Promise<{ ok: boolean; error?: string; log: string[] }> {
  const log: string[] = [];
  const st = await syncStatus(false);
  if (!st.ok) return { ok: false, error: st.error, log };
  if (st.dataChanges.length || st.otherChanges.length) {
    return { ok: false, error: 'Máy còn thay đổi chưa đồng bộ. Bấm "Đồng bộ lên" trước, hoặc nhờ Lead QA xem các file: ' + [...st.dataChanges, ...st.otherChanges].slice(0, 10).join(', '), log };
  }
  if (!st.onMain) {
    const co = await git(['checkout', MAIN]);
    if (!co.ok) return { ok: false, error: 'Không chuyển về main được: ' + co.out, log };
    log.push(`Chuyển từ ${st.branch} về main`);
  }
  const pull = await git(['pull', '--ff-only', 'origin', MAIN], 90_000);
  if (!pull.ok) return { ok: false, error: 'Lấy bản mới lỗi: ' + pull.out.split('\n').slice(-3).join(' '), log };
  log.push('Đã lấy bản mới nhất của main. Tắt và mở lại Workbench nếu có thay đổi code.');
  return { ok: true, log };
}
