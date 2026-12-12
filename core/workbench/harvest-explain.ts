/** U.15.3: dịch lỗi của bộ thu nhãn ra câu dễ hiểu kèm cách sửa (dùng chung cho trang Màn & nhãn và lượt thu) */
export function explainHarvestError(raw: string): string {
  const m = String(raw ?? '');
  // G-31: tự đăng nhập không được (sai tài khoản/mật khẩu, thiếu tài khoản): báo đúng vai, không thử lại
  const lf = m.match(/Không đăng nhập được vai (\S+)/);
  if (lf) return `Không đăng nhập được vai ${lf[1]} để thu nhãn: kiểm tra tên đăng nhập và mật khẩu ở Kiểm tra máy → Tài khoản đăng nhập, bấm Đăng nhập và lưu phiên, rồi thu lại. Workbench không thử lại để tránh khóa tài khoản.`;
  if (/phiên|storageState|setup:auth|login|đăng nhập|401|403|not been configured/i.test(m)) return 'Phiên đăng nhập hết hạn hoặc tài khoản chưa được cấp quyền: bấm Đăng nhập và lưu phiên ở Kiểm tra máy (dòng tài khoản của vai) rồi thu lại.';
  if (/ERR_NAME_NOT_RESOLVED|ECONNREFUSED|ERR_CONNECTION|net::|ENOTFOUND|Network/i.test(m)) return 'Không vào được môi trường test: kiểm tra mạng/VPN và địa chỉ web của môi trường.';
  if (/404|not found|Timeout|timed out|waiting for/i.test(m)) return 'Màn không mở ra như mong đợi (sai đường dẫn hoặc trang tải quá lâu): kiểm tra lại đường dẫn của màn rồi thu lại.';
  if (/Executable doesn't exist|browserType\.launch|chromium/i.test(m)) return 'Máy chưa có trình duyệt cho bộ chạy: chạy lại cài đặt (cai-dat.bat) rồi thu lại.';
  if (/5\d\d|Internal Server Error|Bad Gateway|Service Unavailable/i.test(m)) return 'Môi trường test đang lỗi máy chủ: thử lại sau hoặc báo dev.';
  return m ? `Thu nhãn lỗi: ${m.slice(0, 160)}` : 'Thu nhãn lỗi không rõ lý do: xem phần Chi tiết.';
}
