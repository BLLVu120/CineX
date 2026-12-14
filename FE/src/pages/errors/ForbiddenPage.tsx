import { Link } from 'react-router-dom';
import { buttonStyles } from '@/components/ui/buttonStyles';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { roleHome } from '@/routes/roleHome';
import { ErrorScreen } from './ErrorScreen';

export default function ForbiddenPage() {
  const { user } = useAuth();
  useDocumentTitle('403');
  return (
    <ErrorScreen
      code="403"
      title="Khu vực hạn chế"
      body="Tài khoản của bạn không có quyền truy cập trang này."
      action={
        <Link to={roleHome(user?.role)} className={buttonStyles('primary', 'lg')}>
          Về trang của tôi
        </Link>
      }
    />
  );
}
