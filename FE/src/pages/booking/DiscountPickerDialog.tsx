import { useQuery } from '@tanstack/react-query';
import { TicketPercent } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { bookingsApi } from '@/services/bookingsApi';
import { queryKeys } from '@/services/queryKeys';
import { formatDate } from '@/utils/date';

/** Hộp thoại liệt kê các mã giảm giá khách dùng được hôm nay; chọn mã thì áp dụng luôn. */
export function DiscountPickerDialog({
  open,
  onClose,
  appliedCode,
  applyingCode,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  /** Mã đang áp dụng (nếu có). */
  appliedCode?: string | null;
  /** Mã đang được kiểm tra (hiện vòng quay trên nút). */
  applyingCode?: string | null;
  onApply: (code: string) => void;
}) {
  const discounts = useQuery({
    queryKey: queryKeys.availableDiscounts,
    queryFn: bookingsApi.availableDiscounts,
    enabled: open,
  });

  return (
    <Dialog open={open} onClose={onClose} title="Mã giảm giá của bạn">
      {discounts.isError ? (
        <ErrorState error={discounts.error} onRetry={() => discounts.refetch()} />
      ) : discounts.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-[72px] rounded-2xl" />
          ))}
        </div>
      ) : discounts.data.length === 0 ? (
        <EmptyState
          icon={<TicketPercent className="h-6 w-6" />}
          title="Hiện chưa có mã giảm giá"
          description="Hãy quay lại sau để nhận ưu đãi mới nhé."
        />
      ) : (
        <ul className="space-y-3">
          {discounts.data.map((d) => {
            const applied = d.code === appliedCode;
            return (
              <li
                key={d.code}
                className="flex items-center gap-4 rounded-2xl border border-border bg-surface-raised/60 p-3 pr-4"
              >
                <span className="flex h-12 min-w-[64px] items-center justify-center rounded-xl bg-primary-soft px-2 font-display text-lg font-extrabold text-primary">
                  −{d.percent}%
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-base font-bold tracking-wider text-ink">
                    {d.code}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {d.endDate
                      ? `Hạn dùng đến ${formatDate(d.endDate)}`
                      : 'Không giới hạn thời gian'}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={applied ? 'secondary' : 'primary'}
                  disabled={applied || !!applyingCode}
                  loading={applyingCode === d.code}
                  onClick={() => onApply(d.code)}
                >
                  {applied ? 'Đang dùng' : 'Dùng mã'}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}
