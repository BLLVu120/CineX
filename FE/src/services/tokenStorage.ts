/**
 * Nơi duy nhất biết token được lưu ở đâu. BE chỉ cấp access token (JWT, 8 giờ), không có refresh
 * token: "Ghi nhớ đăng nhập" → localStorage, ngược lại → sessionStorage (mất khi đóng trình duyệt).
 */
const ACCESS_TOKEN_KEY = 'cinex.accessToken';

type Persistence = 'local' | 'session';

function storage(kind: Persistence): Storage | null {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function read(kind: Persistence): string | null {
  try {
    return storage(kind)?.getItem(ACCESS_TOKEN_KEY) ?? null;
  } catch {
    return null;
  }
}

export const tokenStorage = {
  key: ACCESS_TOKEN_KEY,

  get(): string | null {
    return read('local') ?? read('session');
  },

  set(token: string, remember: boolean): void {
    const target: Persistence = remember ? 'local' : 'session';
    try {
      storage(target)?.setItem(ACCESS_TOKEN_KEY, token);
      storage(target === 'local' ? 'session' : 'local')?.removeItem(ACCESS_TOKEN_KEY);
    } catch {
      // Bộ nhớ bị chặn: phiên chỉ sống trong trang hiện tại.
    }
  },

  clear(): void {
    for (const kind of ['local', 'session'] as const) {
      try {
        storage(kind)?.removeItem(ACCESS_TOKEN_KEY);
      } catch {
        // ignore
      }
    }
  },
};
