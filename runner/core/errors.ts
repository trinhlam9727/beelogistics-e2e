/**
 * Phân loại lỗi để báo cáo biết fail do đâu (docs/code-design.md mục 6).
 * Thông báo lỗi có tiền tố nhãn tiếng Việt để QA đọc ngay và để báo cáo phân loại được.
 */
export type ErrorKind = 'user' | 'pending' | 'data' | 'ui' | 'infra';

export const KIND_LABEL: Record<ErrorKind, string> = {
  user: 'Cần sửa TC',
  pending: 'Chờ trả lời',
  data: 'Thiếu dữ liệu',
  ui: 'Nghi bug',
  infra: 'Hạ tầng',
};

export class RunnerError extends Error {
  constructor(public kind: ErrorKind, message: string) {
    super(`[${KIND_LABEL[kind]}] ${message}`);
    this.name = 'RunnerError';
  }
}

/** Lỗi của người viết TC: cú pháp, nhãn không có trong danh mục, component chưa hỗ trợ. */
export class UserError extends RunnerError {
  constructor(message: string) {
    super('user', message);
  }
}

/** Còn chỗ [?: …] chưa trả lời. */
export class PendingError extends RunnerError {
  constructor(message: string) {
    super('pending', message);
  }
}

/** Thiếu dữ liệu tiền điều kiện. */
export class DataError extends RunnerError {
  constructor(message: string) {
    super('data', message);
  }
}

/** Giao diện không như mong đợi: không thấy phần tử, trùng nhiều phần tử, giá trị khác. */
export class UiError extends RunnerError {
  constructor(message: string) {
    super('ui', message);
  }
}

export function kindOf(e: unknown): ErrorKind {
  return e instanceof RunnerError ? e.kind : 'infra';
}

/** Đọc loại lỗi từ thông báo đã có tiền tố (dùng trong reporter, nơi chỉ còn chuỗi). */
export function kindFromMessage(message: string): ErrorKind {
  for (const [k, label] of Object.entries(KIND_LABEL)) if (message.includes(`[${label}]`)) return k as ErrorKind;
  return 'infra';
}
