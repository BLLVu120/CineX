import type { ReactNode } from 'react';
import { Logo } from '@/components/Logo';

export function ErrorScreen({
  code,
  title,
  body,
  action,
  showLogo,
}: {
  code: string;
  title: string;
  body: string;
  action: ReactNode;
  /** Hiện logo phía trên: dùng khi lỗi xảy ra ngoài layout (không có header). */
  showLogo?: boolean;
}) {
  return (
    <div className="container-page flex min-h-[80vh] flex-col items-center justify-center pt-20 text-center">
      {showLogo && <Logo className="mb-6" />}
      <p className="select-none bg-gradient-to-b from-contrast/25 to-contrast/0 bg-clip-text font-display text-[120px] font-black leading-none text-transparent sm:text-[180px]">
        {code}
      </p>
      <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{title}</h1>
      <p className="mt-3 max-w-md text-muted">{body}</p>
      <div className="mt-8">{action}</div>
    </div>
  );
}
