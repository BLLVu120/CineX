import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CalendarClock, ChevronLeft, ChevronRight, Clock, Plus, Ticket } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useNow } from '@/hooks/useNow';
import type { Room, Showtime } from '@/models/types';
import { manageApi } from '@/services/manageApi';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/utils/cn';
import {
  addDays,
  formatDate,
  formatDayMonth,
  formatTime,
  minutesOf,
  toIsoDate,
  today,
  weekStartOf,
  weekdayShortOf,
} from '@/utils/date';
import { ShowtimeDialog, type ShowtimeDialogState } from './ShowtimeDialog';

const HOUR_PX = 56;

interface Placed {
  showtime: Showtime;
  start: number;
  end: number;
  lane: number;
  lanes: number;
}
// Bảng màu theo phim (gán theo mã phim, cố định giữa các tuần).
const tones = [
  { bar: 'bg-primary', bg: 'bg-primary/15' },
  { bar: 'bg-series-1', bg: 'bg-series-1/15' },
  { bar: 'bg-series-2', bg: 'bg-series-2/15' },
  { bar: 'bg-series-3', bg: 'bg-series-3/15' },
  { bar: 'bg-series-4', bg: 'bg-series-4/15' },
  { bar: 'bg-series-5', bg: 'bg-series-5/15' },
];

export default function ShowtimesPage() {
  useDocumentTitle('Lịch chiếu');
  const now = useNow(60_000);
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<ShowtimeDialogState>(null);
  const rooms = useQuery({ queryKey: queryKeys.rooms, queryFn: manageApi.rooms });
  const roomId = Number(params.get('room')) || null;
  const weekStart = weekStartOf(params.get('week') ?? today());

  const setParam = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(key, value);
        return next;
      },
      { replace: true },
    );

  useEffect(() => {
    if (!roomId && rooms.data?.length) setParam('room', String(rooms.data[0]!.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rooms.data, roomId]);

  const week = useQuery({
    queryKey: queryKeys.roomWeek(roomId ?? 0, weekStart),
    queryFn: () => manageApi.roomWeek(roomId!, weekStart),
    enabled: !!roomId,
    placeholderData: keepPreviousData,
  });

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const showtimes = useMemo(() => week.data?.showtimes ?? [], [week.data]);
  const startHour = Math.min(8, ...showtimes.map((x) => Math.floor(minutesOf(x.startTime) / 60)));
  const endHour = 24;
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);

  // Mỗi ngày: xếp các suất chồng giờ vào các làn cạnh nhau (dữ liệu cũ có thể bị chồng).
  const byDay = useMemo(() => {
    const map = new Map<string, Placed[]>();
    const days = new Map<string, Showtime[]>();
    showtimes.forEach((x) => days.set(x.date, [...(days.get(x.date) ?? []), x]));
    for (const [date, list] of days) {
      const sorted = list
        .map((x) => {
          const start = minutesOf(x.startTime);
          return {
            showtime: x,
            start,
            end: Math.max(minutesOf(x.endTime), start + 30),
            lane: 0,
            lanes: 1,
          };
        })
        .sort((a, b) => a.start - b.start);
      let cluster: Placed[] = [];
      let clusterEnd = -1;
      const flush = () =>
        cluster.forEach((p) => (p.lanes = Math.max(...cluster.map((c) => c.lane)) + 1));
      for (const p of sorted) {
        if (p.start >= clusterEnd) {
          flush();
          cluster = [];
        }
        const laneEnds = cluster.reduce<number[]>(
          (acc, c) => ((acc[c.lane] = Math.max(acc[c.lane] ?? 0, c.end)), acc),
          [],
        );
        const free = laneEnds.findIndex((end) => end <= p.start);
        p.lane = free === -1 ? laneEnds.length : free;
        cluster.push(p);
        clusterEnd = Math.max(clusterEnd, p.end);
      }
      flush();
      map.set(date, sorted);
    }
    return map;
  }, [showtimes]);

  const grouped = useMemo(() => {
    const map = new Map<string, Room[]>();
    rooms.data?.forEach((r) =>
      map.set(r.cinemaName ?? '', [...(map.get(r.cinemaName ?? '') ?? []), r]),
    );
    return [...map.entries()];
  }, [rooms.data]);

  const nowDate = toIsoDate(new Date(now));
  const nowMinutes = new Date(now).getHours() * 60 + new Date(now).getMinutes();
  const isPast = (date: string, time: string) =>
    date < nowDate || (date === nowDate && minutesOf(time) <= nowMinutes);

  const openCreate = (date: string, minutes?: number) => {
    let m = minutes ?? 9 * 60;
    if (date === nowDate) m = Math.max(m, Math.ceil((nowMinutes + 15) / 15) * 15);
    m = Math.min(m, 23 * 60);
    setDialog({
      mode: 'create',
      date,
      startTime: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`,
    });
  };

  if (rooms.isError) return <ErrorState card error={rooms.error} onRetry={() => rooms.refetch()} />;

  return (
    <>
      <PageHeader
        title="Lịch chiếu"
        description="Xếp lịch tuần cho từng phòng, các suất cách nhau ít nhất 15 phút."
        actions={
          roomId && (
            <Button onClick={() => openCreate(weekStart < nowDate ? nowDate : weekStart)}>
              <Plus className="h-4 w-4" />
              Thêm suất chiếu
            </Button>
          )
        }
      />

      {rooms.data && rooms.data.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarClock className="h-6 w-6" />}
            title="Chưa có phòng chiếu. Hãy tạo rạp và phòng trước."
          />
        </Card>
      ) : (
        <>
          {/* Chọn phòng: thẻ riêng, nhãn bên trái, ô chọn bên phải */}
          <Card className="mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0">
              <p className="font-display text-lg font-bold text-ink">Phòng chiếu</p>
              <p className="mt-0.5 text-[13px] text-muted">Chọn phòng để xem và xếp lịch chiếu.</p>
            </div>
            <Select
              className="sm:w-72"
              value={roomId ?? ''}
              onChange={(e) => setParam('room', e.target.value)}
              aria-label="Phòng chiếu"
              disabled={rooms.isPending}
            >
              {grouped.map(([cinema, list]) => (
                <optgroup key={cinema} label={cinema}>
                  {list.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                      {!r.isActive && ' (tạm ngưng)'}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Card>

          <Card className="overflow-hidden">
            {/* Thanh tuần: khoảng ngày + số suất bên trái, nút chuyển tuần bên phải */}
            <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <p className="font-display font-bold text-ink">
                  {formatDate(weekStart)} ~ {formatDate(addDays(weekStart, 6))}
                </p>
                <Badge tone="primary" className="h-6 pb-0 pt-px">
                  {showtimes.length} suất
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => setParam('week', addDays(weekStart, -7))}
                  aria-label="Tuần trước"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-10"
                  onClick={() => setParam('week', weekStartOf(today()))}
                >
                  Tuần này
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => setParam('week', addDays(weekStart, 7))}
                  aria-label="Tuần sau"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {week.isError ? (
              <ErrorState error={week.error} onRetry={() => week.refetch()} />
            ) : !week.data ? (
              <Skeleton className="m-4 h-[600px]" />
            ) : (
              <div
                className={cn(
                  'overflow-x-auto transition-opacity',
                  week.isPlaceholderData && 'opacity-60',
                )}
              >
                <div className="grid min-w-[920px] grid-cols-[64px_repeat(7,1fr)]">
                  <div />
                  {days.map((d) => (
                    <div
                      key={d}
                      className={cn(
                        'flex items-baseline justify-between gap-2 border-b border-l border-border px-3 py-3',
                        d === nowDate && 'bg-primary/[0.07]',
                      )}
                    >
                      <p
                        className={cn(
                          'text-xs font-semibold uppercase',
                          d === nowDate ? 'text-primary' : 'text-muted',
                        )}
                      >
                        {weekdayShortOf(d)}
                      </p>
                      <p
                        className={cn(
                          'font-display text-base font-bold',
                          d === nowDate && 'text-primary',
                        )}
                      >
                        {formatDayMonth(d)}
                      </p>
                    </div>
                  ))}

                  <div className="relative">
                    {hours.map((h) => (
                      <div key={h} className="relative" style={{ height: HOUR_PX }}>
                        {/* Nhãn giờ căn giữa cột, ngang hàng vạch kẻ của giờ đó. */}
                        <div className="absolute inset-x-0 top-0 flex -translate-y-1/2 justify-center">
                          <span className="text-[11px] tabular-nums leading-none text-muted">
                            {String(h).padStart(2, '0')}:00
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  {days.map((d) => (
                    <div
                      key={d}
                      className={cn(
                        'relative border-l border-border',
                        d === nowDate && 'bg-primary/[0.04]',
                        d < nowDate && 'bg-contrast/[0.03]',
                      )}
                      style={{ height: hours.length * HOUR_PX }}
                      onDoubleClick={(e) => {
                        if (d < nowDate) return;
                        const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                        openCreate(d, startHour * 60 + Math.floor((y / HOUR_PX) * 4) * 15);
                      }}
                    >
                      {hours.map((h) => (
                        <div
                          key={h}
                          className="border-t border-contrast/[0.08]"
                          style={{ height: HOUR_PX }}
                        />
                      ))}
                      {d === nowDate && nowMinutes >= startHour * 60 && (
                        <div
                          className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-primary"
                          style={{ top: ((nowMinutes - startHour * 60) / 60) * HOUR_PX }}
                        >
                          <span className="absolute -left-1 -top-[5px] h-2 w-2 rounded-full bg-primary" />
                        </div>
                      )}
                      {(byDay.get(d) ?? []).map(({ showtime: x, start, end, lane, lanes }) => {
                        const past = isPast(x.date, x.startTime);
                        const tone = tones[(x.movieId ?? 0) % tones.length]!;
                        return (
                          <button
                            key={x.id}
                            type="button"
                            onClick={() => !past && setDialog({ mode: 'edit', showtime: x })}
                            className={cn(
                              'absolute z-10 flex flex-col overflow-hidden rounded-lg py-1.5 pl-3 pr-2 text-left ring-1 ring-inset ring-contrast/5 transition',
                              tone.bg,
                              past
                                ? 'cursor-default opacity-45'
                                : 'hover:z-20 hover:ring-contrast/20 hover:brightness-125',
                            )}
                            style={{
                              top: ((start - startHour * 60) / 60) * HOUR_PX + 1,
                              height: ((end - start) / 60) * HOUR_PX - 2,
                              left: `calc(${(lane / lanes) * 100}% + 4px)`,
                              width: `calc(${100 / lanes}% - 8px)`,
                            }}
                            title={`${x.movieTitle} · ${formatTime(x.startTime)}-${formatTime(x.endTime)}`}
                          >
                            <span className={cn('absolute inset-y-0 left-0 w-1', tone.bar)} />
                            <p className="line-clamp-2 text-xs font-semibold leading-4 text-ink">
                              {x.movieTitle}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] leading-4 text-ink-soft">
                              <Clock className="h-3 w-3 shrink-0" />
                              {formatTime(x.startTime)} ~ {formatTime(x.endTime)}
                            </p>
                            {x.bookedSeats > 0 && (
                              <span className="mt-auto inline-flex items-center gap-1 self-start rounded-full bg-contrast/10 px-1.5 py-0.5 text-[10px] font-semibold leading-3 text-ink-soft">
                                <Ticket className="h-3 w-3" />
                                {x.bookedSeats} vé
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </>
      )}
      {roomId && <ShowtimeDialog roomId={roomId} state={dialog} onClose={() => setDialog(null)} />}
    </>
  );
}
