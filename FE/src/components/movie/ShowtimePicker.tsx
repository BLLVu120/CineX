import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarX2 } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/hooks/useAuth';
import type { ShowtimeSlot } from '@/models/types';
import { moviesApi } from '@/services/moviesApi';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/utils/cn';
import { formatTime, relativeLabel, weekdayShortOf } from '@/utils/date';

/** Còn từ ngần này ghế trở xuống thì báo "sắp hết". */
const LOW_SEATS = 20;

export function ShowtimePicker({ movieId }: { movieId: number }) {
  const { status } = useAuth();
  const days = useQuery({
    queryKey: queryKeys.movieShowtimes(movieId),
    queryFn: () => moviesApi.showtimes(movieId),
  });
  const [date, setDate] = useState<string | null>(null);

  useEffect(() => {
    if (days.data?.length && !days.data.some((d) => d.date === date)) setDate(days.data[0]!.date);
  }, [days.data, date]);

  if (days.isPending) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-[92px] w-full rounded-2xl" />
        <Skeleton className="h-44 w-full rounded-card" />
      </div>
    );
  }
  if (days.isError) return <ErrorState card error={days.error} onRetry={() => days.refetch()} />;
  if (!days.data.length) {
    return (
      <div className="rounded-card border border-border bg-surface">
        <EmptyState
          icon={<CalendarX2 />}
          title="Chưa có suất chiếu"
          description="Phim chưa có suất chiếu trong 7 ngày tới. Vui lòng quay lại sau."
        />
      </div>
    );
  }

  const day = days.data.find((d) => d.date === date) ?? days.data[0]!;
  const bookingLink = (id: number) =>
    status === 'authenticated'
      ? `/booking/${id}`
      : `/login?redirect=${encodeURIComponent(`/booking/${id}`)}`;

  return (
    <div>
      {/* Dải chọn ngày */}
      <div
        className="no-scrollbar flex w-full gap-1 overflow-x-auto rounded-2xl border border-border bg-surface p-1.5"
        role="tablist"
        aria-label="Chọn ngày chiếu"
      >
        {days.data.map((d) => {
          const active = d.date === day.date;
          return (
            <button
              key={d.date}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setDate(d.date)}
              className={cn(
                'flex min-w-[76px] flex-1 flex-col items-center rounded-xl px-1 py-2.5 transition',
                active
                  ? 'bg-primary text-primary-foreground shadow-glow'
                  : 'text-ink-soft hover:bg-contrast/5 hover:text-ink',
              )}
            >
              <span
                className={cn(
                  'whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide',
                  active ? 'text-primary-foreground/85' : 'text-muted',
                )}
              >
                {relativeLabel(d.date) ?? weekdayShortOf(d.date)}
              </span>
              <span className="mt-0.5 font-display text-2xl font-bold leading-8">
                {d.date.slice(8, 10)}
              </span>
              <span
                className={cn('text-[11px]', active ? 'text-primary-foreground/85' : 'text-muted')}
              >
                Th {Number(d.date.slice(5, 7))}
              </span>
            </button>
          );
        })}
      </div>

      {/* Suất chiếu theo rạp */}
      <div className="mt-6 space-y-4">
        {day.cinemas.map((cinema) => (
          <div
            key={cinema.cinemaId}
            className="overflow-hidden rounded-card border border-border bg-surface"
          >
            <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="min-w-0">
                  <h3 className="truncate font-sans text-base font-semibold leading-5">
                    {cinema.cinemaName}
                  </h3>
                  <p className="mt-0.5 text-xs leading-4 text-muted sm:truncate">
                    {[cinema.location, cinema.city].filter(Boolean).join(', ')}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-contrast/5 px-3 py-1 text-xs font-medium text-ink-soft ring-1 ring-inset ring-contrast/10">
                {cinema.showtimes.length} suất chiếu
              </span>
            </div>

            <div className="flex flex-wrap gap-3 p-5">
              {cinema.showtimes.map((s) => (
                <SlotButton key={s.id} slot={s} to={bookingLink(s.id)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SlotButton({ slot, to }: { slot: ShowtimeSlot; to: string }) {
  const soldOut = slot.availableSeats <= 0;
  const low = !soldOut && slot.availableSeats <= LOW_SEATS;

  const body = (
    <>
      <span className="flex items-baseline gap-1">
        <span
          className={cn(
            'font-display text-lg font-bold transition',
            soldOut ? 'text-muted line-through' : 'group-hover:text-primary',
          )}
        >
          {formatTime(slot.startTime)}
        </span>
        {/* Giờ kết thúc dự kiến */}
        <span className="font-display text-xs font-semibold text-muted">
          ~ {formatTime(slot.endTime)}
        </span>
      </span>
      <span
        className={cn(
          'inline-flex items-center gap-1 text-[11px] font-medium',
          soldOut ? 'text-muted' : low ? 'text-warning' : 'text-success',
        )}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
        {soldOut
          ? 'Hết vé'
          : low
            ? `Còn ${slot.availableSeats} ghế`
            : `${slot.availableSeats} ghế trống`}
      </span>
    </>
  );

  const base = 'flex min-w-[104px] flex-col items-center rounded-xl border px-4 py-2.5 transition';
  if (soldOut) {
    return (
      <div className={cn(base, 'cursor-not-allowed border-border opacity-50')} aria-disabled>
        {body}
      </div>
    );
  }
  return (
    <Link
      to={to}
      className={cn(
        base,
        'group border-border bg-surface-raised hover:-translate-y-0.5 hover:border-primary hover:bg-primary-soft',
      )}
    >
      {body}
    </Link>
  );
}
