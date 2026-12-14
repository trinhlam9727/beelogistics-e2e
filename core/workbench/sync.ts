import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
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
export const DATA_PATHS = [
  'specs', 'qa', 'scenarios', 'rules', 'flows', 'config/modules.json', 'config/labels.json', 'config/harvest.json',
  // G-44: khung của project (tạo ở trang 1.1). Thiếu project.json thì project lên GitHub không mở được trên máy khác
  'project.json', 'README.md', 'config/.env.example',
];
/**
 * G-44: file bí mật hoặc chỉ thuộc máy này. Đồng bộ lên KHÔNG BAO GIỜ gửi, kể cả khi .gitignore thiếu dòng:
 * mọi file .env, .env.<môi trường> (trừ .env.example), thư mục .auth/ (phiên đăng nhập), .runner/ (PIN, cài đặt máy).
 */
export function isSecretPath(f: string): boolean {
  const parts = f.replace(/\\/g, '/').replace(/^\/+/, '').split('/');
  const base = parts[parts.length - 1];
  if (parts.some((x) => x === '.auth' || x === '.runner')) return true;
  return /^\.env(\..+)?$/i.test(base) && base.toLowerCase() !== '.env.example';
}
/** File (đường dẫn tính từ thư mục project, dấu /) có thuộc dữ liệu được đồng bộ không */
export const isDataPath = (f: string) => !isSecretPath(f) && DATA_PATHS.some((p) => f === p || f.startsWith(p + '/'));

/** Biến chứa tài khoản hay bí mật: trong .env.example phải để trống (hoặc ghi chỗ trống dạng <...>) */
const SECRET_VAR = /(_USER|_USERNAME|_PASS|_PASSWORD|PASSWORD|SECRET|TOKEN|API_?KEY|_PIN)$/i;
/** G-44: các biến trong config/.env.example đang có giá trị thật (tài khoản, mật khẩu, khóa). Rỗng = an toàn để gửi */
export function envExampleSecrets(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(raw);
    if (!m || !SECRET_VAR.test(m[1])) continue;
    const v = m[2].replace(/\s+#.*$/, '').trim().replace(/^(['"`])(.*)\1$/, '$2').trim();
    if (v && !/^<[^>]*>$/.test(v)) out.push(m[1]);
  }
  return out;
}
/**
 * Q-GATE: file do Workbench/công cụ sinh ra trên máy (thu nhãn ghi labels.harvested.json). Không đồng bộ lên,
 * không chặn "Lấy bản mới nhất". Từ @qa/core 0.6.4 file này không còn nằm trong git (.gitignore); máy còn bản cũ
 * đang theo dõi file thì Lấy bản mới giữ nội dung trên máy rồi trả lại sau khi lấy bản mới.
 */
export const GENERATED_PATHS = ['config/labels.harvested.json'];
export const isGeneratedPath = (f: string) => GENERATED_PATHS.includes(f);
const MAIN = 'main';

/**
 * Mọi lệnh git của Đồng bộ chạy lần lượt, không chồng nhau. Q-GATE J13 đỏ trên Windows (run 49020757987): bấm "Kiểm tra lại"
 * rồi bấm ngay "Lấy bản mới nhất" làm hai lệnh `git fetch` chạy cùng lúc; lệnh sau gặp khóa của git, hỏng mà không báo,
 * máy so với main cũ nên tưởng bản gửi duyệt chưa được gộp và ở lại nhánh wb/.
 */
let gitQueue: Promise<unknown> = Promise.resolve();
function git(args: string[], timeout = 60_000, raw = false): Promise<{ ok: boolean; out: string }> {
  const run = gitQueue.then(() => gitNow(args, timeout, raw));
  gitQueue = run.catch(() => undefined);
  return run;
}
function gitNow(args: string[], timeout: number, raw: boolean): Promise<{ ok: boolean; out: string }> {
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
  /** G-37: file không phải dữ liệu chỉ khác ký tự xuống dòng (CRLF/LF): bỏ được an toàn */
  eolOnly?: string[];
  /** Q-GATE: file sinh ra trên máy đang bị sửa (không chặn lấy bản mới) */
  generated?: string[];
  /** G-44: project khác cùng thư mục projects/ có file mới/sửa trên máy (không chặn Lấy bản mới; mở project đó để Đồng bộ lên) */
  otherProjects?: { name: string; files: string[] }[];
  /** G-37: máy đang ở bản nào, bằng lời thường */
  where?: string;
  /** G-37: đang ở bản gửi duyệt wb/…: lúc gửi và đã được gộp vào main chưa */
  review?: { at?: string; merged: boolean };
  fetched?: boolean;
}

/** wb/<tên>-YYYYMMDD-HHMM → "00:03 ngày 13/12" */
export function reviewTime(branch: string): string | undefined {
  const m = branch.match(/-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})$/);
  return m ? `${m[4]}:${m[5]} ngày ${m[3]}/${m[2]}` : undefined;
}

/** Bản gửi duyệt đã nằm trong main chưa: merge thường (HEAD là tổ tiên của main) hoặc squash (nội dung các file đã gửi giống main) */
async function reviewMerged(): Promise<boolean> {
  if ((await git(['merge-base', '--is-ancestor', 'HEAD', `origin/${MAIN}`])).ok) return true;
  const base = await git(['merge-base', 'HEAD', `origin/${MAIN}`]);
  if (!base.ok) return false;
  const changed = await git(['diff', '--name-only', '-z', base.out, 'HEAD'], 60_000, true);
  const files = changed.ok ? changed.out.split('\0').filter(Boolean) : [];
  if (!files.length) return true;
  // `git diff --name-only` trả đường dẫn tính từ gốc repo; Workbench chạy trong projects/<tên>/ nên phải ghi rõ ':/' (gốc repo),
  // nếu không git hiểu đường dẫn tính từ thư mục project, không thấy khác biệt và báo nhầm "đã được gộp" ngay sau khi gửi
  return (await git(['diff', '--quiet', 'HEAD', `origin/${MAIN}`, '--', ...files.map((f) => ':/' + f)])).ok;
}

/** Câu "máy đang ở đâu" cho người dùng nghiệp vụ */
export function describeWhere(branch: string, review?: { at?: string; merged: boolean }): string {
  if (branch === MAIN) return 'Máy đang ở bản chính.';
  if (branch.startsWith('wb/')) {
    const at = review?.at ? ` lúc ${review.at}` : '';
    return review?.merged
      ? `Máy đang ở bản gửi duyệt${at}. Bản này đã được Lead QA gộp vào bản chính: bấm "Lấy bản mới nhất" để về bản chính.`
      : `Máy đang ở bản gửi duyệt${at}, chưa về bản chính (chờ Lead QA gộp). Testcase của bạn vẫn còn trên máy.`;
  }
  return 'Máy đang ở một bản riêng, không phải bản chính. Bấm "Lấy bản mới nhất" để về bản chính, hoặc nhờ người làm automation xem.';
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
  const generated = files.filter(isGeneratedPath);
  // G-44: file của project KHÁC trong cùng thư mục projects/ (ví dụ project vừa tạo ở trang 1.1) là dữ liệu của project đó:
  // không tính là "file không phải testcase bị sửa" của project đang mở, không chặn Lấy bản mới
  const parentPrefix = prefix ? '/' + prefix.replace(/[^/]+\/$/, '') : '';
  const otherProjectMap = new Map<string, string[]>();
  for (const f of files) {
    if (!parentPrefix || parentPrefix === '/' || !f.startsWith(parentPrefix)) continue;
    const rest = f.slice(parentPrefix.length);
    const name = rest.split('/')[0];
    if (!name || name === rest || name.startsWith('.')) continue;
    if (isSecretPath(rest)) continue;
    otherProjectMap.set(name, [...(otherProjectMap.get(name) ?? []), rest.slice(name.length + 1)]);
  }
  const inOtherProject = (f: string) => !!parentPrefix && f.startsWith(parentPrefix) && otherProjectMap.has(f.slice(parentPrefix.length).split('/')[0]);
  const otherChanges = files.filter((f) => !isData(f) && !isGeneratedPath(f) && !inOtherProject(f) && !isSecretPath(f));
  // G-37: file chỉ khác xuống dòng (ví dụ Git trên Windows đổi LF thành CRLF) thì không phải thay đổi thật
  const eolOnly: string[] = [];
  for (const f of otherChanges.slice(0, 50)) {
    // Đường dẫn ngoài thư mục project có dạng /<đường từ gốc repo>: dùng pathspec ':/' của git
    const spec = f.startsWith('/') ? ':/' + f.slice(1) : f;
    const tracked = (await git(['ls-files', '--error-unmatch', '--', spec])).ok;
    if (tracked && (await git(['diff', '--ignore-cr-at-eol', '--quiet', '--', spec])).ok) eolOnly.push(f);
  }
  const branch = head.out;
  const review = branch.startsWith('wb/') ? { at: reviewTime(branch), merged: await reviewMerged() } : undefined;
  return {
    ok: true,
    branch,
    onMain: branch === MAIN,
    behindMain: behind,
    aheadMain: ahead,
    dataChanges: files.filter(isData),
    otherChanges,
    eolOnly,
    generated,
    otherProjects: [...otherProjectMap].map(([name, fs]) => ({ name, files: fs })),
    where: describeWhere(branch, review),
    review,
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

  // G-44: luật chặn cuối cùng: không gửi file bí mật dù vì lý do gì nó lọt vào danh sách
  const secrets = st.dataChanges.filter(isSecretPath);
  if (secrets.length) return { ok: false, error: 'Chặn: không gửi file bí mật lên GitHub: ' + secrets.join(', '), log };
  if (st.dataChanges.includes('config/.env.example') && fs.existsSync(path.join(root(), 'config', '.env.example'))) {
    const bad = envExampleSecrets(fs.readFileSync(path.join(root(), 'config', '.env.example'), 'utf8'));
    if (bad.length) return { ok: false, error: `config/.env.example đang có giá trị thật ở ${bad.join(', ')}. File mẫu chỉ ghi tên biến, để trống giá trị (mật khẩu điền ở trang 1.4). Xóa giá trị rồi bấm Đồng bộ lên lại. Chưa gửi gì.`, log };
  }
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

/**
 * Lấy bản mới nhất của main về máy (G-37):
 * - File không phải dữ liệu chỉ khác ký tự xuống dòng: tự bỏ (nội dung y hệt), ghi rõ đã bỏ file nào.
 * - File không phải dữ liệu bị sửa thật: dừng, nói rõ file nào và cách xử lý.
 * - Còn testcase/suite chưa gửi: dừng, bảo Đồng bộ lên trước.
 * - Đang ở bản gửi duyệt wb/…: đã được gộp thì về main; chưa gộp thì ở lại (giữ thay đổi) và gộp thêm bản mới của main.
 */
export async function syncDown(): Promise<{ ok: boolean; error?: string; log: string[]; where?: string }> {
  const log: string[] = [];
  await git(['fetch', '--quiet', 'origin', MAIN], 30_000);
  let st = await syncStatus(false);
  if (!st.ok) return { ok: false, error: st.error, log };
  if (st.eolOnly?.length) {
    const paths = st.eolOnly.map((f) => (f.startsWith('/') ? ':/' + f.slice(1) : f));
    const co = await git(['checkout', '--', ...paths]);
    if (co.ok) log.push(`Đã bỏ thay đổi chỉ khác ký tự xuống dòng (nội dung không đổi) ở: ${st.eolOnly.join(', ')}`);
    st = await syncStatus(false);
  }
  if (st.dataChanges.length) {
    return { ok: false, error: `Máy còn ${st.dataChanges.length} file testcase/suite/plan chưa gửi lên (${st.dataChanges.slice(0, 5).join(', ')}${st.dataChanges.length > 5 ? '…' : ''}). Bấm "Đồng bộ lên" trước rồi mới lấy bản mới.`, log };
  }
  if (st.otherChanges.length) {
    const list = st.otherChanges.slice(0, 10).join(', ');
    return { ok: false, error: `Máy có ${st.otherChanges.length} file không phải testcase bị sửa: ${list}. Workbench không gửi lên và không tự xóa các file này. Nếu bạn không cố ý sửa: mở GitHub Desktop, bấm chuột phải từng file → "Discard changes", rồi bấm lại "Lấy bản mới nhất". Nếu có sửa thật, nhờ người làm automation xem trước.`, log };
  }
  // File sinh ra (labels.harvested.json) mà git còn theo dõi: cất nội dung, trả về bản git để pull/checkout không bị chặn, lấy xong ghi lại
  const kept: { file: string; data: Buffer }[] = [];
  for (const f of st.generated ?? []) {
    const abs = path.join(root(), f);
    if (!fs.existsSync(abs)) continue;
    const tracked = (await git(['ls-files', '--error-unmatch', '--', f])).ok;
    if (!tracked) continue;
    kept.push({ file: f, data: fs.readFileSync(abs) });
    await git(['checkout', '--', f]);
  }
  const restore = () => {
    for (const k of kept) {
      fs.mkdirSync(path.dirname(path.join(root(), k.file)), { recursive: true });
      fs.writeFileSync(path.join(root(), k.file), k.data);
    }
    if (kept.length) log.push(`Giữ nguyên nhãn đã thu trên máy: ${kept.map((k) => k.file).join(', ')}`);
  };
  try {
    return await syncDownInner(st, log);
  } finally {
    restore();
  }
}

async function syncDownInner(st: SyncStatus, log: string[]): Promise<{ ok: boolean; error?: string; log: string[]; where?: string }> {
  if (st.branch?.startsWith('wb/')) {
    if (st.review?.merged) {
      const co = await git(['checkout', MAIN]);
      if (!co.ok) return { ok: false, error: 'Không về được bản chính: ' + co.out.split('\n').slice(-2).join(' '), log };
      log.push(`Bản gửi duyệt${st.review.at ? ' lúc ' + st.review.at : ''} đã được gộp vào bản chính: đã đưa máy về bản chính.`);
    } else {
      const mg = await git(['merge', '--no-edit', `origin/${MAIN}`]);
      if (!mg.ok) {
        await git(['merge', '--abort']);
        return { ok: false, error: 'Bản mới của main trùng chỗ với thay đổi bạn đã gửi duyệt. Chờ Lead QA gộp bản gửi duyệt rồi lấy lại, hoặc nhờ Lead QA xử lý.', log };
      }
      log.push(`Bản gửi duyệt${st.review?.at ? ' lúc ' + st.review.at : ''} chưa được Lead QA gộp: máy vẫn ở bản gửi duyệt (giữ testcase của bạn) và đã lấy thêm thay đổi mới của bản chính.`);
      return { ok: true, log, where: (await syncStatus(false)).where };
    }
  } else if (!st.onMain) {
    const co = await git(['checkout', MAIN]);
    if (!co.ok) return { ok: false, error: 'Không chuyển về bản chính được: ' + co.out, log };
    log.push('Đã chuyển về bản chính.');
  }
  const pull = await git(['pull', '--ff-only', 'origin', MAIN], 90_000);
  if (!pull.ok) return { ok: false, error: 'Lấy bản mới lỗi: ' + pull.out.split('\n').slice(-3).join(' '), log };
  log.push('Đã lấy bản mới nhất của bản chính. Đóng cửa sổ Workbench và mở lại để dùng bản mới.');
  return { ok: true, log, where: (await syncStatus(false)).where };
}
