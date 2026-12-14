import { isAxiosError } from 'axios';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'canceled' | 'unknown';

/** Lỗi duy nhất mà mọi lời gọi service ném ra. `status` = 0 khi không có phản hồi. */
export class ApiError extends Error {
  readonly status: number;
  readonly kind: ApiErrorKind;
  readonly code?: string;
  readonly errors?: Record<string, string[]>;

  constructor(init: {
    status: number;
    kind: ApiErrorKind;
    message: string;
    code?: string;
    errors?: Record<string, string[]>;
  }) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.kind = init.kind;
    this.code = init.code;
    this.errors = init.errors;
  }

  get isNetworkError(): boolean {
    return this.kind === 'network' || this.kind === 'timeout';
  }

  /** Thông điệp lỗi đầu tiên của từng trường (key camelCase như BE trả về). */
  get fieldErrors(): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [key, messages] of Object.entries(this.errors ?? {})) {
      if (messages?.[0]) result[key] = messages[0];
    }
    return result;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

function defaultMessage(status: number): string {
  if (status >= 500) return 'Máy chủ gặp sự cố. Vui lòng thử lại sau.';
  switch (status) {
    case 400:
    case 422:
      return 'Dữ liệu chưa hợp lệ. Vui lòng kiểm tra lại.';
    case 401:
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    case 403:
      return 'Bạn không có quyền thực hiện thao tác này.';
    case 404:
      return 'Không tìm thấy dữ liệu yêu cầu.';
    case 409:
      return 'Dữ liệu đã thay đổi hoặc bị trùng. Vui lòng tải lại.';
    case 429:
      return 'Bạn thao tác quá nhanh. Vui lòng đợi một chút rồi thử lại.';
    case 503:
      return 'Dịch vụ tạm thời chưa sẵn sàng.';
    default:
      return 'Đã có lỗi xảy ra. Vui lòng thử lại.';
  }
}

interface ProblemBody {
  title?: string;
  detail?: string;
  code?: string;
  errors?: Record<string, string[]>;
}

/** Chuyển mọi lỗi (axios, ProblemDetails của BE, lỗi khác) thành ApiError. */
export function normalizeApiError(error: unknown): ApiError {
  if (isApiError(error)) return error;
  if (isAxiosError(error)) {
    if (error.code === 'ERR_CANCELED') {
      return new ApiError({
        status: 0,
        kind: 'canceled',
        message: 'Đã có lỗi xảy ra. Vui lòng thử lại.',
      });
    }
    if (!error.response) {
      const timeout = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
      return new ApiError({
        status: 0,
        kind: timeout ? 'timeout' : 'network',
        message: timeout
          ? 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.'
          : 'Không kết nối được máy chủ. Kiểm tra mạng hoặc thử lại sau.',
      });
    }
    const status = error.response.status;
    const body = (
      typeof error.response.data === 'object' ? error.response.data : null
    ) as ProblemBody | null;
    // Thông điệp từ BE đã là tiếng Việt; chỉ bỏ qua tiêu đề mặc định tiếng Anh của ASP.NET.
    const raw = body?.detail || body?.title;
    const generic =
      !raw ||
      /^(One or more validation errors occurred|Unauthorized|Forbidden|Not Found|An error occurred)/i.test(
        raw,
      );
    let message = generic ? defaultMessage(status) : raw!;
    if (status === 429) message = 'Bạn thao tác quá nhanh. Vui lòng đợi một chút rồi thử lại.';
    if (generic && body?.errors) {
      const first = Object.values(body.errors).flat()[0];
      if (first) message = first;
    }
    return new ApiError({ status, kind: 'http', message, code: body?.code, errors: body?.errors });
  }
  return new ApiError({
    status: 0,
    kind: 'unknown',
    message: 'Đã có lỗi xảy ra. Vui lòng thử lại.',
  });
}

/** Thông điệp để hiện cho người dùng từ một lỗi bất kỳ. */
export function errorMessage(error: unknown): string {
  return normalizeApiError(error).message;
}

/**
 * Gắn lỗi theo trường của BE vào form (react-hook-form). Trả về true khi có ít nhất một trường
 * khớp; khi đó không cần toast thêm.
 */
export function applyFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): boolean {
  const apiError = normalizeApiError(error);
  let applied = false;
  for (const [key, message] of Object.entries(apiError.fieldErrors)) {
    const field = fields.find((f) => f.toLowerCase() === key.toLowerCase());
    if (field) {
      setError(field, { type: 'server', message });
      applied = true;
    }
  }
  return applied;
}
