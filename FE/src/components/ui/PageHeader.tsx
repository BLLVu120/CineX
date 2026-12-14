import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { matchNav } from '@/routes/navConfig';

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
}

/**
 * Đầu trang quản trị: bọc thẻ, tiêu đề + mô tả bên trái, thao tác bên phải.
 * Icon của mục menu ứng với trang được in chìm ở góc phải.
 */
export function PageHeader({ title, description, eyebrow, actions }: PageHeaderProps) {
  const Icon = matchNav(useLocation().pathname)?.item.icon;
  return (
    <div className="relative mb-6 overflow-hidden rounded-card border border-border bg-gradient-to-br from-surface-raised to-surface p-5 shadow-card sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />
      {Icon && (
        <Icon
          className="pointer-events-none absolute -bottom-8 right-0 hidden h-40 w-40 -rotate-12 text-contrast/[0.05] sm:block"
          strokeWidth={1.25}
          aria-hidden
        />
      )}
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
          <h1 className="text-2xl font-bold text-ink sm:text-[28px]">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
