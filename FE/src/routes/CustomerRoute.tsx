import { Navigate, Outlet } from 'react-router-dom';
import { PageLoader } from '@/components/PageLoader';
import { useAuth } from '@/hooks/useAuth';
import { hasWorkspace, roleHome } from './roleHome';

/**
 * Khu dành cho khách (trang chủ, phim, đặt vé, vé, hồ sơ).
 * Tài khoản nhân viên/chủ rạp/quản trị bị chuyển về trang quản lý của mình.
 */
export function CustomerRoute() {
  const { status, user } = useAuth();
  if (status === 'loading') return <PageLoader />;
  if (hasWorkspace(user?.role)) return <Navigate to={roleHome(user?.role)} replace />;
  return <Outlet />;
}
