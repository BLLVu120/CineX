import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { ReactNode } from 'react';
import {
  Activity,
  Armchair,
  Building2,
  DoorOpen,
  Info,
  Landmark,
  LayoutGrid,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { errorMessage } from '@/services/apiError';
import { manageApi } from '@/services/manageApi';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/utils/cn';
import { CreateCinemaDialog, CreateRoomDialog } from './CinemaDialogs';
import { RoomLayoutDialog } from './RoomLayoutDialog';

/** Nhãn trạng thái rạp. */
const CINEMA_STATUS_LABELS: Record<string, string> = {
  Active: 'Đang hoạt động',
  Inactive: 'Tạm ngưng',
};

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export default function CinemasPage() {
  useDocumentTitle('Rạp & phòng chiếu');
  const [params, setParams] = useSearchParams();
  const selectedId = Number(params.get('cinema')) || null;
  const [creatingCinema, setCreatingCinema] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [roomFor, setRoomFor] = useState<number | null>(null);
  const [layoutRoom, setLayoutRoom] = useState<number | null>(null);
  const [deletingCinema, setDeletingCinema] = useState(false);
  const [deletingRoom, setDeletingRoom] = useState<{ id: number; name: string | null } | null>(
    null,
  );

  const cinemas = useQuery({ queryKey: queryKeys.cinemas, queryFn: manageApi.cinemas });
  const select = (id: number) => setParams({ cinema: String(id) }, { replace: true });

  useEffect(() => {
    if (!selectedId && cinemas.data?.length) select(cinemas.data[0]!.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cinemas.data, selectedId]);

  const rooms = useQuery({
    queryKey: queryKeys.cinemaRooms(selectedId ?? 0),
    queryFn: () => manageApi.cinemaRooms(selectedId!),
    enabled: !!selectedId,
  });
  const selected = cinemas.data?.find((x) => x.id === selectedId);

  const qc = useQueryClient();
  const setRoomStatus = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      manageApi.setRoomStatus(id, isActive),
    onSuccess: (room) => {
      toast.success(room.isActive ? `Đã mở lại ${room.name}.` : `Đã tạm ngưng ${room.name}.`);
      qc.invalidateQueries({ queryKey: queryKeys.cinemas });
      qc.invalidateQueries({ queryKey: queryKeys.rooms });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const removeRoom = useMutation({
    mutationFn: (id: number) => manageApi.deleteRoom(id),
    onSuccess: () => {
      toast.success(`Đã xóa ${deletingRoom?.name ?? 'phòng'}.`);
      setDeletingRoom(null);
      qc.invalidateQueries({ queryKey: queryKeys.cinemas });
      qc.invalidateQueries({ queryKey: queryKeys.rooms });
    },
    onError: (e) => {
      setDeletingRoom(null);
      toast.error(errorMessage(e));
    },
  });
  const removeCinema = useMutation({
    mutationFn: (id: number) => manageApi.deleteCinema(id),
    onSuccess: () => {
      toast.success(`Đã xóa rạp ${selected?.name ?? ''}.`);
      setDeletingCinema(false);
      setParams({}, { replace: true });
      qc.invalidateQueries({ queryKey: queryKeys.cinemas });
      qc.invalidateQueries({ queryKey: queryKeys.rooms });
    },
    onError: (e) => {
      setDeletingCinema(false);
      toast.error(errorMessage(e));
    },
  });

  return (
    <>
      <PageHeader
        title="Rạp & phòng chiếu"
        description="Quản lý cụm rạp, phòng chiếu và sơ đồ ghế."
        actions={
          <Button onClick={() => setCreatingCinema(true)}>
            <Plus className="h-4 w-4" />
            Thêm rạp
          </Button>
        }
      />
      {cinemas.isError ? (
        <ErrorState card error={cinemas.error} onRetry={() => cinemas.refetch()} />
      ) : (
        <>
          {/* Chọn rạp: thẻ riêng, nhãn bên trái, ô chọn bên phải */}
          <Card className="mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0">
              <p className="font-display text-lg font-bold text-ink">Rạp chiếu</p>
              <p className="mt-0.5 text-[13px] text-muted">
                Chọn rạp để xem thông tin và phòng chiếu.
              </p>
            </div>
            <Select
              className="sm:w-72"
              value={selectedId ?? ''}
              onChange={(e) => select(Number(e.target.value))}
              aria-label="Rạp chiếu"
              disabled={cinemas.isPending || !cinemas.data?.length}
            >
              {!cinemas.data?.length && <option value="">Chưa có rạp nào</option>}
              {cinemas.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Card>

          {cinemas.isPending ? (
            <Skeleton className="h-72" />
          ) : cinemas.data.length === 0 ? (
            <Card>
              <EmptyState icon={<Building2 className="h-6 w-6" />} title="Chưa có rạp nào" />
            </Card>
          ) : (
            <Card>
              <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <h2 className="truncate font-display text-base font-bold text-ink">
                    {selected?.name ?? 'Chọn một rạp để xem phòng chiếu'}
                  </h2>
                  {selected && (
                    <Badge tone="primary" className="h-6 pb-0 pt-px">
                      {selected.roomCount} phòng
                    </Badge>
                  )}
                </div>
                {selected && (
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-10"
                      onClick={() => setShowInfo(true)}
                    >
                      <Info className="h-4 w-4" />
                      Thông tin rạp
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-10"
                      onClick={() => setRoomFor(selected.id)}
                    >
                      <Plus className="h-4 w-4" />
                      Thêm phòng
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-10 border-danger/40 text-danger hover:border-danger hover:bg-danger-soft hover:text-danger"
                      onClick={() => setDeletingCinema(true)}
                    >
                      <Trash2 className="h-4 w-4" />
                      Xóa rạp
                    </Button>
                  </div>
                )}
              </div>
              {!selectedId ? (
                <EmptyState title="Chọn một rạp để xem phòng chiếu" />
              ) : rooms.isPending ? (
                <div className="space-y-3 p-5">
                  {Array.from({ length: 3 }, (_, i) => (
                    <Skeleton key={i} className="h-14" />
                  ))}
                </div>
              ) : rooms.isError ? (
                <ErrorState error={rooms.error} onRetry={() => rooms.refetch()} />
              ) : rooms.data.length === 0 ? (
                <EmptyState
                  icon={<DoorOpen className="h-6 w-6" />}
                  title="Rạp chưa có phòng chiếu"
                />
              ) : (
                <Table className="min-w-[880px] table-fixed">
                  <thead>
                    <tr>
                      <Th className="pl-5">Phòng</Th>
                      <Th className="w-[12%]">Ghế thường</Th>
                      <Th className="w-[12%]">Ghế VIP</Th>
                      <Th className="w-[14%]">Ghế hoạt động</Th>
                      <Th className="w-[15%]">Trạng thái</Th>
                      <Th className="w-[17rem] pr-5 text-right">Thao tác</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rooms.data.map((room) => {
                      return (
                        <Tr key={room.id}>
                          <Td className="pl-5">
                            <span className="font-semibold text-ink">{room.name}</span>
                          </Td>
                          <Td className="whitespace-nowrap tabular-nums">
                            {room.seatCount - room.vipSeatCount} ghế
                          </Td>
                          <Td className="whitespace-nowrap tabular-nums">
                            {room.vipSeatCount} ghế
                          </Td>
                          <Td className="whitespace-nowrap tabular-nums">
                            {room.activeSeatCount}/
                            <b className="font-semibold text-ink">{room.seatCount}</b> ghế
                          </Td>
                          <Td>
                            <div className="flex items-center gap-2.5">
                              <Switch
                                checked={room.isActive}
                                onChange={(v) => setRoomStatus.mutate({ id: room.id, isActive: v })}
                                disabled={setRoomStatus.isPending}
                                label={`${room.isActive ? 'Tạm ngưng' : 'Mở lại'} ${room.name ?? 'phòng'}`}
                              />
                              <span
                                className={cn(
                                  'whitespace-nowrap text-xs font-semibold',
                                  room.isActive ? 'text-success' : 'text-muted',
                                )}
                              >
                                {room.isActive ? 'Hoạt động' : 'Tạm ngưng'}
                              </span>
                            </div>
                          </Td>
                          <Td className="whitespace-nowrap pr-5 text-right">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setLayoutRoom(room.id)}
                            >
                              <LayoutGrid className="h-4 w-4" />
                              Sơ đồ ghế
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="ml-2 border-danger/40 text-danger hover:border-danger hover:bg-danger-soft hover:text-danger"
                              onClick={() => setDeletingRoom({ id: room.id, name: room.name })}
                            >
                              <Trash2 className="h-4 w-4" />
                              Xóa
                            </Button>
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              )}
            </Card>
          )}
        </>
      )}
      <CreateCinemaDialog
        open={creatingCinema}
        onClose={() => setCreatingCinema(false)}
        onCreated={select}
      />
      <Dialog
        open={showInfo && !!selected}
        onClose={() => setShowInfo(false)}
        title="Thông tin rạp"
      >
        <ul className="grid gap-3">
          <InfoRow
            icon={<Building2 className="h-5 w-5" />}
            label="Tên rạp"
            value={selected?.name}
          />
          <InfoRow
            icon={<MapPin className="h-5 w-5" />}
            label="Địa chỉ"
            value={selected?.location}
          />
          <InfoRow
            icon={<Landmark className="h-5 w-5" />}
            label="Thành phố"
            value={selected?.city}
          />
          <InfoRow
            icon={<Armchair className="h-5 w-5" />}
            label="Ghế hoạt động"
            value={
              rooms.data
                ? `${sum(rooms.data.map((r) => r.activeSeatCount))}/${sum(rooms.data.map((r) => r.seatCount))} ghế`
                : null
            }
          />
          <InfoRow
            icon={<Activity className="h-5 w-5" />}
            label="Trạng thái"
            value={
              selected?.status ? (CINEMA_STATUS_LABELS[selected.status] ?? selected.status) : null
            }
          />
        </ul>
      </Dialog>
      <ConfirmDialog
        open={deletingCinema && !!selected}
        title="Xóa rạp?"
        message={`“${selected?.name ?? ''}” sẽ bị xóa vĩnh viễn. Chỉ xóa được rạp chưa có phòng chiếu và chưa phát sinh doanh thu.`}
        confirmLabel="Xóa"
        loading={removeCinema.isPending}
        onConfirm={() => selected && removeCinema.mutate(selected.id)}
        onClose={() => setDeletingCinema(false)}
      />
      <ConfirmDialog
        open={!!deletingRoom}
        title="Xóa phòng chiếu?"
        message={`“${deletingRoom?.name ?? ''}” cùng sơ đồ ghế sẽ bị xóa vĩnh viễn. Phòng đã có suất chiếu sẽ không xóa được, hãy chuyển sang Tạm ngưng.`}
        confirmLabel="Xóa"
        loading={removeRoom.isPending}
        onConfirm={() => deletingRoom && removeRoom.mutate(deletingRoom.id)}
        onClose={() => setDeletingRoom(null)}
      />
      <CreateRoomDialog cinemaId={roomFor} onClose={() => setRoomFor(null)} />
      <RoomLayoutDialog roomId={layoutRoom} onClose={() => setLayoutRoom(null)} />
    </>
  );
}

/** Ô thông tin như ở trang hồ sơ: icon, nhãn nhỏ phía trên, giá trị đậm phía dưới. */
function InfoRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string | null | undefined;
}) {
  return (
    <li className="flex min-w-0 items-center gap-4 rounded-2xl border border-border bg-surface-raised/60 p-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p
          className={cn(
            'mt-0.5 break-words font-semibold',
            value ? 'text-ink' : 'italic text-muted',
          )}
          title={value ?? undefined}
        >
          {value || 'Chưa cập nhật'}
        </p>
      </div>
    </li>
  );
}
