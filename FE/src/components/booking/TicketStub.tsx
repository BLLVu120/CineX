import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { CalendarDays, Clock, Copy, MapPin, MonitorPlay } from 'lucide-react';
import { MoviePoster } from '@/components/MoviePoster';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/utils/cn';
import { formatDate, formatTime, weekdayLongOf } from '@/utils/date';
import { formatCurrency } from '@/utils/format';
import type { TicketInfo } from '@/utils/ticketInfo';

/** Khung mã vé: nhãn nhỏ ở trên, mã lớn căn giữa kèm nút sao chép. */
export function TicketCodeBox({ code }: { code: string | null }) {
  return (
    <div className="!mt-4 flex flex-col items-center gap-1 rounded-2xl border border-border bg-canvas/60 px-4 py-4">
      <p className="eyebrow">Mã vé</p>
      <div className="flex items-center gap-2">
        {/* Lề trái bằng nút sao chép để mã vé nằm đúng giữa. */}
        {code && <span className="w-7 shrink-0" aria-hidden />}
        <p className="truncate font-mono text-2xl font-bold tracking-[0.2em] text-ink">{code}</p>
        {code && <CopyButton value={code} />}
      </div>
    </div>
  );
}

/** Vé: thông tin suất chiếu | răng cưa | ghế, bắp nước, số tiền, rồi phần thêm (mã vé, các nút). */
export function TicketStub({
  info,
  loading,
  seats,
  items,
  amountLabel,
  amount,
  muted,
  badge,
  className,
  children,
}: {
  info: TicketInfo | null | undefined;
  loading?: boolean;
  seats: string[];
  items: string[];
  amountLabel: string;
  amount: number | null;
  /** Đơn chưa thanh toán: ghế hiện màu trung tính. */
  muted?: boolean;
  /** Nhãn hiện trên tên phim (vd trạng thái vé). */
  badge?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn('rounded-card shadow-card', className)}>
      {info ? (
        <div className="flex gap-4 rounded-t-card border border-b-0 border-border bg-surface p-5">
          <MoviePoster
            src={info.poster}
            alt={info.movieTitle ?? ''}
            className="w-20 shrink-0 self-start rounded-xl"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h2
                className="min-w-0 truncate text-lg font-bold leading-snug"
                title={info.movieTitle ?? undefined}
              >
                {info.movieTitle}
              </h2>
              {badge && <div className="shrink-0">{badge}</div>}
            </div>
            <ul className="mt-3 space-y-2 text-xs text-ink-soft">
              <li className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-muted" />
                {info.cinemaName}
              </li>
              <li className="flex items-center gap-1.5">
                <MonitorPlay className="h-3.5 w-3.5 text-muted" />
                {info.roomName}
              </li>
              {info.date && (
                <li className="flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-muted" />
                  {weekdayLongOf(info.date)}, {formatDate(info.date)}
                </li>
              )}
              <li className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-muted" />
                {formatTime(info.startTime)} ~ {formatTime(info.endTime)}
              </li>
            </ul>
          </div>
        </div>
      ) : loading ? (
        <div className="rounded-t-card border border-b-0 border-border bg-surface p-5">
          <Skeleton className="h-28 w-full" />
        </div>
      ) : (
        <div className="h-5 rounded-t-card border border-b-0 border-border bg-surface" />
      )}

      <div className="ticket-notch relative h-4 border-x border-border bg-surface">
        <span className="absolute inset-x-4 top-1/2 border-t-2 border-dashed border-border" />
      </div>

      <div className="space-y-2 rounded-b-card border border-t-0 border-border bg-surface p-5">
        {seats.length > 0 && (
          <div className="flex min-h-6 items-center justify-between gap-3">
            <p className="eyebrow shrink-0">Ghế</p>
            <div className="flex flex-wrap justify-end gap-1.5">
              {seats.map((name) => (
                <span
                  key={name}
                  className={cn(
                    'rounded-lg px-2 py-1 text-xs font-bold leading-4',
                    muted ? 'bg-contrast/5 text-ink-soft' : 'bg-primary-soft text-primary',
                  )}
                >
                  {name}
                </span>
              ))}
            </div>
          </div>
        )}
        {items.length > 0 && (
          <div className="flex min-h-6 items-center justify-between gap-3">
            <p className="eyebrow shrink-0">Bắp nước</p>
            <p className="text-right text-sm text-ink-soft">{items.join(', ')}</p>
          </div>
        )}
        {amount != null && (
          <div className="flex min-h-6 items-center justify-between gap-3">
            <p className="eyebrow shrink-0">{amountLabel}</p>
            <p className="font-display text-sm font-extrabold leading-6 text-ink">
              {formatCurrency(amount)}
            </p>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export function CopyButton({ value }: { value: string }) {
  return (
    <button
      type="button"
      aria-label="Sao chép mã vé"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-contrast/5 hover:text-ink"
      onClick={() =>
        navigator.clipboard
          .writeText(value)
          .then(() => toast.success('Đã sao chép mã vé'))
          .catch(() => toast.error('Không sao chép được mã vé'))
      }
    >
      <Copy className="h-4 w-4" />
    </button>
  );
}
