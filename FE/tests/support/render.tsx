import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement, ReactNode } from 'react';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';
import { Toaster } from 'sonner';
import { expect } from 'vitest';
import { AuthProvider } from '@/contexts/AuthProvider';
import { AuthContext, type AuthContextValue } from '@/contexts/authContext';
import type { Role } from '@/models/roles';
import { queryClient } from '@/services/queryClient';
import { tokenStorage } from '@/services/tokenStorage';
import { routes } from '@/routes/router';
import { registerDefaultBackend, users } from './fixtures';

/** JWT không ký (FE chỉ đọc hạn dùng); mặc định còn hạn 1 giờ. */
export function makeToken(expiresInSeconds = 3600): string {
  const b64 = (o: object) =>
    btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: Math.floor(Date.now() / 1000) + expiresInSeconds })}.sig`;
}

/** Đăng nhập sẵn với vai trò cho trước (token trong storage, /api/auth/me trả người dùng tương ứng). */
export function signIn(role: Role): void {
  tokenStorage.set(makeToken(), true);
  registerDefaultBackend(role);
}

/**
 * Dựng toàn bộ ứng dụng (route thật, AuthProvider thật, React Query thật) tại một đường dẫn.
 * Backend là fakeApi; gọi registerDefaultBackend/signIn trước nếu cần dữ liệu.
 */
export function renderApp(path: string): RenderResult & {
  router: ReturnType<typeof createMemoryRouter>;
  user: ReturnType<typeof userEvent.setup>;
} {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { ...result, router, user: userEvent.setup() };
}

/** Đợi trang hiện tiêu đề tab tương ứng (useDocumentTitle). */
export async function expectTitle(title: string): Promise<void> {
  await waitFor(() => expect(document.title).toContain(title), { timeout: 5000 });
}

/** Giá trị AuthContext giả cho test component đơn lẻ. */
export function authValue(
  role: Role | null,
  overrides: Partial<AuthContextValue> = {},
): AuthContextValue {
  return {
    status: role ? 'authenticated' : 'anonymous',
    user: role ? users[role] : null,
    login: async () => users.Customer,
    register: async () => users.Customer,
    logout: () => {},
    patchUser: () => {},
    ...overrides,
  };
}

/** Render một component với QueryClient, Router (MemoryRouter) và AuthContext giả. */
export function renderWithProviders(
  ui: ReactElement,
  {
    role = null,
    path = '/',
    auth,
  }: { role?: Role | null; path?: string; auth?: Partial<AuthContextValue> } = {},
) {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue(role, auth)}>
        <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
        <Toaster />
      </AuthContext.Provider>
    </QueryClientProvider>
  );
  return { ...render(ui, { wrapper: Wrapper }), user: userEvent.setup() };
}

export { screen, waitFor };
