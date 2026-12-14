/** Chỉ chấp nhận đường dẫn nội bộ ("/..."), chặn chuyển hướng mở ra trang ngoài. */
export function safeRedirect(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null;
  if (value.startsWith('/login') || value.startsWith('/register')) return null;
  return value;
}
