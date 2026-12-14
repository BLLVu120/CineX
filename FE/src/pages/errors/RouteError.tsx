import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { ErrorScreen } from './ErrorScreen';

/** Lỗi khi render (hoặc tải chunk thất bại sau khi deploy bản mới). */
export function RouteError() {
  const error = useRouteError();
  const code = isRouteErrorResponse(error) ? String(error.status) : '500';
  return (
    <ErrorScreen
      showLogo
      code={code}
      title="Ứng dụng gặp sự cố"
      body="Đã có lỗi không mong muốn. Tải lại trang để tiếp tục."
      action={
        <Button size="lg" onClick={() => window.location.reload()}>
          Tải lại trang
        </Button>
      }
    />
  );
}
