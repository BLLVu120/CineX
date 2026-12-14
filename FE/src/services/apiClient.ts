import axios from 'axios';
import { API_BASE_URL } from '@/config/env';
import { normalizeApiError } from './apiError';
import { sessionEvents } from './sessionEvents';
import { tokenStorage } from './tokenStorage';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Không gắn Bearer token. */
    skipAuth?: boolean;
  }
}

/** Client axios dùng chung. Mọi lỗi được chuẩn hóa thành ApiError. */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  headers: { Accept: 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token && !config.skipAuth) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = normalizeApiError(error);
    // Token hết hạn/không hợp lệ ở một request có gắn token → kết thúc phiên.
    if (apiError.status === 401 && tokenStorage.get()) {
      const config = (error as { config?: { skipAuth?: boolean } }).config;
      if (!config?.skipAuth) sessionEvents.emit({ type: 'expired' });
    }
    return Promise.reject(apiError);
  },
);

/** Bỏ các tham số rỗng khỏi query string. */
export function cleanParams<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ) as Partial<T>;
}

/** Tạo FormData cho các endpoint multipart (phim, bắp nước). */
export function toFormData(
  values: object,
  file?: { field: string; value: File | null | undefined },
): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === '') continue;
    // Mảng gửi thành nhiều trường cùng tên (ASP.NET bind vào List<T>).
    if (Array.isArray(value)) value.forEach((v) => form.append(key, String(v)));
    else form.append(key, String(value));
  }
  if (file?.value) form.append(file.field, file.value);
  return form;
}
