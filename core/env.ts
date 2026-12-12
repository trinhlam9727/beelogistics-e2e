import dotenv from 'dotenv';
import fs from 'fs';
import { inProject } from './paths';
const ALLOWED = ['dev', 'test', 'uat'] as const;
const LANGS = ['en', 'vi'] as const;
const num = (name: string, def: number) => Number(process.env[name]) || def;
const optional = (name: string) => process.env[name] || undefined;

export type EnvName = typeof ALLOWED[number];
export type UiLang = typeof LANGS[number];

// 1. Lấy tên môi trường, mặc định 'test'
export const ENV_NAME = (process.env.TEST_ENV ?? 'test').toLowerCase() as EnvName;
if (!ALLOWED.includes(ENV_NAME)) {
  throw new Error(`TEST_ENV="${ENV_NAME}" không hợp lệ. Chỉ dùng: ${ALLOWED.join(', ')}`);
}

// 2. Nạp file config/.env.<tên>
const file = inProject(`config/.env.${ENV_NAME}`);
if (fs.existsSync(file)) dotenv.config({ path: file, quiet: true });
// Trên CI không có file → biến đã được truyền từ Secrets

// 3. Hàm lấy biến bắt buộc / tuỳ chọn
function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Thiếu biến ${name} cho môi trường "${ENV_NAME}" (kiểm tra ${file} hoặc Secrets trên CI)`);
  return v;
}

// 4. Ngôn ngữ giao diện cố định (Constitution #13), mặc định English
const UI_LANG = (process.env.UI_LANG ?? 'en').toLowerCase() as UiLang;
if (!LANGS.includes(UI_LANG)) {
  throw new Error(`UI_LANG="${UI_LANG}" không hợp lệ. Chỉ dùng: ${LANGS.join(', ')}`);
}

// 5. Xuất ra một object duy nhất để các file khác dùng
export const env = {
  name: ENV_NAME,
  baseUrl: required('BASE_URL'),
  apiUrl: optional('API_URL'),
  uiLang: UI_LANG,
  users: {
    // Tài khoản dùng cho bộ test hiện tại (chỉ Operation)
    ops:      { user: required('OPS_USER'), password: required('OPS_PASS'), name: optional('OPS_NAME') },
    // Quản lý (người duyệt của operator01 và sale01). Tuỳ chọn: chỉ cần khi chạy project `setup-manager`
    manager:  { user: optional('MANAGER_USER'), password: optional('MANAGER_PASS'), name: optional('MANAGER_NAME') },
    // Tài khoản cũ, chỉ dùng cho TC-LOGIN-xxx
    sales:    { user: optional('SALES_USER'), password: optional('SALES_PASS'), name: optional('SALES_NAME') },
    pricing:  { user: optional('PRICING_USER'), password: optional('PRICING_PASS') },
    // test1: có quyền Costing Quotation (quotation/cost/upsert), dùng trong smoke E2E FCL
    test1:    { user: optional('TEST1_USER'), password: optional('TEST1_PASS') },
    inactive: { user: optional('INACTIVE_USER'), password: optional('INACTIVE_PASS') },
  },
  timeout: {
    short:  num('TIMEOUT_SHORT', 5_000),
    medium: num('TIMEOUT_MEDIUM', 15_000),
    long:   num('TIMEOUT_LONG', 60_000),
  },
};

/** Đường dẫn file lưu phiên đăng nhập của một vai trò. Không đưa vào Git. */
export const authFile = (role: 'ops' | 'manager' | 'sales' | 'pricing' | 'test1' = 'ops') => `.auth/${ENV_NAME}-${role}.json`;
