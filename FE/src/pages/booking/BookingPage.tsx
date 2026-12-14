import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, CreditCard, Info, TicketPercent, X } from 'lucide-react';
import { FoodPicker } from '@/components/booking/FoodPicker';
import { OrderSummary, type SummaryLine } from '@/components/booking/OrderSummary';
import { SeatMap } from '@/components/booking/SeatMap';
import { Stepper } from '@/components/booking/Stepper';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import type { CheckoutRequest, DiscountCheck, Quote, SeatMapSeat } from '@/models/types';
import { SEAT_TYPE_LABELS } from '@/models/seatTypes';
import { isApiError, errorMessage } from '@/services/apiError';
import { bookingsApi } from '@/services/bookingsApi';
import { queryKeys } from '@/services/queryKeys';
import { formatCurrency } from '@/utils/format';
import { savePendingOrder } from '@/utils/pendingOrder';
import { cn } from '@/utils/cn';
import { DiscountPickerDialog } from './DiscountPickerDialog';

const STEPS = ['Chọn ghế', 'Bắp nước', 'Thanh toán'];

const MAX_ITEMS = 20;

// Thẻ nội dung cột trái.
const CARD = 'rounded-card border border-border bg-surface p-4 shadow-card sm:p-6';

// Thẻ thông báo dưới thẻ tóm tắt (cột phải).
const NOTICE =
  'flex items-start gap-3 rounded-2xl border border-info/20 bg-info-soft px-4 py-3 text-sm leading-6 text-ink-soft';

export default function BookingPage() {
  const showtimeId = Number(useParams().showtimeId);
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  // Bản sao đồng bộ của ghế đang chọn: bấm nhanh liên tiếp vẫn kiểm tra đúng giới hạn số ghế.
  const selectedRef = useRef<Set<number>>(new Set());
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [codeInput, setCodeInput] = useState('');
  const [discount, setDiscount] = useState<DiscountCheck | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);

  // Lần tải đầu: nhả chỗ giữ của đơn trước bị bỏ dở (rời VNPay mà không thanh toán),
  // để ghế trả lại cho mọi người ngay thay vì chờ hết 15 phút.
  const holdReleased = useRef(false);
  const seatMap = useQuery({
    queryKey: queryKeys.seatMap(showtimeId),
    queryFn: async () => {
      if (!holdReleased.current) {
        holdReleased.current = true;
        await bookingsApi.releaseHold(showtimeId).catch(() => undefined);
      }
      return bookingsApi.seatMap(showtimeId);
    },
    enabled: showtimeId > 0,
    refetchInterval: step === 0 ? 30_000 : false,
  });
  const foods = useQuery({
    queryKey: queryKeys.foods,
    queryFn: bookingsApi.foods,
    staleTime: 60_000,
  });
  useDocumentTitle(seatMap.data?.showtime.movieTitle ?? 'Đặt vé');

  const seatsById = useMemo(() => {
    const map = new Map<number, { seat: SeatMapSeat; price: number; type: string | null }>();
    seatMap.data?.rows.forEach((r) =>
      r.seats.forEach((s) => map.set(s.id, { seat: s, price: r.price, type: r.type })),
    );
    return map;
  }, [seatMap.data]);

  // Ghế đã chọn nhưng vừa bị người khác đặt (sau khi làm mới sơ đồ) bị bỏ ra.
  const selectedSeats = [...selected]
    .map((id) => seatsById.get(id))
    .filter((s) => s && s.seat.state === 'available');
  const seatIds = selectedSeats.map((s) => s!.seat.id);
  const seatNames = selectedSeats
    .map((s) => s!.seat.name ?? '')
    .sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
  const items = Object.entries(quantities)
    .filter(([, q]) => q > 0)
    .map(([id, q]) => ({ foodId: Number(id), quantity: q }));
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  const request: CheckoutRequest = {
    showtimeId,
    seatIds,
    items,
    discountCode: discount?.code ?? null,
  };

  // Giá cuối cùng do BE tính (ở bước thanh toán).
  const quote = useQuery({
    queryKey: queryKeys.quote(request),
    queryFn: () => bookingsApi.quote(request),
    enabled: step === 2 && seatIds.length > 0,
    retry: false,
  });

  const checkout = useMutation({
    mutationFn: () => bookingsApi.checkout(request),
    onSuccess: (res) => {
      if (seatMap.data) savePendingOrder(seatMap.data.showtime, res);
      toast.loading('Đang chuyển tới VNPay…');
      window.location.assign(res.paymentUrl);
    },
    onError: (error) => {
      toast.error(errorMessage(error));
      if (isApiError(error) && error.code?.startsWith('seat_')) {
        seatMap.refetch();
        setStep(0);
      }
    },
  });

  const [pickerOpen, setPickerOpen] = useState(false);
  const applyCode = useMutation({
    mutationFn: (code: string) => bookingsApi.checkDiscount(code),
    onSuccess: (res) => {
      setDiscount(res);
      setCodeError(null);
      setPickerOpen(false);
      toast.success(`Đã áp dụng ${res.code}: giảm ${res.percent}%`);
    },
    onError: (error) => {
      // Chọn từ hộp thoại thì báo bằng toast, nhập tay thì báo dưới ô nhập.
      if (pickerOpen) toast.error(errorMessage(error));
      else setCodeError(errorMessage(error));
    },
  });

  if (!(showtimeId > 0)) {
    return (
      <div className="container-page pt-32">
        <ErrorState card error={new Error()} />
      </div>
    );
  }
  if (seatMap.isError) {
    return (
      <div className="container-page pt-32">
        <ErrorState card error={seatMap.error} onRetry={() => seatMap.refetch()} />
      </div>
    );
  }
  if (seatMap.isPending) {
    return (
      <div className="container-page grid gap-8 pt-28 lg:grid-cols-[1fr_380px]">
        <Skeleton className="h-[520px] w-full" />
        <Skeleton className="h-[420px] w-full" />
      </div>
    );
  }

  const { showtime, rows, maxSeatsPerBooking } = seatMap.data;

  const toggleSeat = (seat: SeatMapSeat) => {
    const next = new Set(selectedRef.current);
    if (next.has(seat.id)) next.delete(seat.id);
    else {
      // Chỉ tính ghế còn trống (ghế vừa bị người khác đặt không được tính).
      const count = [...next].filter((id) => seatsById.get(id)?.seat.state === 'available').length;
      if (count >= maxSeatsPerBooking) {
        toast.warning(`Mỗi lần đặt tối đa ${maxSeatsPerBooking} ghế.`);
        return;
      }
      next.add(seat.id);
    }
    selectedRef.current = next;
    setSelected(next);
  };

  // Ước tính tại chỗ cho bước 1-2; bước 3 dùng báo giá của BE.
  const seatsTotal = selectedSeats.reduce((sum, s) => sum + s!.price, 0);
  const foodTotal = items.reduce(
    (sum, i) => sum + (foods.data?.find((f) => f.id === i.foodId)?.price ?? 0) * i.quantity,
    0,
  );
  const q = step === 2 ? quote.data : undefined;
  const lines: SummaryLine[] = [];
  if (seatIds.length)
    lines.push({ label: `Vé xem phim × ${seatIds.length}`, amount: q?.seatsTotal ?? seatsTotal });
  if (itemCount)
    lines.push({ label: `Bắp nước × ${itemCount}`, amount: q?.foodTotal ?? foodTotal });
  const discountAmount =
    q?.discountAmount ?? Math.floor(((seatsTotal + foodTotal) * (discount?.percent ?? 0)) / 100);
  const total = q?.total ?? seatsTotal + foodTotal - discountAmount;

  const next = () => {
    if (step === 0 && !seatIds.length) return toast.warning('Vui lòng chọn ít nhất một ghế.');
    setStep((s) => Math.min(2, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const primaryAction =
    step < 2 ? (
      <Button size="lg" className="w-full" onClick={next} disabled={!seatIds.length}>
        Tiếp tục
        <ArrowRight className="h-5 w-5" />
      </Button>
    ) : (
      <Button
        size="lg"
        className="w-full"
        onClick={() => checkout.mutate()}
        loading={checkout.isPending}
        disabled={!seatIds.length || quote.isError || quote.isFetching}
      >
        <CreditCard className="h-5 w-5" />
        Thanh toán với VNPay
      </Button>
    );

  const goBack = () => {
    setStep((s) => Math.max(0, s - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="container-page pb-28 pt-24 sm:pt-28 lg:pb-0">
      <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <Link
          to={showtime.movieId ? `/movies/${showtime.movieId}` : '/movies'}
          className="inline-flex items-center gap-2 text-sm text-muted transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          Về chi tiết phim
        </Link>
        <div className="w-full max-w-xl">
          <Stepper steps={STEPS} current={step} />
        </div>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div
          className={cn(
            'min-w-0',
            // Bước thanh toán: hai thẻ riêng (mã giảm giá, tóm tắt) thay vì một thẻ chung.
            step < 2 && CARD,
          )}
        >
          {step === 0 && (
            <div className="animate-fade-in">
              <StepHeading title="Chọn ghế" badge={showtime.roomName ?? undefined} />
              <SeatMap rows={rows} selected={new Set(seatIds)} onToggle={toggleSeat} />
            </div>
          )}

          {step === 1 && (
            <div className="animate-fade-in">
              <StepHeading title="Bắp nước" badge={`Đã chọn ${itemCount}/${MAX_ITEMS} phần`} />
              {foods.isPending ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {Array.from({ length: 4 }, (_, i) => (
                    <Skeleton key={i} className="h-32" />
                  ))}
                </div>
              ) : foods.isError ? (
                <ErrorState error={foods.error} onRetry={() => foods.refetch()} />
              ) : (
                <FoodPicker
                  foods={foods.data}
                  quantities={quantities}
                  remaining={MAX_ITEMS - itemCount}
                  onChange={(id, qty) =>
                    setQuantities((prev) => ({ ...prev, [id]: Math.max(0, qty) }))
                  }
                />
              )}
            </div>
          )}

          {step === 2 && (
            <div className="animate-fade-in space-y-6">
              <div className={CARD}>
                <StepHeading
                  title="Mã giảm giá"
                  action={
                    <Button
                      size="sm"
                      variant="secondary"
                      className="-my-1.5"
                      onClick={() => setPickerOpen(true)}
                    >
                      <TicketPercent className="h-4 w-4" />
                      Mã của tôi
                    </Button>
                  }
                />
                <DiscountPickerDialog
                  open={pickerOpen}
                  onClose={() => setPickerOpen(false)}
                  appliedCode={discount?.code}
                  applyingCode={applyCode.isPending ? applyCode.variables : null}
                  onApply={(code) => applyCode.mutate(code)}
                />
                {discount ? (
                  <div className="flex items-center gap-3 rounded-2xl border border-dashed border-success/50 bg-success/[0.06] p-3 pr-4">
                    <span className="flex h-9 min-w-[52px] items-center justify-center rounded-lg bg-success px-2 font-display text-sm font-extrabold text-surface">
                      −{discount.percent}%
                    </span>
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <p className="truncate font-display text-base font-bold tracking-wide text-ink">
                        {discount.code}
                      </p>
                      <span className="shrink-0 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold leading-4 text-success">
                        Đã áp dụng
                      </span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={() => {
                        setDiscount(null);
                        setCodeInput('');
                      }}
                    >
                      <X className="h-4 w-4" />
                      Bỏ mã
                    </Button>
                  </div>
                ) : (
                  <form
                    className="flex gap-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const code = codeInput.trim();
                      if (code) applyCode.mutate(code);
                    }}
                  >
                    <div className="flex-1">
                      <Input
                        value={codeInput}
                        onChange={(e) => {
                          setCodeInput(e.target.value.toUpperCase());
                          setCodeError(null);
                        }}
                        placeholder="Nhập mã, vd: WELCOME10"
                        invalid={!!codeError}
                        aria-label="Mã giảm giá"
                        maxLength={50}
                      />
                      {codeError && (
                        <p className="mt-1.5 text-xs font-medium text-danger">{codeError}</p>
                      )}
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      loading={applyCode.isPending}
                      disabled={!codeInput.trim()}
                    >
                      Áp dụng
                    </Button>
                  </form>
                )}
              </div>

              <div className={CARD}>
                <StepHeading title="Tóm tắt đơn hàng" />
                {quote.isError ? (
                  <ErrorState error={quote.error} onRetry={() => quote.refetch()} />
                ) : (
                  <div className="space-y-4">
                    {!quote.data ? (
                      <Skeleton className="h-40 w-full rounded-2xl" />
                    ) : (
                      <>
                        <SummaryGroup
                          title="Vé xem phim"
                          count={quote.data.seats.length}
                          total={quote.data.seatsTotal}
                        >
                          {seatGroups(quote.data.seats).map((g) => (
                            <li key={g.key} className="flex items-center gap-3 px-4 py-3">
                              <span className="flex h-8 min-w-[40px] items-center justify-center rounded-lg bg-contrast/5 px-2 text-xs font-bold text-ink-soft">
                                ×{g.count}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold">
                                  Ghế {SEAT_TYPE_LABELS[g.type ?? ''] ?? g.type}
                                </p>
                                <p className="text-xs text-muted">
                                  {formatCurrency(g.price)} / ghế
                                </p>
                              </div>
                              <span className="ml-auto text-sm font-semibold">
                                {formatCurrency(g.price * g.count)}
                              </span>
                            </li>
                          ))}
                        </SummaryGroup>

                        {quote.data.items.length > 0 && (
                          <SummaryGroup
                            title="Bắp nước"
                            count={quote.data.items.reduce((n, i) => n + i.quantity, 0)}
                            total={quote.data.foodTotal}
                          >
                            {quote.data.items.map((i) => (
                              <li key={i.foodId} className="flex items-center gap-3 px-4 py-3">
                                <span className="flex h-8 min-w-[40px] items-center justify-center rounded-lg bg-contrast/5 px-2 text-xs font-bold text-ink-soft">
                                  ×{i.quantity}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold">{i.name}</p>
                                  <p className="text-xs text-muted">
                                    {formatCurrency(i.unitPrice)} / phần
                                  </p>
                                </div>
                                <span className="ml-auto text-sm font-semibold">
                                  {formatCurrency(i.amount)}
                                </span>
                              </li>
                            ))}
                          </SummaryGroup>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-24">
          <OrderSummary
            showtime={showtime}
            seatNames={seatNames}
            lines={lines}
            discount={
              discount
                ? {
                    label: `Giảm giá (${discount.code} -${discount.percent}%)`,
                    amount: discountAmount,
                  }
                : null
            }
            total={total}
            footer={
              <div className="mt-2 hidden space-y-3 lg:block">
                {step > 0 && (
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full"
                    onClick={goBack}
                    disabled={checkout.isPending}
                  >
                    <ArrowLeft className="h-5 w-5" />
                    Quay lại
                  </Button>
                )}
                {primaryAction}
              </div>
            }
          />
          {step === 0 && (
            <div className={NOTICE}>
              <Info className="mt-1 h-4 w-4 shrink-0 text-info" />
              <p>Mỗi lần đặt tối đa {maxSeatsPerBooking} ghế.</p>
            </div>
          )}
          {step === 2 && (
            <div className={NOTICE}>
              <Info className="mt-1 h-4 w-4 shrink-0 text-info" />
              <p>
                Ghế được giữ cho bạn trong 15 phút. Bạn sẽ được chuyển sang cổng VNPay để thanh
                toán.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Thanh hành động cố định trên mobile. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-canvas/95 p-4 backdrop-blur-xl lg:hidden">
        <div className="mb-3 flex items-center justify-between text-sm">
          <span className="text-muted">
            {seatNames.length ? seatNames.join(', ') : 'Chưa chọn ghế'}
          </span>
          <span className="font-display text-lg font-bold">{formatCurrency(total)}</span>
        </div>
        <div className="flex gap-3">
          {step > 0 && (
            <Button
              variant="outline"
              size="lg"
              className="w-12 shrink-0 px-0"
              onClick={goBack}
              disabled={checkout.isPending}
              aria-label="Quay lại"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          <div className="min-w-0 flex-1">{primaryAction}</div>
        </div>
      </div>
    </div>
  );
}

/** Gộp ghế theo loại + giá (vd 4 ghế thường 120.000đ, 1 ghế VIP 150.000đ); thường trước, VIP sau. */
function seatGroups(seats: Quote['seats']) {
  const map = new Map<string, { key: string; type: string | null; price: number; count: number }>();
  for (const s of seats) {
    const key = `${s.type}|${s.price}`;
    const g = map.get(key) ?? { key, type: s.type, price: s.price, count: 0 };
    g.count += 1;
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => a.price - b.price);
}

/** Một nhóm trong "Tóm tắt đơn hàng": đầu là tên nhóm + số lượng, giữa là các dòng, cuối là tổng của nhóm. */
function SummaryGroup({
  title,
  count,
  total,
  children,
}: {
  title: string;
  count: number;
  total: number;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border">
      <header className="flex items-center gap-2 border-b border-border bg-contrast/[0.03] px-4 py-2.5 font-display text-sm font-bold">
        {title}
        <span className="rounded-full bg-contrast/10 px-2 py-0.5 font-sans text-xs font-semibold leading-4 text-ink-soft">
          {count}
        </span>
      </header>
      <ul className="divide-y divide-border/60">{children}</ul>
      <footer className="flex items-center justify-between gap-3 border-t border-border bg-contrast/[0.03] px-4 py-2.5">
        <p className="eyebrow">Tổng</p>
        <p className="font-display text-sm font-extrabold">{formatCurrency(total)}</p>
      </footer>
    </section>
  );
}

/** Tiêu đề thẻ kiểu CardHeader (dải trên cùng có kẻ dưới), tràn ra sát mép thẻ bằng lề âm. */
function StepHeading({
  title,
  badge,
  action,
}: {
  title: string;
  badge?: string;
  /** Nút ở góc phải header (thay cho badge). */
  action?: ReactNode;
}) {
  return (
    <div className="-mx-4 -mt-4 mb-4 flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:-mx-6 sm:-mt-6 sm:mb-6 sm:px-6">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {action}
      {badge && (
        <span className="rounded-full border border-border-strong bg-contrast/5 px-3 py-1 text-xs font-semibold text-ink-soft">
          {badge}
        </span>
      )}
    </div>
  );
}
