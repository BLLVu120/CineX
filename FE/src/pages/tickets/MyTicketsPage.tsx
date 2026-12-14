import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Ticket } from 'lucide-react';
import { TicketCard } from '@/components/TicketCard';
import { buttonStyles } from '@/components/ui/buttonStyles';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { bookingsApi } from '@/services/bookingsApi';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/utils/cn';

type Tab = 'upcoming' | 'history';

const TABS: { value: Tab; label: string }[] = [
  { value: 'upcoming', label: 'Sắp xem' },
  { value: 'history', label: 'Lịch sử' },
];

export default function MyTicketsPage() {
  useDocumentTitle('Vé của tôi');
  const [tab, setTab] = useState<Tab>('upcoming');
  const bookings = useQuery({ queryKey: queryKeys.myBookings, queryFn: bookingsApi.mine });

  const { upcoming, history } = useMemo(() => {
    const all = bookings.data ?? [];
    const up = all
      .filter((b) => b.status === 'Pending')
      .sort((a, b) => `${a.showDate}${a.startTime}`.localeCompare(`${b.showDate}${b.startTime}`));
    // Lịch sử: suất chiếu gần nhất lên trước.
    const past = all
      .filter((b) => b.status !== 'Pending')
      .sort((a, b) => `${b.showDate}${b.startTime}`.localeCompare(`${a.showDate}${a.startTime}`));
    return { upcoming: up, history: past };
  }, [bookings.data]);

  const list = tab === 'upcoming' ? upcoming : history;

  return (
    <div className="container-page pt-24 sm:pt-28">
      <div className="relative overflow-hidden rounded-[28px] border border-border bg-gradient-to-br from-surface-raised to-surface p-6 sm:p-10">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold sm:text-4xl">Vé của tôi</h1>
            <p className="mt-2 text-muted">
              {tab === 'upcoming'
                ? 'Vé của các suất chiếu sắp tới. Đưa mã vé cho nhân viên tại quầy để vào phòng chiếu.'
                : 'Vé đã sử dụng, đã hết hạn hoặc đã bị huỷ.'}
            </p>
          </div>
          {/* Số vé của tab đang xem. */}
          <div className="flex shrink-0 items-center self-start rounded-2xl border border-border bg-surface/70 px-4 py-2.5 backdrop-blur sm:self-auto">
            <span className="flex items-baseline gap-1.5">
              <span className="font-display text-xl font-bold text-ink">
                {bookings.data ? list.length : '…'}
              </span>
              <span className="text-sm text-muted">vé</span>
            </span>
          </div>
        </div>
      </div>

      {/* Tab gạch chân, phủ toàn chiều ngang */}
      <div role="tablist" className="mt-6 flex border-b border-border">
        {TABS.map((t) => {
          const active = t.value === tab;
          const count = t.value === 'upcoming' ? upcoming.length : history.length;
          return (
            <button
              key={t.value}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setTab(t.value)}
              className={cn(
                '-mb-px flex flex-1 items-center justify-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition',
                active
                  ? 'border-primary text-ink'
                  : 'border-transparent text-muted hover:border-border-strong hover:text-ink',
              )}
            >
              {t.label}
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-xs font-bold leading-4',
                  active ? 'bg-primary-soft text-primary' : 'bg-contrast/5 text-muted',
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {bookings.isPending ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-40 rounded-card" />
            ))}
          </div>
        ) : bookings.isError ? (
          <ErrorState card error={bookings.error} onRetry={() => bookings.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState
            card
            icon={<Ticket className="h-6 w-6" />}
            title={tab === 'upcoming' ? 'Bạn chưa có vé nào sắp xem' : 'Chưa có lịch sử đặt vé'}
            description="Chọn một bộ phim và đặt vé ngay hôm nay."
            action={
              <Link to="/movies" className={buttonStyles('primary')}>
                Xem phim đang chiếu
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {list.map((b) => (
              <TicketCard key={b.id} booking={b} dim={tab === 'history'} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
