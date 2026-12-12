import dotenv from 'dotenv';
import fs from 'fs';
import { inProject } from './paths';
import { defaultRole, loadProject } from './project';
/** Môi trường hợp lệ: theo project.json (environments), không khai thì dev/test/uat */
const ALLOWED: readonly string[] = Object.keys(loadProject().environments ?? {}).length ? Object.keys(loadProject().environments!) : ['dev', 'test', 'uat'];
const LANGS = ['en', 'vi'] as const;
const num = (name: string, def: number) => Number(process.env[name]) || def;
const optional = (name: string) => process.env[name] || undefined;

export type EnvName = string;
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

/** Môi trường chưa có địa chỉ: nói rõ hai chỗ có thể khai */
function missingBaseUrl(): never {
  throw new Error(`Môi trường "${ENV_NAME}" chưa có địa chỉ web: thêm "baseUrl" cho "${ENV_NAME}" trong project.json (mục environments) hoặc đặt BASE_URL trong ${file}`);
}

// 4. Ngôn ngữ giao diện cố định (Constitution #13), mặc định English
const UI_LANG = (process.env.UI_LANG ?? 'en').toLowerCase() as UiLang;
if (!LANGS.includes(UI_LANG)) {
  throw new Error(`UI_LANG="${UI_LANG}" không hợp lệ. Chỉ dùng: ${LANGS.join(', ')}`);
}

// 5. Xuất ra một object duy nhất để các file khác dùng
export const env = {
  name: ENV_NAME,
  baseUrl: process.env.BASE_URL || loadProject().environments?.[ENV_NAME]?.baseUrl || missingBaseUrl(),
  apiUrl: optional('API_URL'),
  uiLang: UI_LANG,
  /** Tài khoản theo vai khai ở project.json; vai bắt buộc mà thiếu biến thì báo lỗi, vai tuỳ chọn thiếu thì để trống */
  users: Object.fromEntries(loadProject().roles.map((r) => [r.id, {
    user: r.required ? required(r.userVar) : optional(r.userVar) ?? '',
    password: r.required ? required(r.passVar) : optional(r.passVar) ?? '',
    name: r.nameVar ? optional(r.nameVar) : undefined,
  }])) as Record<string, { user: string; password: string; name?: string }>,
  timeout: {
    short:  num('TIMEOUT_SHORT', 5_000),
    medium: num('TIMEOUT_MEDIUM', 15_000),
    long:   num('TIMEOUT_LONG', 60_000),
  },
};

/** Đường dẫn file lưu phiên đăng nhập của một vai trò. Không đưa vào Git. */
export const authFile = (role: string = defaultRole()) => `.auth/${ENV_NAME}-${role}.json`;
