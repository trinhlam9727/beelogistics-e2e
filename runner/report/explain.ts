/**
 * U.11 (file 07 mục 7.6) – đổi lỗi Playwright/runner thành câu thường cho người làm nghiệp vụ:
 * bước nào, trên màn nào, mong đợi gì, thực tế gì, và gợi ý nguyên nhân (lỗi ứng dụng, lỗi kịch bản, lỗi môi trường).
 * Hàm thuần (không đọc file) để kiểm được bằng test đơn vị với các kiểu fail mẫu (TC-WB-R01).
 */

export type Cause = 'ung-dung' | 'kich-ban' | 'moi-truong' | 'du-lieu' | 'bug-da-biet' | 'bug-da-sua' | 'chua-ro';

export const CAUSE_LABEL: Record<Cause, string> = {
  'ung-dung': 'Nghi lỗi ứng dụng',
  'kich-ban': 'Lỗi kịch bản (testcase cần sửa)',
  'moi-truong': 'Lỗi môi trường',
  'du-lieu': 'Thiếu dữ liệu test',
  'bug-da-biet': 'Lỗi đã biết (đã có BugID)',
  'bug-da-sua': 'Lỗi đã biết nay đạt: kiểm tra bug đã sửa chưa',
  'chua-ro': 'Chưa rõ nguyên nhân',
};

export interface Failure {
  cause: Cause;
  causeLabel: string;
  /** Việc nên làm tiếp, câu thường */
  hint: string;
  /** Số thứ tự bước lỗi (từ 1); null khi lỗi xảy ra ngoài các bước (đăng nhập, mở trình duyệt) */
  stepNo: number | null;
  /** Dòng gốc trong Excel của bước lỗi */
  stepRaw: string;
  /** Bước lỗi viết thành câu */
  stepText: string;
  /** Màn đang mở lúc lỗi */
  screen: string;
  expected: string;
  actual: string;
  /** Các bước tái hiện (câu), tới bước lỗi */
  repro: string[];
}

export interface ExplainInput {
  message: string;
  /** Tên các bước (dòng gốc Excel, có thể kèm "(luồng …)") theo thứ tự chạy */
  stepTitles: string[];
  /** Vị trí bước lỗi trong stepTitles; -1 khi không có */
  failedIndex: number;
  /** Câu mô tả từng bước (cùng thứ tự stepTitles) nếu đọc được testcase */
  sentences?: string[];
  /** Testcase gắn Bug-known (dự kiến fail) */
  expectedFail?: boolean;
  /** Kết quả thật của lần chạy */
  status: 'passed' | 'failed' | 'timedOut' | 'interrupted' | 'skipped';
  /** Bước đăng nhập (project setup) */
  isSetup?: boolean;
}

const ANSI = /\u001b\[[0-9;]*m/g;
const ENV_RE = /net::ERR_|ECONNREFUSED|ECONNRESET|ENOTFOUND|EAI_AGAIN|\b50[234]\b|Service Unavailable|Bad Gateway|Network Error|account has not been configured|Your account|storageState|\.auth[\\/]|ENVIRONMENT_ERROR|browserType\.launch|Executable doesn't exist|Target page, context or browser has been closed|Thiếu biến/i;

/** Bỏ mã màu, tên lớp lỗi, nhãn loại lỗi, phần "Call log" và ngăn xếp */
export function cleanMessage(message: string): string {
  const lines = message.replace(ANSI, '').split('\n');
  const out: string[] = [];
  for (const l of lines) {
    if (/^\s*Call log:/i.test(l)) break;
    if (/^\s+at /.test(l)) continue;
    out.push(l);
  }
  return out.join('\n').replace(/^(RunnerError|Error|TimeoutError):\s*/, '').replace(/^\[[^\]]*\]\s*/, '').trim();
}

const kindLabel = (message: string) => /\[(Cần sửa TC|Chờ trả lời|Thiếu dữ liệu|Nghi bug|Hạ tầng)\]/.exec(message)?.[1];

function parts(raw: string): string[] {
  return raw.replace(/\s+\(luồng [^)]*\)\s*$/, '').split('|').map((x) => x.trim());
}

/** Màn đang mở tại bước idx: bước "Mở | màn hình | X" gần nhất phía trước (kể cả chính bước đó) */
export function screenAt(stepTitles: string[], idx: number): string {
  for (let i = Math.min(idx, stepTitles.length - 1); i >= 0; i--) {
    const [a, c, n, d] = parts(stepTitles[i]);
    if (a === 'Mở' && /màn/i.test(c ?? '') && n) return n;
    if (a === 'Mở' && /url/i.test(c ?? '')) return d || n || 'trang theo đường dẫn';
  }
  return '';
}

function expectedReceived(msg: string): { expected?: string; received?: string } {
  const e = /^\s*Expected(?: [a-z ]+)?:\s*(.*)$/im.exec(msg)?.[1]?.trim();
  const r = /^\s*Received(?: [a-z ]+)?:\s*(.*)$/im.exec(msg)?.[1]?.trim();
  return { expected: e, received: r };
}

const unquote = (s: string) => s.replace(/^"(.*)"$/s, '$1').replace(/\\"/g, '"');

/** Câu thường cho lỗi môi trường */
function envWhat(msg: string, first: string): string {
  return /account has not been configured|Your account/i.test(msg) ? 'TEST báo tài khoản chưa được cấu hình (phiên đăng nhập hỏng hoặc TEST đang lỗi)'
    : /\b50[234]\b|Service Unavailable|Bad Gateway/i.test(msg) ? 'Máy chủ TEST trả lỗi (5xx)'
      : /net::ERR_|ECONN|ENOTFOUND|EAI_AGAIN|Network Error/i.test(msg) ? 'Không kết nối được tới môi trường test'
        : /Thiếu biến/i.test(msg) ? 'Máy chưa khai địa chỉ hoặc tài khoản môi trường test'
          : /Executable doesn't exist|browserType\.launch/i.test(msg) ? 'Máy chưa cài trình duyệt cho Playwright (chạy npx playwright install chromium)'
            : first;
}

/** Giải thích một testcase fail bằng câu thường */
export function explainFailure(inp: ExplainInput): Failure {
  const raw = inp.message ?? '';
  const msg = cleanMessage(raw);
  const first = msg.split('\n').find((l) => l.trim()) ?? '';
  const idx = inp.failedIndex;
  const stepRaw = idx >= 0 ? inp.stepTitles[idx] ?? '' : '';
  const stepText = idx >= 0 ? inp.sentences?.[idx] || parts(stepRaw).filter(Boolean).join(' ') : '';
  const screen = idx >= 0 ? screenAt(inp.stepTitles, idx) : '';
  const repro = (inp.sentences?.length ? inp.sentences : inp.stepTitles.map((t) => parts(t).filter(Boolean).join(' '))).slice(0, idx >= 0 ? idx + 1 : undefined);
  const base = { stepNo: idx >= 0 ? idx + 1 : null, stepRaw, stepText, screen, repro };
  const make = (cause: Cause, hint: string, expected: string, actual: string): Failure => ({ cause, causeLabel: CAUSE_LABEL[cause], hint, expected, actual, ...base });
  const isCheck = /^Kiểm tra/.test(parts(stepRaw)[0] ?? '');
  const defaultExpected = stepText ? (isCheck ? stepText : `Làm được bước: ${stepText}`) : 'Testcase chạy hết các bước';

  // Bug-known: dự kiến fail
  if (inp.expectedFail && inp.status === 'passed') {
    return make('bug-da-sua', 'Testcase gắn Bug-known nhưng lần này đạt. Kiểm tra bug đã sửa chưa; nếu đã sửa thì bỏ "Bug-known" ở cột Note.', 'Dự kiến còn lỗi theo BugID', 'Testcase đạt hết các bước');
  }
  if (inp.expectedFail) {
    return make('bug-da-biet', 'Lỗi đã có BugID, không cần ghi bug mới.', defaultExpected, first || 'Fail như dự kiến');
  }
  if (inp.isSetup) {
    const why = ENV_RE.test(msg) ? envWhat(msg, first) : first;
    return make('moi-truong', 'Không đăng nhập được nên các testcase sau bị bỏ qua. Mở tab Kiểm tra máy: kiểm tra địa chỉ môi trường, tài khoản, mật khẩu; thử đăng nhập tay xem TEST có đang lỗi không.', 'Đăng nhập được vào môi trường test', 'Không đăng nhập được' + (why ? ': ' + why : ''));
  }
  if (ENV_RE.test(msg)) {
    const what = envWhat(msg, first);
    return make('moi-truong', 'Không phải lỗi của testcase. Thử mở TEST bằng tay; nếu TEST vẫn lỗi thì báo người quản lý môi trường rồi chạy lại sau.', defaultExpected, what);
  }

  const label = kindLabel(raw);
  if (label === 'Thiếu dữ liệu') return make('du-lieu', 'Chuẩn bị dữ liệu ở cột Precondition rồi chạy lại.', defaultExpected, first);
  if (label === 'Cần sửa TC' || label === 'Chờ trả lời') {
    return make('kich-ban', 'Bước viết chưa đúng với catalog hoặc còn chỗ cần hỏi. Mở testcase ở tab Test case, bấm Kiểm tra để xem bước nào sai.', defaultExpected, first);
  }

  // Không thấy phần tử: nếu có gợi ý tên gần giống thì nhiều khả năng nhãn trên màn đã đổi (lỗi kịch bản)
  let m = /Không thấy (\S+) '([^']+)' trên màn hình(?: trong ([^.]+?))?(?:\s*\(|\.|$)/.exec(msg);
  if (m) {
    const where = screen ? ` trên màn ${screen}` : '';
    const sugg = /Có phải: (.+?)\?/.exec(msg)?.[1];
    const actual = `Không thấy ${m[1]} "${m[2]}"${where}${m[3] ? ' (trong ' + m[3] + ')' : ''}`;
    if (sugg) return make('kich-ban', `Nhãn trên màn có thể đã đổi thành: ${sugg}. Sửa bước theo nhãn mới, hoặc nhờ Lead thu thập lại nhãn của màn này.`, `Có ${m[1]} "${m[2]}"${where}`, actual);
    return make('ung-dung', 'Màn không có phần tử này. Mở màn bằng tay để xem: nếu phần tử thật sự mất là lỗi ứng dụng; nếu nhãn đã đổi thì sửa bước hoặc thu thập lại nhãn.', `Có ${m[1]} "${m[2]}"${where}`, actual);
  }
  if ((m = /Có (\d+) (\S+) tên '([^']+)' trên màn hình/.exec(msg))) {
    return make('kich-ban', `Màn có ${m[1]} chỗ cùng tên "${m[3]}". Ghi rõ vùng ở bước (ví dụ "trong Bộ lọc").`, `Có đúng một ${m[2]} "${m[3]}"`, `Có ${m[1]} ${m[2]} cùng tên "${m[3]}"`);
  }
  if (/chưa có keyword|chưa hỗ trợ|chưa có URL trong danh mục|có tham số trong URL/.test(msg)) {
    return make('kich-ban', 'Bước dùng cách viết hoặc màn mà bộ chạy chưa hỗ trợ. Sửa bước theo mẫu trên form, hoặc nhờ người làm automation bổ sung.', defaultExpected, first);
  }

  // So sánh giá trị (expect của Playwright hoặc kiểm tra có thử lại)
  const er = expectedReceived(msg);
  if (er.received !== undefined) {
    const polled = er.expected === '""' || er.expected === "''";
    const actual = polled ? unquote(er.received) : `Màn hiện: ${unquote(er.received)}`;
    const want = er.expected ? unquote(er.expected) : '';
    const expected = polled || !want || defaultExpected.includes(want) ? defaultExpected : `${defaultExpected} (giá trị mong đợi: ${want})`;
    return make('ung-dung', 'Kết quả trên màn khác mong đợi. Xem ảnh chụp; nếu đúng là sai thì bấm "Tạo bug nháp". Nếu mong đợi trong testcase đã cũ thì sửa testcase.', expected, actual || first);
  }

  const t = /(?:Test )?[Tt]imeout (?:of )?(\d+)ms exceeded/.exec(msg);
  if (t) {
    const sec = Math.round(Number(t[1]) / 1000);
    const opening = /^Mở$/.test(parts(stepRaw)[0] ?? '');
    return make(opening ? 'moi-truong' : 'ung-dung',
      opening ? 'Màn mở quá chậm hoặc không mở được. Nếu nhiều testcase cùng lỗi này thì TEST đang chậm/lỗi; chạy lại sau.'
        : 'Màn không phản hồi trong thời gian chờ. Nếu chỉ testcase này lỗi thì nghi lỗi ứng dụng; nếu nhiều testcase cùng lỗi thì nghi môi trường.',
      defaultExpected, `Màn không phản hồi sau ${sec} giây`);
  }
  if (label === 'Nghi bug') return make('ung-dung', 'Xem ảnh chụp; nếu đúng là sai thì bấm "Tạo bug nháp".', defaultExpected, first);
  return make('chua-ro', 'Xem ảnh chụp và mở mục Log chi tiết. Nếu không rõ, nhờ người làm automation xem.', defaultExpected, first || 'Testcase dừng giữa chừng');
}
