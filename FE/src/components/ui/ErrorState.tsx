import { AlertCircle, RotateCw } from 'lucide-react';
import { errorMessage } from '@/services/apiError';
import { cn } from '@/utils/cn';
import { Button } from './Button';

export function ErrorState({
  error,
  onRetry,
  className,
  card,
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
  /** Bọc thẻ (dùng khi đứng riêng, không nằm trong thẻ khác). */
  card?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 px-6 py-12 text-center',
        card && 'rounded-card border border-border bg-surface shadow-card',
        className,
      )}
      role="alert"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger-soft text-danger">
        <AlertCircle className="h-5 w-5" />
      </span>
      <h3 className="text-base font-semibold leading-6">Không tải được dữ liệu</h3>
      <p className="-mt-0.5 max-w-sm text-sm leading-5 text-muted">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-2.5" onClick={onRetry}>
          <RotateCw className="h-4 w-4" />
          Thử lại
        </Button>
      )}
    </div>
  );
}
