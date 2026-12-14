import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CalendarClock, MapPin, ScanLine, Search, Ticket, UserCheck, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatTile } from '@/components/ui/StatTile';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import type { TicketLookup } from '@/models/types';
import { errorMessage, isApiError } from '@/services/apiError';
import { queryKeys } from '@/services/queryKeys';
import { staffApi } from '@/services/staffApi';
import { formatTime } from '@/utils/date';
import { formatNumber } from '@/utils/format';
import { TicketCheckResult } from './TicketCheckResult';

export default function CheckInPage() {
  useDocumentTitle('Soát vé');
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState('');
  const [result, setResult] = useState<TicketLookup | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const today = useQuery({
    queryKey: queryKeys.staffToday,
    queryFn: staffApi.today,
    refetchInterval: 60_000,
  });

  const lookup = useMutation({
    mutationFn: (value: string) => staffApi.lookup(value),
    onSuccess: (res) => {
      setResult(res);
      setLookupError(null);
    },
    onError: (e) => {
      setResult(null);
      setLookupError(
        isApiError(e) && e.status === 404 ? 'Không tìm thấy vé với mã này.' : errorMessage(e),
      );
    },
  });

  const checkIn = useMutation({
    mutationFn: () => staffApi.checkIn(result!.booking.ticketCode!),
    onSuccess: (res) => {
      setResult(res);
      toast.success('Đã xác nhận vào rạp.');
      qc.invalidateQueries({ queryKey: queryKeys.staffToday });
      setCode('');
      inputRef.current?.focus();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <PageHeader
        title="Soát vé"
        description="Nhập mã vé của khách để kiểm tra và xác nhận vào rạp."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Suất chiếu hôm nay"
          value={today.data ? formatNumber(today.data.showtimesToday) : '…'}
          icon={<CalendarClock className="h-5 w-5" />}
          tone="info"
        />
        <StatTile
          label="Vé đã bán"
          value={today.data ? formatNumber(today.data.ticketsToday) : '…'}
          icon={<Ticket className="h-5 w-5" />}
          tone="gold"
        />
        <StatTile
          label="Đã vào rạp"
          value={today.data ? formatNumber(today.data.checkedInToday) : '…'}
          icon={<UserCheck className="h-5 w-5" />}
          tone="success"
        />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Card className="relative overflow-hidden">
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/15 blur-3xl" />
            <CardHeader className="relative" title="Kiểm tra vé" />
            <div className="p-5">
              <form
                className="relative flex flex-col gap-3 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const value = code.trim().toUpperCase();
                  if (value) lookup.mutate(value);
                }}
              >
                <div className="flex-1">
                  <Input
                    ref={inputRef}
                    autoFocus
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Nhập mã vé, vd: MT8K2Q7L"
                    leftIcon={<ScanLine className="h-4 w-4" />}
                    className="font-mono tracking-widest placeholder:font-sans placeholder:tracking-normal"
                    aria-label="Nhập mã vé, vd: MT8K2Q7L"
                    maxLength={32}
                  />
                </div>
                <Button type="submit" loading={lookup.isPending} disabled={!code.trim()}>
                  <Search className="h-4 w-4" />
                  Kiểm tra
                </Button>
              </form>
              {lookupError && (
                <p className="relative mt-4 flex items-center gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
                  <XCircle className="h-4 w-4" />
                  {lookupError}
                </p>
              )}
            </div>
          </Card>

          {result && (
            <TicketCheckResult
              result={result}
              onCheckIn={() => checkIn.mutate()}
              checkingIn={checkIn.isPending}
            />
          )}
        </div>

        <Card>
          <CardHeader title="Suất chiếu sắp tới" />
          <div className="p-4">
            {today.isPending ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-16" />
                ))}
              </div>
            ) : today.isError ? (
              <ErrorState error={today.error} onRetry={() => today.refetch()} />
            ) : today.data.upcoming.length === 0 ? (
              <EmptyState title="Không còn suất chiếu nào trong hôm nay." />
            ) : (
              <ul className="space-y-3">
                {today.data.upcoming.map((x) => {
                  const pct = x.booked ? (x.checkedIn / x.booked) * 100 : 0;
                  return (
                    <li
                      key={x.id}
                      className="flex gap-4 rounded-2xl border border-border bg-surface-raised/60 p-3 transition hover:border-border-strong"
                    >
                      {/* Khối giờ: giờ bắt đầu đậm, giờ kết thúc nhỏ bên dưới */}
                      <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-primary-soft py-2">
                        <span className="font-display text-base font-bold tabular-nums leading-5 text-primary">
                          {formatTime(x.startTime)}
                        </span>
                        <span className="mt-0.5 text-[11px] tabular-nums text-muted">
                          {formatTime(x.endTime)}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1 py-0.5">
                        <p
                          className="truncate font-display font-bold leading-5 text-ink"
                          title={x.movieTitle ?? undefined}
                        >
                          {x.movieTitle}
                        </p>
                        <p className="mt-1.5 flex items-center gap-1 text-xs leading-4 text-muted">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {x.cinemaName} · {x.roomName}
                          </span>
                        </p>
                        {x.booked > 0 ? (
                          <div className="mt-1.5 flex h-4 items-center gap-3">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-contrast/5">
                              <div
                                className="h-full rounded-full bg-success"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold tabular-nums text-ink-soft">
                              <UserCheck className="h-3.5 w-3.5" />
                              {x.checkedIn}/{x.booked}
                            </span>
                          </div>
                        ) : (
                          <p className="mt-1.5 text-xs italic leading-4 text-muted">
                            Chưa có khách đặt vé
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
