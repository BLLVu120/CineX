import { Link } from 'react-router-dom';
import { buttonStyles } from '@/components/ui/buttonStyles';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ErrorScreen } from './ErrorScreen';

export default function NotFoundPage() {
  useDocumentTitle('404');
  return (
    <ErrorScreen
      code="404"
      title="Cảnh này không có trong kịch bản"
      body="Trang bạn tìm không tồn tại hoặc đã được dời đi."
      action={
        <Link to="/" className={buttonStyles('primary', 'lg')}>
          Về trang chủ
        </Link>
      }
    />
  );
}
