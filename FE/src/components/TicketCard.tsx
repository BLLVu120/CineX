import { Link } from 'react-router-dom';
import { CalendarClock, Clapperboard, MapPin } from 'lucide-react';
import type { BookingSummary } from '@/models/types';
import { cn } from '@/utils/cn';
import { formatDate, formatTime, relativeLabel, weekdayLongOf } from '@/utils/date';
import { formatCurrency } from '@/utils/format';
import { BookingStatusBadge } from './BookingStatusBadge';
import { MoviePoster } from './MoviePoster';

/** Vé nằm ngang: thân vé (poster, phim, trạng thái, rạp, suất chiếu, giá) | răng cưa dọc | cuống vé (số ghế). */
export function TicketCard({ booking, dim }: { booking: BookingSummary; dim?: boolean }) {
  const date = booking.showDate;
  const seats = booking.seats.filter(Boolean);

  return (
    <Link
      to={`/tickets/${booking.id}`}
      className={cn(
        'group flex min-w-0 rounded-card shadow-card transition hover:-translate-y-0.5',
        dim && 'opacity-75 hover:opacity-100',
      )}
    >
      {/* Thân vé: poster + thông tin, bên dưới là dòng tổng tiền phủ hết chiều ngang */}
      <div className="flex min-w-0 flex-1 flex-col rounded-l-card border border-r-0 border-border bg-surface p-4 transition group-hover:border-border-strong">
        <div className="flex min-w-0 gap-4">
          <MoviePoster
            src={booking.poster}
            alt={booking.movieTitle ?? ''}
            className={cn('w-16 shrink-0 self-start rounded-xl', dim && 'grayscale')}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              <h3 className="min-w-0 truncate text-lg font-bold leading-snug transition group-hover:text-primary">
                {booking.movieTitle}
              </h3>
              <BookingStatusBadge status={booking.status} className="shrink-0" />
            </div>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-soft">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-muted" />
              <span className="truncate">{booking.cinemaName}</span>
            </p>
            {booking.roomName && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
                <Clapperboard className="h-3.5 w-3.5 shrink-0 text-muted" />
                <span className="truncate">{booking.roomName}</span>
              </p>
            )}
            {date && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
                <CalendarClock className="h-3.5 w-3.5 shrink-0 text-muted" />
                <span className="truncate">
                  {relativeLabel(date) ?? weekdayLongOf(date)}, {formatDate(date)}
                  {booking.startTime && ` · ${formatTime(booking.startTime)}`}
                </span>
              </p>
            )}
          </div>
        </div>
        <div className="mt-auto pt-3">
          <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
            {/* Hạ 1px: thân chữ in hoa (bỏ dấu) mới thẳng tâm với chữ số bên phải. */}
            <p className="eyebrow translate-y-px">Tổng tiền</p>
            <p className="font-display text-lg font-extrabold leading-7">
              {formatCurrency(booking.total)}
            </p>
          </div>
        </div>
      </div>

      {/* Răng cưa dọc */}
      <div className="relative w-4 shrink-0">
        <div className="ticket-notch-v absolute inset-0 border-y border-border bg-surface transition group-hover:border-border-strong">
          <span className="absolute inset-y-4 left-1/2 border-l-2 border-dashed border-border" />
        </div>
        {/* Viền cung bán nguyệt, để lỗ khoét liền mạch với viền thẻ. */}
        <span className="absolute left-0 top-0 h-2 w-4 overflow-hidden" aria-hidden>
          <span className="absolute -top-2 left-0 h-4 w-4 rounded-full border border-border transition group-hover:border-border-strong" />
        </span>
        <span className="absolute bottom-0 left-0 h-2 w-4 overflow-hidden" aria-hidden>
          <span className="absolute -bottom-2 left-0 h-4 w-4 rounded-full border border-border transition group-hover:border-border-strong" />
        </span>
      </div>

      {/* Cuống vé: số ghế */}
      <div className="flex w-24 shrink-0 flex-col items-center justify-center gap-0.5 rounded-r-card border border-l-0 border-border bg-surface px-2 py-4 text-center transition group-hover:border-border-strong sm:w-28">
        <p
          className={cn(
            'text-[11px] font-semibold uppercase tracking-wider',
            dim ? 'text-muted' : 'text-primary',
          )}
        >
          Số ghế
        </p>
        <p className="font-display text-4xl font-extrabold leading-tight text-ink">
          {seats.length}
        </p>
        <p className="w-full truncate text-xs font-medium text-ink-soft" title={seats.join(', ')}>
          {seats.length ? seats.join(', ') : '—'}
        </p>
      </div>
    </Link>
  );
}
