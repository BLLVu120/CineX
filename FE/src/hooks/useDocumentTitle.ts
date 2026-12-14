import { useEffect } from 'react';
import { APP_NAME } from '@/config/env';

export function useDocumentTitle(title?: string | null): void {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : `${APP_NAME} - Đặt vé xem phim trực tuyến`;
  }, [title]);
}
