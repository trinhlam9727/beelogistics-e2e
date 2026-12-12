import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
/**
 * Thư mục project cho unit test lõi. Phải là import đầu tiên của file test: chuyển thư mục chạy trước khi module lõi đọc cấu hình.
 *
 * G-39: test chạy trên bản chụp đóng băng `fixtures/fms-snapshot/` (chép sang thư mục tạm mỗi lần chạy), KHÔNG chạy trên dữ liệu thật
 * ở `projects/fms/`. QA thêm màn, testcase, suite trên máy rồi đồng bộ lên thì unit test không đỏ vì con số đổi.
 *
 * - `LIVE_PROJECT`: dữ liệu thật (mặc định projects/fms; đặt QA_LIVE_PROJECT_DIR để trỏ chỗ khác, test bảo vệ G-39 dùng biến này).
 *   Chỉ test kiểm TÍNH CHẤT (ví dụ project.json hợp lệ) mới được đọc thư mục này.
 * - `SNAPSHOT_PROJECT`: bản sao tạm của bản chụp, là thư mục chạy của test.
 * - QA_TEST_PROJECT (đường dẫn tương đối từ gốc repo) vẫn dùng được để chạy test trên project khác (không chép).
 */
const REPO = path.resolve(__dirname, '..', '..', '..');
export const LIVE_PROJECT = path.resolve(process.env.QA_LIVE_PROJECT_DIR || path.join(REPO, 'projects', 'fms'));
export const SNAPSHOT_SOURCE = path.join(__dirname, 'fms-snapshot');
/** Phần DỮ LIỆU của project (QA sửa hằng ngày): lấy từ bản chụp. Phần còn lại là MÃ (page object, spec, cấu hình Playwright): nối tới project thật. */
const DATA_ENTRIES = new Set(['config', 'specs', 'qa', 'flows', 'scenarios', 'rules', 'project.json', 'test-data', 'results', '.runner', '.auth', 'test-results', 'playwright-report', 'node_modules']);

/** Nối thư mục (junction: Windows không cần quyền admin), chép file */
function linkOrCopy(src: string, dst: string) {
  if (fs.statSync(src).isDirectory()) fs.symlinkSync(src, dst, 'junction');
  else fs.copyFileSync(src, dst);
}

function prepare(): string {
  if (process.env.QA_TEST_PROJECT) return path.resolve(REPO, process.env.QA_TEST_PROJECT);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-snap-'));
  fs.cpSync(SNAPSHOT_SOURCE, dir, { recursive: true });
  fs.rmSync(path.join(dir, 'README.md'), { force: true });
  // Mã của project thật (để bộ chạy Playwright --list nạp được spec) và node_modules của repo (để tìm @qa/core, @playwright/test)
  const code = path.join(REPO, 'projects', 'fms');
  for (const e of fs.readdirSync(code)) if (!DATA_ENTRIES.has(e) && !fs.existsSync(path.join(dir, e))) linkOrCopy(path.join(code, e), path.join(dir, e));
  linkOrCopy(path.join(REPO, 'node_modules'), path.join(dir, 'node_modules'));
  process.on('exit', () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* thư mục tạm, bỏ qua */ } });
  return dir;
}

export const SNAPSHOT_PROJECT = prepare();
process.chdir(SNAPSHOT_PROJECT);
// QA_PROJECT_DIR thắng thư mục chạy trong projectRoot(): bỏ đi để test không lỡ chạy trên project thật của máy
delete process.env.QA_PROJECT_DIR;
