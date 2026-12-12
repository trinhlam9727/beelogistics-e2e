#!/usr/bin/env node
/**
 * Chuyển một máy đang chạy bản CŨ (mọi thứ ở gốc repo, trước PR 41) sang bản TÁCH LÕI (core/ + projects/fms/).
 * Viết bằng Node thuần, không cần thư viện, nên chạy được cả trên bản cũ lẫn bản mới. Xem docs/automation-plan/11-chuyen-may-tach-loi.md.
 *
 *   node scripts/chuyen-may-tach-loi.js                 CHỈ KIỂM (mặc định): in việc sẽ làm, không đổi gì trên máy
 *   node scripts/chuyen-may-tach-loi.js --chay          sao lưu → lưu thay đổi lên nhánh wb/ → lấy bản mới → áp lại thay đổi vào projects/fms
 *                                                       → npm ci → chuyển file cục bộ. Hỏi xác nhận trước khi đổi gì.
 *   node scripts/chuyen-may-tach-loi.js --quay-lai [thư mục sao lưu]   đưa máy về đúng trạng thái lúc sao lưu (bỏ trống: bản mới nhất)
 *   node scripts/chuyen-may-tach-loi.js --chuyen-nhanh <nhánh wb/ cũ> [--len origin/main]
 *                                                       (Lead/cloud) chuyển một nhánh bố cục cũ sang projects/fms trên nhánh mới
 * Tuỳ chọn: --repo <thư mục repo> (mặc định thư mục cha của scripts/), --yes (không hỏi, dùng cho test), --khong-npm, --khong-day (không push).
 *
 * Luật an toàn:
 *  - Không bao giờ đẩy lên main; mọi lần đẩy đi qua hook pre-push của repo (không dùng --no-verify).
 *  - Sao lưu trước mọi thay đổi: chép file đang sửa + file bí mật ra thư mục NGOÀI repo, giữ một nhánh sao-luu/<giờ> trỏ HEAD cũ.
 *  - Gộp bị trùng thì huỷ gộp, đưa máy về nhánh có thay đổi của người dùng, không ép.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const net = require('node:net');
const readline = require('node:readline');
const { spawnSync } = require('node:child_process');

const PROJECT = 'fms';
/** Thư mục/file dữ liệu của bố cục cũ, khi tách lõi chuyển nguyên vào projects/fms/ (file 09 mục 9) */
const OLD_DATA_ROOTS = ['specs', 'qa', 'scenarios', 'rules', 'flows', 'test-data', 'config'];
/** File ở gốc repo được phép bỏ sau khi đã sao lưu (npm install hay tự sửa) */
const DISCARDABLE = ['package-lock.json'];
const LOCAL_ITEMS = ['.auth', '.runner', 'results'];

// ---------------------------------------------------------------- tiện ích
function parseArgs(argv) {
  const a = { mode: 'kiem', yes: false, npm: true, push: true, repo: '', base: 'origin/main', target: '' };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--chay') a.mode = 'chay';
    else if (k === '--kiem') a.mode = 'kiem';
    else if (k === '--quay-lai') { a.mode = 'quay-lai'; a.target = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : ''; }
    else if (k === '--chuyen-nhanh') { a.mode = 'chuyen-nhanh'; a.target = argv[++i] || ''; }
    else if (k === '--len') a.base = argv[++i] || a.base;
    else if (k === '--repo') a.repo = argv[++i] || '';
    else if (k === '--yes') a.yes = true;
    else if (k === '--khong-npm') a.npm = false;
    else if (k === '--khong-day') a.push = false;
    else if (k === '-h' || k === '--help') a.mode = 'help';
    else throw new Error(`Không hiểu tuỳ chọn "${k}". Chạy với --help để xem cách dùng.`);
  }
  return a;
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function slug(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'may';
}

function makeGit(repo) {
  const run = (args, opts = {}) => {
    const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, ...opts });
    return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() || (r.error ? String(r.error.message) : ''), raw: r.stdout || '' };
  };
  const must = (args, what) => {
    const r = run(args);
    if (!r.ok) throw new StepError(`${what || 'git ' + args.join(' ')} lỗi: ${(r.err || r.out).split('\n').slice(-3).join(' ')}`);
    return r.out;
  };
  return { run, must };
}

class StepError extends Error {}

const log = (s = '') => console.log(s);

function npmCmd() { return process.platform === 'win32' ? 'npm.cmd' : 'npm'; }
function npxCmd() { return process.platform === 'win32' ? 'npx.cmd' : 'npx'; }

function runTool(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32', windowsHide: true });
  return r.status === 0;
}

function portOpen(port) {
  return new Promise((resolve) => {
    const s = net.connect({ host: '127.0.0.1', port });
    const done = (v) => { s.destroy(); resolve(v); };
    s.once('connect', () => done(true));
    s.once('error', () => done(false));
    s.setTimeout(800, () => done(false));
  });
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (ans) => { rl.close(); resolve(String(ans).trim()); }));
}

// ---------------------------------------------------------------- đọc trạng thái máy
/** Bố cục của thư mục làm việc: 'cu' (trước tách lõi) hoặc 'moi' */
function layoutOf(repo) {
  return fs.existsSync(path.join(repo, 'projects', PROJECT, 'project.json')) ? 'moi' : 'cu';
}

/** Đường dẫn mới của một file dữ liệu bố cục cũ; null nếu không phải dữ liệu */
function newPathOf(rel) {
  const p = rel.replace(/\\/g, '/');
  const top = p.split('/')[0];
  if (!OLD_DATA_ROOTS.includes(top)) return null;
  if (top === 'config' && /^config\/\.env\./.test(p)) return null; // file bí mật: migrate-layout lo, không vào git
  return `projects/${PROJECT}/${p}`;
}

/** git status -z: danh sách {code, file} (đổi tên lấy tên mới) */
function statusEntries(git) {
  const r = git.run(['status', '--porcelain', '-z', '--untracked-files=all']);
  if (!r.ok) throw new StepError('Thư mục này không phải repo git: ' + r.err);
  const parts = r.raw.split('\0');
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const e = parts[i];
    if (e.length < 4) continue;
    out.push({ code: e.slice(0, 2), file: e.slice(3) });
    if (e[0] === 'R' || e[0] === 'C') i++;
  }
  return out;
}

function classify(repo, git) {
  const layout = layoutOf(repo);
  const entries = statusEntries(git);
  const data = [];
  const discard = [];
  const other = [];
  for (const e of entries) {
    const f = e.file.replace(/\\/g, '/');
    if (layout === 'cu' && newPathOf(f)) data.push({ ...e, file: f, to: newPathOf(f) });
    else if (layout === 'moi' && f.startsWith(`projects/${PROJECT}/`)) data.push({ ...e, file: f, to: f });
    else if (DISCARDABLE.includes(f)) discard.push({ ...e, file: f });
    else other.push({ ...e, file: f });
  }
  const local = [];
  const cfg = path.join(repo, 'config');
  if (fs.existsSync(cfg)) for (const f of fs.readdirSync(cfg)) if (/^\.env\./.test(f) && f !== '.env.example') local.push(`config/${f}`);
  for (const d of LOCAL_ITEMS) if (fs.existsSync(path.join(repo, d))) local.push(d);
  const branch = git.run(['rev-parse', '--abbrev-ref', 'HEAD']).out;
  const head = git.run(['rev-parse', 'HEAD']).out;
  return { layout, data, discard, other, local, branch, head };
}

/** Thay đổi khác (không phải dữ liệu) chặn việc chuyển: file đã theo dõi bị sửa/xoá. File mới chưa theo dõi thì để nguyên. */
function blockingOther(st) {
  return st.other.filter((e) => e.code !== '??');
}

function describe(e) {
  const kind = e.code === '??' ? 'mới' : /D/.test(e.code) ? 'xoá' : 'sửa';
  return `${e.file} (${kind})`;
}

function labelCount(file) {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    const screens = j.screens || {};
    let n = 0;
    for (const s of Object.values(screens)) n += (s && Array.isArray(s.elements)) ? s.elements.length : 0;
    return { screens: Object.keys(screens).length, labels: n };
  } catch { return null; }
}

// ---------------------------------------------------------------- sao lưu và quay lại
function backup(repo, git, st, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const copied = [];
  const cp = (rel) => {
    const from = path.join(repo, rel);
    if (!fs.existsSync(from)) return;
    fs.cpSync(from, path.join(dir, 'files', rel), { recursive: true, force: true });
    copied.push(rel);
  };
  for (const e of [...st.data, ...st.discard, ...st.other]) cp(e.file);
  for (const l of st.local) cp(l);
  // Bản vá đầy đủ (kể cả file nhị phân như Excel) so với HEAD, phòng khi cần áp tay
  const diff = git.run(['diff', '--binary', 'HEAD']);
  fs.writeFileSync(path.join(dir, 'thay-doi.patch'), diff.raw || '', 'utf8');
  const keep = `sao-luu/${path.basename(dir).replace(/[^A-Za-z0-9._-]/g, '-')}`;
  git.must(['branch', '-f', keep, 'HEAD'], 'Tạo nhánh sao lưu');
  const info = { taoLuc: new Date().toISOString(), may: os.hostname(), repo, nhanh: st.branch, head: st.head, nhanhSaoLuu: keep, layout: st.layout, files: copied };
  fs.writeFileSync(path.join(dir, 'trang-thai.json'), JSON.stringify(info, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'DOC-TRUOC.txt'), [
    'Thư mục sao lưu trước khi chuyển máy sang bản tách lõi.',
    `Repo: ${repo}`, `Nhánh lúc đó: ${st.branch} @ ${st.head}`, `Nhánh git giữ HEAD cũ: ${keep}`,
    'files/: bản chép nguyên các file đang sửa và file bí mật (mật khẩu, phiên đăng nhập, PIN). KHÔNG gửi thư mục này cho ai.',
    'Quay lại bản cũ: bấm đúp chuyen-may-tach-loi.bat rồi chọn quay lại, hoặc chạy',
    `  node scripts/chuyen-may-tach-loi.js --quay-lai "${dir}"`, '',
  ].join('\n'), 'utf8');
  return { dir, copied, keep };
}

async function restore(repo, git, dir, opts) {
  const infoFile = path.join(dir, 'trang-thai.json');
  if (!fs.existsSync(infoFile)) throw new StepError(`Không thấy ${infoFile}. Chọn đúng thư mục sao lưu (tên có "-sao-luu-").`);
  const info = JSON.parse(fs.readFileSync(infoFile, 'utf8'));
  log(`Sẽ đưa máy về: nhánh ${info.nhanh} @ ${info.head.slice(0, 7)} (sao lưu lúc ${info.taoLuc}), chép lại ${info.files.length} mục đã sao lưu.`);
  if (!opts.yes) {
    const a = await ask('Gõ CO rồi Enter để quay lại (thay đổi làm SAU lúc sao lưu trên máy này sẽ bị ghi đè): ');
    if (a.toUpperCase() !== 'CO') { log('Đã huỷ, không đổi gì.'); return false; }
  }
  if (git.run(['rev-parse', '-q', '--verify', 'MERGE_HEAD']).ok) git.run(['merge', '--abort']);
  git.must(['checkout', '-f', info.head], 'Lấy lại bản lúc sao lưu');
  if (info.nhanh && info.nhanh !== 'HEAD') git.must(['checkout', '-B', info.nhanh, info.head], `Đưa nhánh ${info.nhanh} về bản lúc sao lưu`);
  for (const rel of info.files) {
    const from = path.join(dir, 'files', rel);
    if (fs.existsSync(from)) fs.cpSync(from, path.join(repo, rel), { recursive: true, force: true });
  }
  log(`Đã chép lại ${info.files.length} mục.`);
  if (opts.npm) {
    log('Cài lại thư viện cho bản cũ (npm ci)...');
    if (!runTool(npmCmd(), ['ci'], repo)) throw new StepError('npm ci lỗi. Chạy lại cai-dat.bat.');
  }
  log('XONG: máy đã về bản lúc sao lưu. Mở lại Workbench như trước.');
  return true;
}

// ---------------------------------------------------------------- chuyển nhánh bố cục cũ sang projects/fms
/**
 * Tạo nhánh mới từ `base` (bố cục mới) rồi gộp `source` (nhánh bố cục cũ). Git tự nhận file đã đổi chỗ;
 * file nào còn nằm ở chỗ cũ sau khi gộp thì chuyển vào projects/fms. Trùng thì huỷ, trả lý do.
 */
function portBranch(git, source, base, newBranch) {
  const mb = git.run(['merge-base', source, base]);
  if (!mb.ok) throw new StepError(`Nhánh ${source} và ${base} không có gốc chung.`);
  git.must(['checkout', '-q', '-B', newBranch, base], `Tạo nhánh ${newBranch}`);
  // directoryRenames=true: file MỚI thêm vào thư mục cũ (vd. specs/modules/x.xlsx) tự sang thư mục mới
  const m = git.run(['-c', 'merge.directoryRenames=true', '-c', 'merge.renames=true', '-c', 'diff.renameLimit=100000',
    'merge', '--no-ff', '--no-edit', '-m', `Chuyển ${source} sang bố cục projects/${PROJECT} (tách lõi)`, source]);
  if (!m.ok) {
    const conflicts = git.run(['diff', '--name-only', '--diff-filter=U']).out.split('\n').filter(Boolean);
    git.run(['merge', '--abort']);
    return { ok: false, conflicts, error: (m.out + '\n' + m.err).split('\n').filter((l) => /CONFLICT|error/i.test(l)).slice(0, 8).join('\n') };
  }
  // File còn ở chỗ cũ mà bản base không có → chuyển vào projects/fms
  const baseTop = new Set(git.run(['ls-tree', '--name-only', base]).out.split('\n').filter(Boolean));
  const tree = git.run(['ls-tree', '-r', '--name-only', 'HEAD']).out.split('\n').filter(Boolean);
  const stray = tree.filter((f) => !baseTop.has(f.split('/')[0]) && newPathOf(f));
  const other = tree.filter((f) => !baseTop.has(f.split('/')[0]) && !newPathOf(f));
  const moved = [];
  for (const f of stray) {
    const to = newPathOf(f);
    if (tree.includes(to)) {
      // Cả hai chỗ đều có: giữ bản ở chỗ mới, bản cũ không còn được ai đọc
      return { ok: false, conflicts: [f], error: `${f} có ở cả chỗ cũ và ${to}. Cần người xem tay.` };
    }
    fs.mkdirSync(path.dirname(path.join(git.repo, to)), { recursive: true });
    git.must(['mv', f, to], `Chuyển ${f}`);
    moved.push(`${f} → ${to}`);
  }
  if (moved.length) git.must(['commit', '-q', '-m', `Chuyển ${moved.length} file còn ở chỗ cũ vào projects/${PROJECT}`], 'Commit file chuyển chỗ');
  const changed = git.run(['diff', '--name-status', '-M', base, 'HEAD']).out.split('\n').filter(Boolean);
  return { ok: true, moved, other, changed };
}

// ---------------------------------------------------------------- các chế độ
function printPlan(st, behind) {
  log('================ KIỂM MÁY (chưa đổi gì) ================');
  log(`Thư mục: ${st.repo}`);
  log(`Bố cục hiện tại: ${st.layout === 'cu' ? 'CŨ (trước tách lõi)' : 'MỚI (core/ + projects/fms/)'}; nhánh ${st.branch} @ ${st.head.slice(0, 7)}`);
  if (Number.isFinite(behind)) log(`Máy chậm hơn main trên GitHub ${behind} commit.`);
  log('');
  log(`1) Nhãn/testcase/cấu hình đang sửa, chưa đồng bộ: ${st.data.length} file`);
  for (const e of st.data) log(`   - ${describe(e)}${e.to !== e.file ? `  →  ${e.to}` : ''}`);
  if (st.discard.length) log(`2) File máy tự sửa, sẽ sao lưu rồi bỏ: ${st.discard.map((e) => e.file).join(', ')}`);
  const block = blockingOther(st);
  const untracked = st.other.filter((e) => e.code === '??');
  if (block.length) {
    log(`3) CHẶN: ${block.length} file code bị sửa (không phải dữ liệu). Cần Lead QA xem trước khi chuyển:`);
    for (const e of block) log(`   - ${describe(e)}`);
  }
  if (untracked.length) log(`   File lạ chưa theo dõi (để nguyên, có sao lưu): ${untracked.map((e) => e.file).join(', ')}`);
  log(`4) File cục bộ (mật khẩu, phiên đăng nhập, PIN, kết quả) sẽ chuyển vào projects/${PROJECT}: ${st.local.length ? st.local.join(', ') : 'không có'}`);
  const lc = labelCount(path.join(st.repo, st.layout === 'cu' ? 'config/labels.json' : `projects/${PROJECT}/config/labels.json`));
  if (lc) log(`   Danh mục nhãn hiện có: ${lc.screens} màn, ${lc.labels} nhãn.`);
  if (st.layout === 'moi') {
    const lib = fs.existsSync(path.join(st.repo, 'node_modules', '@qa', 'core'));
    log(`5) Thư viện bản mới (npm ci sau khi kéo về): ${lib ? 'đã cài' : 'CHƯA cài: chạy cai-dat.bat'}`);
    const env = fs.existsSync(path.join(st.repo, 'projects', PROJECT, 'config', '.env.test'));
    log(`6) Mật khẩu TEST ở projects/${PROJECT}/config/.env.test: ${env ? 'có' : 'CHƯA CÓ'}`);
  }
  log('');
  if (st.layout === 'moi') {
    log('Máy ĐÃ ở bố cục mới. Không lấy bản mới, không commit, không đẩy gì.');
    if (st.data.length) log('Các file ở mục 1 giữ nguyên trên máy: đồng bộ bằng nút Đồng bộ trong Workbench như thường.');
    if (st.local.length) log(`Khi chạy thật (--chay): sao lưu rồi chuyển các file ở mục 4 vào projects/${PROJECT}.`);
    else log('Không còn file cục bộ nào ở chỗ cũ.');
  } else {
    log('Khi chạy thật (--chay) sẽ làm theo thứ tự:');
    log('  a. Sao lưu mọi file ở mục 1, 2, 4 ra thư mục NGOÀI repo + giữ nhánh sao-luu/<giờ>.');
    if (st.data.length) log('  b. Lưu mục 1 vào nhánh wb/<máy>-truoc-tach-loi-<giờ> và đẩy lên GitHub (không đụng main).');
    log('  c. Lấy bản mới của main; nếu có mục 1 thì áp lại vào projects/fms trên nhánh wb/<máy>-tach-loi-<giờ> và đẩy lên.');
    log('  d. npm ci, rồi chuyển file mục 4 vào projects/fms.');
  }
  if (block.length) log('\nKẾT LUẬN: CHƯA chuyển được vì có file code bị sửa (mục 3). Gửi danh sách này cho Lead QA.');
  else log('\nKẾT LUẬN: chuyển được. Đóng Workbench rồi chạy lại với lựa chọn "chạy thật".');
  return !block.length;
}

async function modeRun(repo, git, opts) {
  const st0 = classify(repo, git);
  st0.repo = repo;
  git.run(['fetch', '--quiet', 'origin', 'main']);
  const behind = Number(git.run(['rev-list', '--count', 'HEAD..origin/main']).out);
  const okToGo = printPlan(st0, behind);
  if (opts.mode === 'kiem') return okToGo ? 0 : 3;
  if (!okToGo) return 3;
  if (st0.layout === 'moi') return modeLocalOnly(repo, git, st0, opts);
  if (await portOpen(3000)) throw new StepError('Workbench đang mở (cổng 3000). Đóng cửa sổ Workbench rồi chạy lại.');
  if (!git.run(['rev-parse', '--verify', 'origin/main']).ok) throw new StepError('Không lấy được main từ GitHub (mạng hoặc đăng nhập Git). Chưa đổi gì.');
  if (!opts.yes) {
    const a = await ask('\nGõ CO rồi Enter để chạy thật (sao lưu trước, đổi máy sang bản mới): ');
    if (a.toUpperCase() !== 'CO') { log('Đã huỷ, không đổi gì.'); return 1; }
  }
  const s = stamp();
  const dir = path.join(path.dirname(repo), `${path.basename(repo)}-sao-luu-${s}`);
  const bk = backup(repo, git, st0, dir);
  log(`\n[a] Đã sao lưu ${bk.copied.length} mục vào ${dir} (nhánh ${bk.keep}).`);

  const who = slug(process.env.QA_MAY || os.hostname());
  const push = (branch) => {
    if (!opts.push) { log(`   (bỏ qua đẩy ${branch} theo --khong-day)`); return true; }
    if (branch === 'main' || !branch.startsWith('wb/')) throw new StepError(`Chặn: chỉ đẩy nhánh wb/, không đẩy ${branch}`);
    const r = git.run(['push', '-u', 'origin', `${branch}:refs/heads/${branch}`]);
    if (!r.ok) { log(`   Đẩy ${branch} lỗi: ${(r.err || r.out).split('\n').slice(-2).join(' ')}`); return false; }
    log(`   Đã đẩy ${branch} lên GitHub.`);
    return true;
  };

  let oldBranch = '';
  const dataFiles = st0.data.map((e) => e.file);
  if (dataFiles.length) {
    // [b] commit dữ liệu (bố cục hiện tại) vào nhánh wb/ riêng
    oldBranch = st0.branch.startsWith('wb/') && st0.layout === 'cu' ? st0.branch : `wb/${who}-truoc-tach-loi-${s}`;
    if (oldBranch !== st0.branch) git.must(['checkout', '-q', '-b', oldBranch], `Tạo nhánh ${oldBranch}`);
    git.must(['add', '-A', '--', ...dataFiles], 'Thêm file dữ liệu');
    git.must(['commit', '-q', '-m', `Nhãn/testcase trên máy ${who} trước khi chuyển sang bản tách lõi`, '--', ...dataFiles], 'Lưu thay đổi');
    log(`[b] Đã lưu ${dataFiles.length} file vào nhánh ${oldBranch}.`);
    if (!push(oldBranch)) log('   Thay đổi vẫn an toàn: đã lưu ở nhánh trên máy và trong thư mục sao lưu.');
  }
  for (const e of st0.discard) git.run(['checkout', '--', e.file]);

  // [c] sang bản mới
  const ff = git.run(['merge-base', '--is-ancestor', 'main', 'origin/main']).ok;
  if (dataFiles.length && st0.layout === 'cu') {
    const newBranch = `wb/${who}-tach-loi-${s}`;
    const r = portBranch(git, oldBranch, 'origin/main', newBranch);
    if (!r.ok) {
      git.run(['checkout', '-q', oldBranch]);
      git.run(['branch', '-D', newBranch]);
      log(`\nDỪNG: thay đổi của máy trùng với thay đổi mới trên main ở: ${r.conflicts.join(', ')}`);
      if (r.error) log(r.error);
      log(`Máy giữ nguyên bản cũ trên nhánh ${oldBranch} (đã có trên GitHub nếu đẩy được) và thư mục sao lưu ${dir}.`);
      log('Gửi tên nhánh này cho Lead QA để chuyển giúp (chế độ --chuyen-nhanh).');
      return 4;
    }
    log(`[c] Đã lấy bản mới và áp lại ${r.changed.length} thay đổi vào projects/${PROJECT} trên nhánh ${newBranch}.`);
    for (const c of r.changed) log(`   ${c}`);
    if (r.moved.length) log(`   Chuyển thêm: ${r.moved.join('; ')}`);
    push(newBranch);
  } else {
    if (st0.branch !== 'main') git.must(['checkout', '-q', 'main'], 'Về nhánh main');
    if (!ff) throw new StepError('Nhánh main trên máy khác main trên GitHub (không lấy thẳng được). Gửi Lead QA xem; máy đã sao lưu.');
    git.must(['merge', '--ff-only', '-q', 'origin/main'], 'Lấy bản mới của main');
    log('[c] Đã lấy bản mới nhất của main.');
  }
  if (ff && git.run(['rev-parse', '--abbrev-ref', 'HEAD']).out !== 'main') git.run(['branch', '-f', 'main', 'origin/main']);

  // [d] thư viện + file cục bộ
  if (opts.npm) {
    log('[d] Cài thư viện cho bản mới (npm ci), mất vài phút...');
    if (!runTool(npmCmd(), ['ci'], repo)) throw new StepError(`npm ci lỗi. Máy đã ở bản mới; chạy lại cai-dat.bat. Muốn quay lại: --quay-lai "${dir}"`);
    if (!runTool(npxCmd(), ['tsx', 'core/tools/migrate-layout.ts', '--to', PROJECT], repo)) throw new StepError('Chuyển file cục bộ lỗi. Chạy lại cai-dat.bat.');
  } else {
    log('[d] Bỏ qua npm ci (--khong-npm). Chuyển file cục bộ bằng bản Node thuần.');
    moveLocal(repo);
  }
  const envOk = fs.existsSync(path.join(repo, 'projects', PROJECT, 'config', '.env.test'));
  const lc = labelCount(path.join(repo, 'projects', PROJECT, 'config', 'labels.json'));
  log('\n================ XONG ================');
  log(`Nhánh hiện tại: ${git.run(['rev-parse', '--abbrev-ref', 'HEAD']).out}`);
  log(`Mật khẩu TEST ở projects/${PROJECT}/config/.env.test: ${envOk ? 'có' : 'CHƯA CÓ (chạy cai-dat.bat để tạo)'}`);
  if (lc) log(`Danh mục nhãn: ${lc.screens} màn, ${lc.labels} nhãn.`);
  log(`Sao lưu: ${dir}`);
  log('Bước tiếp: bấm đúp mo-workbench.bat, vào "Kiểm tra máy" xem các mục xanh, mở Màn & nhãn xem nhãn còn đủ.');
  return 0;
}

/** Máy đã ở bố cục mới: chỉ sao lưu rồi chuyển file cục bộ còn sót ở chỗ cũ. Không đụng git. */
async function modeLocalOnly(repo, git, st, opts) {
  if (!st.local.length) { log('Không có gì phải làm.'); return 0; }
  if (await portOpen(3000)) throw new StepError('Workbench đang mở (cổng 3000). Đóng cửa sổ Workbench rồi chạy lại.');
  if (!opts.yes) {
    const a = await ask(`\nGõ CO rồi Enter để sao lưu và chuyển ${st.local.length} mục vào projects/${PROJECT}: `);
    if (a.toUpperCase() !== 'CO') { log('Đã huỷ, không đổi gì.'); return 1; }
  }
  const dir = path.join(path.dirname(repo), `${path.basename(repo)}-sao-luu-${stamp()}`);
  const bk = backup(repo, git, { ...st, data: st.data, discard: [], other: [] }, dir);
  log(`[a] Đã sao lưu ${bk.copied.length} mục vào ${dir}.`);
  const left = moveLocal(repo);
  log(`[d] Đã chuyển file cục bộ vào projects/${PROJECT}.${left.length ? ` Giữ nguyên (chỗ mới đã có bản riêng): ${left.join(', ')}` : ''}`);
  log('XONG. Bấm đúp mo-workbench.bat, vào "Kiểm tra máy" xem các mục xanh.');
  return 0;
}

/** Bản Node thuần của core/tools/migrate-layout.ts (dùng khi không chạy npm ci, ví dụ trong test) */
function moveLocal(repo) {
  const dest = path.join(repo, 'projects', PROJECT);
  const items = [];
  const cfg = path.join(repo, 'config');
  if (fs.existsSync(cfg)) for (const f of fs.readdirSync(cfg)) if (/^\.env\./.test(f) && f !== '.env.example') items.push(path.join('config', f));
  for (const d of LOCAL_ITEMS) if (fs.existsSync(path.join(repo, d))) items.push(d);
  const kept = [];
  const move = (rel) => {
    const from = path.join(repo, rel);
    const to = path.join(dest, rel);
    if (!fs.existsSync(from)) return;
    if (fs.existsSync(to)) {
      if (fs.statSync(from).isDirectory() && fs.statSync(to).isDirectory()) {
        for (const c of fs.readdirSync(from)) move(path.join(rel, c));
        try { fs.rmdirSync(from); } catch { /* còn mục trùng */ }
      } else kept.push(rel);
      return;
    }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(from, to);
  };
  for (const i of items) move(i);
  try { if (fs.existsSync(cfg) && !fs.readdirSync(cfg).length) fs.rmdirSync(cfg); } catch { /* không sao */ }
  return kept;
}

function modePort(repo, git, opts) {
  if (!opts.target) throw new StepError('Thiếu tên nhánh: --chuyen-nhanh <nhánh wb/...>');
  git.run(['fetch', '--quiet', 'origin']);
  const src = git.run(['rev-parse', '--verify', opts.target]).ok ? opts.target : `origin/${opts.target}`;
  if (!git.run(['rev-parse', '--verify', src]).ok) throw new StepError(`Không thấy nhánh ${opts.target}`);
  const name = `${opts.target.replace(/^origin\//, '')}-projects-${PROJECT}`;
  const r = portBranch(git, src, opts.base, name);
  if (!r.ok) { log(`Trùng: ${r.conflicts.join(', ')}\n${r.error || ''}`); return 4; }
  log(`Đã tạo nhánh ${name} (từ ${opts.base} + ${src}). Thay đổi so với ${opts.base}:`);
  for (const c of r.changed) log(`  ${c}`);
  if (r.moved.length) log(`Chuyển thêm: ${r.moved.join('; ')}`);
  if (r.other.length) log(`CẢNH BÁO: còn file ngoài dữ liệu ở chỗ cũ: ${r.other.join(', ')}`);
  return 0;
}

/** Thư mục sao lưu mới nhất cạnh repo có trang-thai.json (do công cụ này tạo) */
function latestBackup(repo) {
  const parent = path.dirname(repo);
  const pre = `${path.basename(repo)}-sao-luu-`;
  const c = fs.readdirSync(parent).filter((d) => d.startsWith(pre) && fs.existsSync(path.join(parent, d, 'trang-thai.json'))).sort();
  return c.length ? path.join(parent, c[c.length - 1]) : '';
}

function findRepo(opt) {
  const cands = [opt, path.resolve(__dirname, '..'), process.cwd()].filter(Boolean);
  for (const c of cands) if (fs.existsSync(path.join(c, '.git'))) return path.resolve(c);
  throw new StepError('Không thấy repo git. Chạy file này trong thư mục beelogistics-e2e hoặc thêm --repo <thư mục>.');
}

async function main(argv) {
  const opts = parseArgs(argv);
  if (opts.mode === 'help') { log(fs.readFileSync(__filename, 'utf8').split('*/')[0]); return 0; }
  const repo = findRepo(opts.repo);
  const git = makeGit(repo);
  git.repo = repo;
  if (opts.mode === 'quay-lai') {
    const dir = opts.target ? path.resolve(opts.target) : latestBackup(repo);
    if (!dir) throw new StepError(`Không thấy thư mục sao lưu nào cạnh repo (${path.basename(repo)}-sao-luu-...).`);
    return (await restore(repo, git, dir, opts)) ? 0 : 1;
  }
  if (opts.mode === 'chuyen-nhanh') return modePort(repo, git, opts);
  return modeRun(repo, git, opts);
}

module.exports = { main, portBranch, classify, newPathOf, backup, restore, makeGit, layoutOf };

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => {
    console.error(`\nLỖI: ${e instanceof StepError ? e.message : (e && e.stack) || e}`);
    console.error('Máy không bị xoá gì. Chụp màn hình cửa sổ này gửi Lead QA.');
    process.exit(2);
  });
}
