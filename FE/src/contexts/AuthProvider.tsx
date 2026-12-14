import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import type { AuthUser, LoginRequest, RegisterRequest } from '@/models/types';
import { authApi } from '@/services/authApi';
import { queryClient } from '@/services/queryClient';
import { sessionEvents } from '@/services/sessionEvents';
import { tokenStorage } from '@/services/tokenStorage';
import { isTokenExpired } from '@/utils/jwt';
import { AuthContext, type AuthContextValue, type AuthStatus } from './authContext';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() => {
    const token = tokenStorage.get();
    return token && !isTokenExpired(token) ? 'loading' : 'anonymous';
  });

  const endSession = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
    setStatus('anonymous');
    queryClient.clear();
  }, []);

  // Khôi phục phiên từ token đã lưu: xác thực lại với BE (tài khoản có thể đã bị khóa).
  useEffect(() => {
    const token = tokenStorage.get();
    if (!token) return;
    if (isTokenExpired(token)) {
      tokenStorage.clear();
      return;
    }
    let cancelled = false;
    authApi
      .me()
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        setStatus('authenticated');
      })
      .catch(() => {
        if (cancelled) return;
        tokenStorage.clear();
        setStatus('anonymous');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 401 ở bất kỳ request nào → phiên kết thúc.
  useEffect(
    () =>
      sessionEvents.subscribe((event) => {
        if (event.type === 'expired') {
          endSession();
          toast.warning('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
        }
      }),
    [endSession],
  );

  // Đăng xuất / đăng nhập ở tab khác.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === tokenStorage.key && !e.newValue) endSession();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [endSession]);

  const login = useCallback(async (body: LoginRequest, remember: boolean) => {
    const res = await authApi.login(body);
    tokenStorage.set(res.accessToken, remember);
    queryClient.clear();
    setUser(res.user);
    setStatus('authenticated');
    return res.user;
  }, []);

  const register = useCallback(async (body: RegisterRequest) => {
    const res = await authApi.register(body);
    tokenStorage.set(res.accessToken, false);
    queryClient.clear();
    setUser(res.user);
    setStatus('authenticated');
    return res.user;
  }, []);

  const logout = useCallback(() => {
    endSession();
    toast.success('Bạn đã đăng xuất.');
  }, [endSession]);

  const patchUser = useCallback((patch: Partial<AuthUser>) => {
    setUser((current) => (current ? { ...current, ...patch } : current));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, logout, patchUser }),
    [status, user, login, register, logout, patchUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
