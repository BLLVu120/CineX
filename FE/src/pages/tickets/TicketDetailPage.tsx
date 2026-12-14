import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { BookingStatusBadge } from '@/components/BookingStatusBadge';
import { TicketCodeBox, TicketStub } from '@/components/booking/TicketStub';
import { Card, CardHeader } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { isApiError } from '@/services/apiError';
import { bookingsApi } from '@/services/bookingsApi';
import { queryKeys } from '@/services/queryKeys';
import NotFoundPage from '@/pages/errors/NotFoundPage';
import type { BookingDetail } from '@/models/types';
import { SEAT_TYPE_LABELS } from '@/models/seatTypes';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/date';
import { formatCurrency } from '@/utils/format';
import { ticketInfoOf } from '@/utils/ticketInfo';

export default function TicketDetailPage() {
  const id = Number(useParams().id);
  const booking = useQuery({
    queryKey: queryKeys.booking(id),
    queryFn: () => bookingsApi.detail(id),
    enabled: id > 0,
  });
  useDocumentTitle('Chi tiết vé');

  if (!(id > 0) || (isApiError(booking.error) && booking.error.status === 404))
    return <NotFoundPage />;

  const row = 'flex min-h-6 items-center justify-between gap-3';

  return (
    <div className="container-page pb-16 pt-24 sm:pt-28">
      <Link
        to="/tickets"
        className="mb-4 inline-flex items-center gap-2 text-sm text-muted transition hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Tất cả vé
      </Link>

      <div className="relative overflow-hidden rounded-[28px] border border-border bg-gradient-to-br from-surface-raised to-surface p-6 sm:p-10">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="relative">
          <h1 className="text-3xl font-extrabold sm:text-4xl">Chi tiết vé</h1>
          <p className="mt-2 text-muted">Đưa mã vé cho nhân viên tại quầy để vào phòng chiếu.</p>
        </div>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[448px_1fr]">
        {booking.isPending ? (
          <>
            <Skeleton className="h-[520px] w-full rounded-card" />
            <Skeleton className="h-80 w-full rounded-card" />
          </>
        ) : booking.isError ? (
          <ErrorState
            card
            className="lg:col-span-2"
            error={booking.error}
            onRetry={() => booking.refetch()}
          />
        ) : (
          <>
            <TicketStub
              className="animate-rise-in"
              info={ticketInfoOf(booking.data)}
              badge={<BookingStatusBadge status={booking.data.status} />}
              seats={booking.data.seats.map((s) => s.name ?? '')}
              items={booking.data.items.map((i) => `${i.name} ×${i.quantity}`)}
              amountLabel=""
              // Tổng tiền đã có ở thẻ "Chi tiết thanh toán" bên phải.
              amount={null}
            >
              <div className={row}>
                <p className="eyebrow shrink-0">Đặt lúc</p>
                <p className="text-sm text-ink-soft">{formatDateTime(booking.data.bookedAt)}</p>
              </div>
              <TicketCodeBox code={booking.data.ticketCode} />
            </TicketStub>
            <div className="animate-rise-in space-y-6">
              <PaymentBreakdown booking={booking.data} />
              <CinemaCard booking={booking.data} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Chi tiết thanh toán: từng ghế, bắp nước, giảm giá (suy ra từ tạm tính − tổng) và tổng. */
function PaymentBreakdown({ booking }: { booking: BookingDetail }) {
  const subtotal =
    booking.seats.reduce((n, s) => n + (s.price ?? 0), 0) +
    booking.items.reduce((n, i) => n + (i.amount ?? 0), 0);
  const discount = Math.max(0, subtotal - (booking.total ?? subtotal));
  const line = 'flex items-center justify-between gap-3 py-2.5 text-sm';

  return (
    <Card>
      <CardHeader title="Chi tiết thanh toán" />
      <div className="px-5 py-2">
        <div className="divide-y divide-border/60">
          {booking.seats.map((s) => (
            <div key={s.name} className={line}>
              <span className="flex items-center gap-2 text-ink-soft">
                <span>
                  Vé ghế <span className="font-semibold text-ink">{s.name}</span>
                </span>
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-semibold leading-4',
                    s.type === 'VIP' ? 'bg-gold-soft text-gold' : 'bg-contrast/5 text-ink-soft',
                  )}
                >
                  {SEAT_TYPE_LABELS[s.type ?? ''] ?? s.type}
                </span>
              </span>
              <span className="font-medium">{formatCurrency(s.price)}</span>
            </div>
          ))}
          {booking.items.map((i) => (
            <div key={i.name} className={line}>
              <span className="text-ink-soft">
                {i.name} <span className="text-muted">×{i.quantity}</span>
              </span>
              <span className="font-medium">{formatCurrency(i.amount)}</span>
            </div>
          ))}
          {discount > 0 && (
            <div className={cn(line, 'text-success')}>
              <span>
                Giảm giá
                {booking.discountCode &&
                  ` (${booking.discountCode} -${booking.discountPercent ?? 0}%)`}
              </span>
              <span className="font-medium">-{formatCurrency(discount)}</span>
            </div>
          )}
        </div>
        <div className="mt-1 flex items-center justify-between gap-3 border-t border-border py-4">
          {/* Hạ 1px: thân chữ in hoa (bỏ dấu) mới thẳng tâm với chữ số bên phải. */}
          <span className="eyebrow translate-y-px">Tổng thanh toán</span>
          <span className="font-display text-xl font-extrabold">
            {formatCurrency(booking.total)}
          </span>
        </div>
      </div>
    </Card>
  );
}

/** Rạp chiếu: tên và địa chỉ. */
function CinemaCard({ booking }: { booking: BookingDetail }) {
  return (
    <Card>
      <CardHeader title="Rạp chiếu" />
      <div className="p-5">
        {/* Cùng kiểu với tên rạp + địa chỉ ở lịch chiếu (trang chi tiết phim). */}
        <p className="truncate text-base font-semibold leading-5">{booking.cinemaName}</p>
        {booking.cinemaLocation && (
          <p className="mt-0.5 text-xs leading-4 text-muted">{booking.cinemaLocation}</p>
        )}
      </div>
    </Card>
  );
}
