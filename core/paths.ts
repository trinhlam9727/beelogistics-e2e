import * as path from 'node:path';

/**
 * Gốc đường dẫn duy nhất của lõi (file 09, S.1.3). Mọi chỗ khác trong core/ dùng các hàm này, không gọi process.cwd() trực tiếp.
 * - projectRoot(): thư mục project đang làm việc (chứa project.json, config/, specs/, qa/, results/…).
 *   Lấy từ biến QA_PROJECT_DIR nếu có, không thì thư mục đang chạy. Đọc lại mỗi lần gọi để đổi project không cần khởi động lại.
 * - coreRoot(): thư mục của gói @qa/core (mã, công cụ, mẫu), dù gói nằm trong repo hay cài từ npm.
 * - repoRoot(): gốc repo khi lõi nằm trong repo (core/ ở gốc); chỉ dùng cho việc của repo như chuyển bố cục cũ.
 */
export function projectRoot(): string {
  return path.resolve(process.env.QA_PROJECT_DIR || process.cwd());
}
export function coreRoot(): string {
  return __dirname;
}
export function repoRoot(): string {
  return path.resolve(__dirname, '..');
}
/** Đường dẫn tuyệt đối trong project */
export const inProject = (...p: string[]) => path.join(projectRoot(), ...p);
/** Đường dẫn tuyệt đối trong lõi */
export const inCore = (...p: string[]) => path.join(coreRoot(), ...p);
