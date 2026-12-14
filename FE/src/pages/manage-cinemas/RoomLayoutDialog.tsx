import type { ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Armchair, Ban, Plus } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatTile } from '@/components/ui/StatTile';
import type { LayoutSeat, SeatStatus } from '@/models/types';
import { errorMessage } from '@/services/apiError';
import { manageApi } from '@/services/manageApi';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/utils/cn';

/** Sơ đồ ghế của một phòng: bấm ghế để bật/tắt, nút + để thêm ghế vào cuối hàng. */
export function RoomLayoutDialog({
  roomId,
  onClose,
}: {
  roomId: number | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const layout = useQuery({
    queryKey: queryKeys.roomLayout(roomId ?? 0),
    queryFn: () => manageApi.roomLayout(roomId!),
    enabled: !!roomId,
  });

  const refresh = () => {
    if (roomId) qc.invalidateQueries({ queryKey: queryKeys.roomLayout(roomId) });
    qc.invalidateQueries({ queryKey: queryKeys.cinemas });
    qc.invalidateQueries({ queryKey: queryKeys.rooms });
  };

  const toggle = useMutation({
    mutationFn: (seat: LayoutSeat) =>
      manageApi.setSeatStatus(
        seat.id,
        (seat.status === 'Inactive' ? 'Available' : 'Inactive') as SeatStatus,
      ),
    onSuccess: () => {
      toast.success('Đã cập nhật ghế.');
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const addSeat = useMutation({
    mutationFn: (rowId: number) => manageApi.addSeat(rowId),
    onSuccess: () => {
      toast.success('Đã thêm ghế.');
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const room = layout.data;
  const total = room?.rows.reduce((s, r) => s + r.seats.length, 0) ?? 0;
  const inactive =
    room?.rows.reduce((s, r) => s + r.seats.filter((x) => x.status === 'Inactive').length, 0) ?? 0;

  return (
    <Dialog
      open={!!roomId}
      onClose={onClose}
      size="xl"
      title={room ? `Sơ đồ ghế · ${room.name}` : 'Sơ đồ ghế'}
      description="Bấm vào ghế để bật/tắt. Ghế tắt sẽ không bán cho khách."
    >
      {layout.isError ? (
        <ErrorState error={layout.error} onRetry={() => layout.refetch()} />
      ) : !room ? (
        <Skeleton className="h-[420px] w-full" />
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <StatTile
              tone="success"
              label="Đang bán"
              value={total - inactive}
              icon={<Armchair className="h-5 w-5" />}
              hint={`trên tổng ${total} ghế`}
            />
            <StatTile
              label="Đã tắt"
              value={inactive}
              icon={<Ban className="h-5 w-5" />}
              hint="Không bán cho khách"
            />
          </div>
          <div className="rounded-2xl border border-border bg-surface-raised/40 p-5 sm:p-8">
            <div className="mx-auto mb-8 max-w-xl">
              <div className="screen-curve h-2.5 w-full" />
              <p className="mt-3 text-center text-xs font-semibold tracking-[0.5em] text-muted">
                MÀN HÌNH
              </p>
            </div>
            <div className="overflow-x-auto pb-2">
              <div className="mx-auto flex w-max flex-col gap-2.5">
                {room.rows.map((row) => {
                  const vip = row.type?.toUpperCase() === 'VIP';
                  return (
                    <div key={row.id} className="flex items-center gap-3">
                      <span
                        className={cn('w-6 text-xs font-bold', vip ? 'text-gold' : 'text-muted')}
                      >
                        {row.name}
                      </span>
                      <div className="flex gap-1.5">
                        {row.seats.map((seat) => {
                          const off = seat.status === 'Inactive';
                          return (
                            <button
                              key={seat.id}
                              type="button"
                              onClick={() => toggle.mutate(seat)}
                              disabled={toggle.isPending}
                              title={`${seat.name} · ${off ? 'Đã tắt' : 'Đang bán'}`}
                              aria-label={`${seat.name} · ${off ? 'Đã tắt' : 'Đang bán'}`}
                              className={cn(
                                'flex h-9 w-9 items-center justify-center rounded-b-md rounded-t-xl text-[10px] font-semibold transition hover:-translate-y-0.5',
                                off &&
                                  'border border-dashed border-contrast/20 bg-transparent text-contrast/30 line-through',
                                !off &&
                                  !vip &&
                                  'bg-seat-regular text-ink-soft ring-1 ring-inset ring-contrast/10 hover:ring-primary',
                                !off &&
                                  vip &&
                                  'bg-seat-vip text-gold ring-1 ring-inset ring-gold/40 hover:ring-primary',
                              )}
                            >
                              {seat.name?.replace(row.name ?? '', '')}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => addSeat.mutate(row.id)}
                          disabled={addSeat.isPending}
                          title="Thêm ghế vào hàng"
                          aria-label={`Thêm ghế vào hàng ${row.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-dashed border-border-strong text-muted transition hover:border-primary hover:text-primary"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs text-ink-soft">
              <Legend className="bg-seat-regular ring-1 ring-inset ring-contrast/10">
                Ghế thường
              </Legend>
              <Legend className="bg-seat-vip ring-1 ring-inset ring-gold/40">Ghế VIP</Legend>
              <Legend className="border border-dashed border-contrast/20">Đã tắt</Legend>
              <Legend
                className="rounded-md border border-dashed border-border-strong"
                icon={<Plus className="h-3 w-3 text-muted" />}
              >
                Thêm ghế
              </Legend>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}

/** Ô chú thích: mẫu ghế thu nhỏ kèm nhãn. */
function Legend({
  className,
  icon,
  children,
}: {
  className: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={cn('flex h-5 w-5 items-center justify-center rounded-b rounded-t-lg', className)}
      >
        {icon}
      </span>
      {children}
    </span>
  );
}
