import { Navigate, Outlet, useSearchParams } from 'react-router-dom';
import { PageLoader } from '@/components/PageLoader';
import { useAuth } from '@/hooks/useAuth';
import { safeRedirect } from '@/utils/safePath';
import { roleHome } from './roleHome';

/** Trang đăng nhập/đăng ký: đã đăng nhập thì chuyển về trang phù hợp. */
export function GuestRoute() {
  const { status, user } = useAuth();
  const [params] = useSearchParams();
  if (status === 'loading') return <PageLoader fullScreen />;
  if (status === 'authenticated') {
    return <Navigate to={safeRedirect(params.get('redirect')) ?? roleHome(user?.role)} replace />;
  }
  return <Outlet />;
}
