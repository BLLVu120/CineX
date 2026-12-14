import { API_BASE_URL } from '@/config/env';

/**
 * Ảnh do BE phục vụ dưới /img. API trả về tên tệp ("inception.jpg") hoặc đường dẫn ("/img/x.jpg"),
 * hoặc một URL đầy đủ.
 */
export function imageUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  const path = value.startsWith('/')
    ? value
    : value.startsWith('img/')
      ? `/${value}`
      : `/img/${value}`;
  return `${API_BASE_URL}${path}`;
}
