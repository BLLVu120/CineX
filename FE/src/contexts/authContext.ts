import { createContext } from 'react';
import type { AuthUser, LoginRequest, RegisterRequest } from '@/models/types';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  login: (body: LoginRequest, remember: boolean) => Promise<AuthUser>;
  register: (body: RegisterRequest) => Promise<AuthUser>;
  logout: () => void;
  /** Cập nhật thông tin hiển thị (sau khi sửa hồ sơ). */
  patchUser: (patch: Partial<AuthUser>) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
