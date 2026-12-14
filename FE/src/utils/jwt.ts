import { jwtDecode } from 'jwt-decode';

/** true khi token không đọc được hoặc đã hết hạn (trừ hao 30 giây). */
export function isTokenExpired(token: string): boolean {
  try {
    const { exp } = jwtDecode<{ exp?: number }>(token);
    return !exp || exp * 1000 <= Date.now() + 30_000;
  } catch {
    return true;
  }
}
