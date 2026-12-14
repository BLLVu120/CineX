import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Loader2, X } from 'lucide-react';
import { TicketCodeBox, TicketStub } from '@/components/booking/TicketStub';
import { buttonStyles } from '@/components/ui/buttonStyles';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { errorMessage } from '@/services/apiError';
import { bookingsApi } from '@/services/bookingsApi';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/utils/cn';
import { ticketInfoOf } from '@/utils/ticketInfo';
import { clearPendingOrder, loadPendingOrder, type PendingOrder } from '@/utils/pendingOrder';

/** VNPay chuyển về đây kèm các tham số vnp_*; BE kiểm tra chữ ký rồi tạo vé (gọi lại nhiều lần vẫn an toàn). */
export default function PaymentResultPage() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const hasPayment = params.has('vnp_TxnRef');
  const result = useQuery({
    queryKey: queryKeys.paymentResult(search),
    queryFn: () => bookingsApi.paymentResult(search),
    enabled: hasPayment,
    staleTime: Infinity,
    retry: 1,
  });
  const order = loadPendingOrder(params.get('vnp_TxnRef'));
  // Đã có vé: đơn chờ trong sessionStorage không còn cần nữa.
  useEffect(() => {
    if (result.data?.success) clearPendingOrder();
  }, [result.data?.success]);
  useDocumentTitle(result.data?.success ? 'Đặt vé thành công!' : 'Đang xác nhận thanh toán…');

  const success = result.data?.success === true;
  const failed = !hasPayment || result.isError || result.data?.success === false;
  const message = !hasPayment
    ? 'Không có thông tin thanh toán để xác nhận.'
    : result.isError
      ? errorMessage(result.error)
      : result.data?.message;

  return (
    <div className="container-page flex min-h-[80vh] items-center justify-center pb-16 pt-28">
      <div className="w-full max-w-md">
        {!success && !failed ? (
          <ResultHeader
            tone="loading"
            title="Đang xác nhận thanh toán…"
            subtitle="Vui lòng không đóng trang trong giây lát."
          />
        ) : success ? (
          <SuccessView
            bookingId={result.data?.bookingId ?? null}
            ticketCode={result.data?.ticketCode ?? null}
          />
        ) : (
          <FailureView message={message} order={order} />
        )}
      </div>
    </div>
  );
}

const TONE = {
  success: { glow: 'bg-success/15', icon: 'bg-success-soft text-success ring-success/[0.06]' },
  danger: { glow: 'bg-danger/15', icon: 'bg-danger-soft text-danger ring-danger/[0.06]' },
  loading: { glow: 'bg-primary/15', icon: 'bg-primary-soft text-primary ring-primary/[0.06]' },
};

/** Thẻ đầu trang: icon trạng thái, tiêu đề, dòng phụ (khoảng cách đều nhau). */
function ResultHeader({
  tone,
  title,
  subtitle,
  children,
}: {
  tone: 'success' | 'danger' | 'loading';
  title: string;
  subtitle?: string | null;
  /** Nội dung thêm trong thẻ, dưới dòng phụ (vd các nút). */
  children?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-card border border-border bg-surface px-6 py-8 text-center shadow-card">
      <div
        className={cn(
          'pointer-events-none absolute -top-20 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full blur-3xl',
          TONE[tone].glow,
        )}
      />
      <div className="relative flex flex-col items-center gap-2">
        <span
          className={cn(
            // mb-1.5 bù phần vòng ring 6px nằm ngoài icon để 3 khoảng cách trông đều nhau.
            'mb-1.5 flex h-14 w-14 items-center justify-center rounded-full ring-[6px]',
            TONE[tone].icon,
          )}
        >
          {tone === 'success' ? (
            <Check className="h-7 w-7" strokeWidth={3} />
          ) : tone === 'danger' ? (
            <X className="h-7 w-7" strokeWidth={3} />
          ) : (
            <Loader2 className="h-7 w-7 animate-spin" strokeWidth={2.5} />
          )}
        </span>
        <h1 className="text-2xl font-extrabold leading-8">{title}</h1>
        {subtitle && <p className="mx-auto max-w-sm text-sm leading-6 text-muted">{subtitle}</p>}
      </div>
      {children && <div className="relative">{children}</div>}
    </div>
  );
}

function SuccessView({
  bookingId,
  ticketCode,
}: {
  bookingId: number | null;
  ticketCode: string | null;
}) {
  const { data: detail } = useQuery({
    queryKey: queryKeys.booking(bookingId ?? 0),
    queryFn: () => bookingsApi.detail(bookingId!),
    enabled: !!bookingId,
  });
  const code = detail?.ticketCode ?? ticketCode;

  return (
    <div className="animate-rise-in">
      <ResultHeader
        tone="success"
        title="Đặt vé thành công!"
        subtitle="Vé điện tử đã sẵn sàng và được gửi tới email của bạn."
      />
      <TicketStub
        className="mt-4"
        loading={!detail && !!bookingId}
        info={detail && ticketInfoOf(detail)}
        seats={detail?.seats.map((s) => s.name ?? '') ?? []}
        items={detail?.items.map((i) => `${i.name} ×${i.quantity}`) ?? []}
        amountLabel="Đã thanh toán"
        amount={detail?.total ?? null}
      >
        <TicketCodeBox code={code} />
        <div className="grid gap-3 pt-2 sm:grid-cols-2">
          {bookingId ? (
            <Link to={`/tickets/${bookingId}`} className={buttonStyles('primary', 'lg')}>
              Xem vé
            </Link>
          ) : (
            <Link to="/movies" className={buttonStyles('primary', 'lg')}>
              Đặt thêm vé
            </Link>
          )}
          <Link to="/tickets" className={buttonStyles('outline', 'lg')}>
            Vé của tôi
          </Link>
        </div>
      </TicketStub>
    </div>
  );
}

function FailureView({ message, order }: { message?: string | null; order: PendingOrder | null }) {
  const actions = (
    <div className="grid gap-3 pt-2 sm:grid-cols-2">
      <Link
        to={order ? `/booking/${order.showtime.id}` : '/movies'}
        className={buttonStyles('primary', 'lg')}
      >
        Đặt lại
      </Link>
      <Link to="/" className={buttonStyles('outline', 'lg')}>
        Về trang chủ
      </Link>
    </div>
  );

  if (!order) {
    return (
      <div className="animate-rise-in">
        <ResultHeader tone="danger" title="Thanh toán chưa thành công" subtitle={message}>
          <div className="mt-4">{actions}</div>
        </ResultHeader>
      </div>
    );
  }
  return (
    <div className="animate-rise-in">
      <ResultHeader tone="danger" title="Thanh toán chưa thành công" subtitle={message} />
      <TicketStub
        className="mt-4"
        info={order.showtime}
        seats={order.seats}
        items={order.items.map((i) => `${i.name} ×${i.quantity}`)}
        amountLabel="Chưa thanh toán"
        amount={order.total}
        muted
      >
        {actions}
      </TicketStub>
    </div>
  );
}
