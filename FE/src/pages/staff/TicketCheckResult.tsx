import type { ReactNode } from 'react';
import {
  Armchair,
  CalendarClock,
  CheckCircle2,
  Clapperboard,
  MapPin,
  Popcorn,
  UserCheck,
  UserRound,
  XCircle,
} from 'lucide-react';
import { BookingStatusBadge } from '@/components/BookingStatusBadge';
import { MoviePoster } from '@/components/MoviePoster';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { TicketLookup } from '@/models/types';
import { cn } from '@/utils/cn';
import { formatDate, formatTime, relativeLabel, weekdayLongOf } from '@/utils/date';

/** Kết quả tra mã vé ở quầy: trạng thái + nút xác nhận, rồi các thông tin cần đối chiếu. */
export function TicketCheckResult({
  result,
  onCheckIn,
  checkingIn,
}: {
  result: TicketLookup;
  onCheckIn: () => void;
  checkingIn: boolean;
}) {
  const b = result.booking;
  const ok = result.canCheckIn;
  return (
    <Card className="animate-rise-in overflow-hidden">
      {/* Dải trạng thái: cao bằng header các thẻ khác */}
      <div
        className={cn(
          'flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-5 py-2.5',
          ok ? 'border-success/30 bg-success-soft' : 'border-warning/30 bg-warning-soft',
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          {ok ? (
            <CheckCircle2 className="h-[18px] w-[18px] shrink-0 translate-y-px text-success" />
          ) : (
            <XCircle className="h-[18px] w-[18px] shrink-0 translate-y-px text-warning" />
          )}
          <div className="min-w-0">
            <h3 className="text-base font-semibold leading-6 text-ink">
              {ok ? 'Vé hợp lệ, có thể vào rạp' : 'Không thể soát vé'}
            </h3>
          </div>
        </div>
        {ok && (
          <Button size="sm" onClick={onCheckIn} loading={checkingIn}>
            <UserCheck className="h-4 w-4" />
            Xác nhận vào rạp
          </Button>
        )}
      </div>

      <div className="space-y-5 p-5">
        {/* Phim + mã vé */}
        <div className="flex gap-4">
          <MoviePoster
            src={b.poster}
            alt={b.movieTitle ?? ''}
            className="w-20 shrink-0 rounded-xl shadow-card"
          />
          <div className="min-w-0 flex-1 py-1">
            {/* Tên phim + nhãn trạng thái + mã vé */}
            <div className="flex min-w-0 items-center gap-2">
              <h2
                className="min-w-0 truncate text-xl font-bold text-ink"
                title={b.movieTitle ?? undefined}
              >
                {b.movieTitle}
              </h2>
              <BookingStatusBadge status={b.status} className="h-6 shrink-0" />
              <span className="inline-flex h-6 shrink-0 items-center rounded-full border border-dashed border-border-strong px-2.5 font-mono text-xs font-bold tracking-widest text-ink-soft">
                {b.ticketCode}
              </span>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-sm text-ink-soft">
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-muted" />
                <span className="truncate">{b.cinemaName}</span>
              </li>
              <li className="flex items-center gap-2">
                <Clapperboard className="h-4 w-4 shrink-0 text-muted" />
                <span className="truncate">{b.roomName}</span>
              </li>
              {b.showDate && (
                <li className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 shrink-0 text-muted" />
                  <span className="truncate">
                    {relativeLabel(b.showDate) ?? weekdayLongOf(b.showDate)},{' '}
                    {formatDate(b.showDate)}
                    {b.startTime && ` · ${formatTime(b.startTime)} ~ ${formatTime(b.endTime)}`}
                  </span>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Thông tin đối chiếu */}
        <div className="grid gap-3 sm:grid-cols-2">
          <InfoTile
            icon={<Armchair className="h-5 w-5" />}
            label="Ghế"
            value={b.seats.map((s) => s.name).join(', ') || '—'}
          />
          <InfoTile
            icon={<UserRound className="h-5 w-5" />}
            label="Khách hàng"
            value={b.customerName ?? '—'}
          />
        </div>

        {/* Bắp nước cần giao cho khách */}
        {b.items.length > 0 && (
          <div className="rounded-2xl border border-border bg-surface-raised/60 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
              <Popcorn className="h-4 w-4" />
              Bắp nước kèm theo
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {b.items.map((i, idx) => (
                <li
                  key={`${i.name}-${idx}`}
                  className="rounded-full bg-contrast/5 px-3 py-1 text-sm text-ink"
                >
                  {i.name} <span className="font-semibold text-primary">× {i.quantity}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
}

/** Ô thông tin: icon bên trái, nhãn nhỏ và giá trị đậm bên phải (cùng kiểu thẻ ở hồ sơ). */
function InfoTile({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-4 rounded-2xl border border-border bg-surface-raised/60 p-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className="mt-0.5 truncate font-semibold text-ink" title={value}>
          {value}
        </p>
      </div>
    </div>
  );
}
