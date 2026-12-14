import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '@/utils/cn';

interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** Bọc thẻ (dùng khi đứng riêng, không nằm trong thẻ khác). */
  card?: boolean;
}

export function EmptyState({ title, description, icon, action, className, card }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 px-6 py-12 text-center',
        card && 'rounded-card border border-border bg-surface shadow-card',
        className,
      )}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-contrast/5 text-muted ring-1 ring-contrast/10 [&>svg]:h-5 [&>svg]:w-5">
        {icon ?? <Inbox />}
      </span>
      <h3 className="text-base font-semibold leading-6 text-ink">{title}</h3>
      {description && (
        <p className="-mt-0.5 max-w-sm text-sm leading-5 text-muted">{description}</p>
      )}
      {action && <div className="mt-2.5">{action}</div>}
    </div>
  );
}
