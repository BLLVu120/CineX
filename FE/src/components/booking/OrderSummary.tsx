import type { ReactNode } from 'react';
import { CalendarDays, Clock, MapPin, MonitorPlay } from 'lucide-react';
import { MoviePoster } from '@/components/MoviePoster';
import type { ShowtimeSummary } from '@/models/types';
import { formatDate, formatTime, weekdayLongOf } from '@/utils/date';
import { cn } from '@/utils/cn';
import { formatCurrency } from '@/utils/format';

export interface SummaryLine {
  label: ReactNode;
  amount: number;
}

interface OrderSummaryProps {
  showtime: ShowtimeSummary;
  seatNames: string[];
  lines: SummaryLine[];
  discount?: { label: string; amount: number } | null;
  total: number;
  footer?: ReactNode;
}

export function OrderSummary({
  showtime,
  seatNames,
  lines,
  discount,
  total,
  footer,
}: OrderSummaryProps) {
  return (
    <aside className="space-y-4">
      {/* Thẻ vé: phim + ghế đã chọn */}
      <div className="rounded-card shadow-card">
        <div className="relative flex gap-4 rounded-t-card border border-b-0 border-border bg-surface p-5">
          <MoviePoster
            src={showtime.poster}
            alt={showtime.movieTitle ?? ''}
            className="w-20 shrink-0 rounded-xl"
          />
          <div className="min-w-0">
            <h3 className="line-clamp-2 text-lg font-bold leading-snug">{showtime.movieTitle}</h3>
            <ul className="mt-3 space-y-2 text-xs text-ink-soft">
              <li className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-muted" />
                {showtime.cinemaName}
              </li>
              <li className="flex items-center gap-1.5">
                <MonitorPlay className="h-3.5 w-3.5 text-muted" />
                {showtime.roomName}
              </li>
              <li className="flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-muted" />
                {weekdayLongOf(showtime.date)}, {formatDate(showtime.date)}
              </li>
              <li className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-muted" />
                {formatTime(showtime.startTime)} ~ {formatTime(showtime.endTime)}
              </li>
            </ul>
          </div>
        </div>

        {/* Đường răng cưa kiểu vé. */}
        <div className="ticket-notch relative h-4 border-x border-border bg-surface">
          <span className="absolute inset-x-4 top-1/2 border-t-2 border-dashed border-border" />
        </div>

        <div className="space-y-4 rounded-b-card border border-t-0 border-border bg-surface p-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              {/* Nhãn căn giữa theo hàng ô ghế đầu tiên (cao 24px). */}
              <p className="eyebrow shrink-0 leading-6">Ghế đã chọn</p>
              {seatNames.length ? (
                <div className="flex flex-wrap justify-end gap-1.5">
                  {seatNames.map((s) => (
                    <span
                      key={s}
                      className="rounded-lg bg-primary-soft px-2 py-1 text-xs font-bold leading-4 text-primary"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm italic leading-6 text-muted">Chưa chọn ghế</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Thẻ thanh toán: các khoản, tổng, nút */}
      <div className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-card">
        {lines.length > 0 && (
          <dl className="space-y-2.5 text-sm">
            {lines.map((line, i) => (
              <div key={i} className="flex justify-between gap-3">
                <dt className="text-ink-soft">{line.label}</dt>
                <dd className="font-medium">{formatCurrency(line.amount)}</dd>
              </div>
            ))}
            {discount && discount.amount > 0 && (
              <div className="flex justify-between gap-3 text-success">
                <dt>{discount.label}</dt>
                <dd className="font-medium">-{formatCurrency(discount.amount)}</dd>
              </div>
            )}
          </dl>
        )}
        <div
          className={cn(
            'flex items-center justify-between',
            lines.length > 0 && 'border-t border-border pt-4',
          )}
        >
          {/* Hạ 2px: thân chữ in hoa (bỏ dấu) mới thẳng tâm với chữ số lớn bên phải. */}
          <span className="eyebrow translate-y-0.5">Tổng thanh toán</span>
          <span className="font-display text-2xl font-extrabold text-ink">
            {formatCurrency(total)}
          </span>
        </div>
        {footer}
      </div>
    </aside>
  );
}
