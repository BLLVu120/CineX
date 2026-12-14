import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';

interface PaginationProps {
  page: number;
  totalPages: number;
  totalItems?: number;
  /** Số dòng mỗi trang; có thì ghi "Hiển thị 1–10 trên 25 kết quả", không thì "25 kết quả". */
  pageSize?: number;
  onChange: (page: number) => void;
  className?: string;
}

function pagesToShow(page: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const result: (number | '…')[] = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1]! > 1) result.push('…');
    result.push(p);
  });
  return result;
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onChange,
  className,
}: PaginationProps) {
  // Luôn hiện nút phân trang, kể cả khi chỉ có một trang (các nút trước/sau bị vô hiệu).
  totalPages = Math.max(1, totalPages);
  const btn =
    'flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition';
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      {totalItems !== undefined && (
        <p className="text-sm text-muted">
          {pageSize && totalItems > 0 ? (
            <>
              Hiển thị{' '}
              <span className="font-semibold text-ink">
                {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalItems)}
              </span>{' '}
              trên <span className="font-semibold text-ink">{totalItems}</span> kết quả
            </>
          ) : (
            `${totalItems} kết quả`
          )}
        </p>
      )}
      <nav className="flex items-center gap-1" aria-label="Phân trang">
        <button
          type="button"
          className={cn(btn, 'text-ink-soft hover:bg-contrast/5 disabled:opacity-40')}
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Trước"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pagesToShow(page, totalPages).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="px-1 text-muted">
              …
            </span>
          ) : (
            <button
              type="button"
              key={p}
              onClick={() => onChange(p)}
              aria-current={p === page ? 'page' : undefined}
              className={cn(
                btn,
                p === page
                  ? 'bg-primary text-primary-foreground'
                  : 'text-ink-soft hover:bg-contrast/5',
              )}
            >
              {p}
            </button>
          ),
        )}
        <button
          type="button"
          className={cn(btn, 'text-ink-soft hover:bg-contrast/5 disabled:opacity-40')}
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Sau"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </nav>
    </div>
  );
}
