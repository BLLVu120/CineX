import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Clock, Trash2 } from 'lucide-react';
import { Duration } from '@/components/Duration';
import { MoviePoster } from '@/components/MoviePoster';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import type { Showtime } from '@/models/types';
import { errorMessage } from '@/services/apiError';
import { manageApi } from '@/services/manageApi';
import { queryKeys } from '@/services/queryKeys';
import { minutesOf, today } from '@/utils/date';

export type ShowtimeDialogState =
  { mode: 'create'; date: string; startTime: string } | { mode: 'edit'; showtime: Showtime } | null;

/** Quảng cáo trước phim, cộng vào giờ kết thúc (khớp ShowtimePolicy.AdTime ở BE). */
const AD_MINUTES = 15;

function addMinutes(time: string, minutes: number): string {
  const total = minutesOf(time) + minutes;
  if (total >= 24 * 60) return '—';
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function ShowtimeDialog({
  roomId,
  state,
  onClose,
}: {
  roomId: number;
  state: ShowtimeDialogState;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const movies = useQuery({
    queryKey: queryKeys.movieOptions,
    queryFn: manageApi.movieOptions,
    staleTime: 60_000,
  });
  const [movieId, setMovieId] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [autoFill, setAutoFill] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!state) return;
    setError(null);
    setAutoFill(false);
    if (state.mode === 'create') {
      setMovieId('');
      setDate(state.date);
      setStartTime(state.startTime);
    } else {
      setMovieId(state.showtime.movieId ? String(state.showtime.movieId) : '');
      setDate(state.showtime.date);
      setStartTime(state.showtime.startTime.slice(0, 5));
    }
  }, [state]);

  const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.room(roomId) });

  const save = useMutation({
    mutationFn: async () => {
      const body = { movieId: Number(movieId), date, startTime };
      if (state?.mode === 'edit') {
        await manageApi.updateShowtime(state.showtime.id, body);
        return null;
      }
      return manageApi.createShowtimes({ ...body, roomId, autoFill });
    },
    onSuccess: (res) => {
      toast.success(
        res
          ? res.skipped
            ? `Đã tạo ${res.created} suất (bỏ qua ${res.skipped} suất trùng giờ).`
            : `Đã tạo ${res.created} suất chiếu.`
          : 'Đã cập nhật suất chiếu.',
      );
      invalidate();
      onClose();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: () => manageApi.deleteShowtime((state as { showtime: Showtime }).showtime.id),
    onSuccess: () => {
      toast.success('Đã xóa suất chiếu.');
      setConfirmDelete(false);
      invalidate();
      onClose();
    },
    onError: (e) => {
      setConfirmDelete(false);
      setError(errorMessage(e));
    },
  });

  const movie = movies.data?.find((m) => String(m.id) === movieId);
  const submit = () => {
    if (!movieId) return setError('Chọn phim');
    if (!date) return setError('Chọn ngày');
    if (!startTime) return setError('Chọn giờ bắt đầu');
    setError(null);
    save.mutate();
  };
  const editing = state?.mode === 'edit';

  return (
    <>
      <Dialog
        open={!!state}
        onClose={onClose}
        title={editing ? 'Sửa suất chiếu' : 'Thêm suất chiếu'}
        locked={save.isPending}
        footer={
          <>
            {editing && (
              <Button
                variant="outline"
                className="mr-auto border-danger/50 text-danger hover:border-danger hover:bg-danger-soft hover:text-danger"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-4 w-4" />
                Xóa
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>
              Hủy
            </Button>
            <Button onClick={submit} loading={save.isPending}>
              {editing ? 'Lưu' : 'Tạo mới'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Phim" htmlFor="st-movie" required>
            <Select id="st-movie" value={movieId} onChange={(e) => setMovieId(e.target.value)}>
              <option value="">Chọn phim</option>
              {movies.data?.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.durationMinutes}′)
                </option>
              ))}
            </Select>
          </FormField>
          {movie && (
            <div className="relative flex items-center gap-4 overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-surface-raised to-surface p-3">
              <MoviePoster
                src={movie.poster}
                alt={movie.title}
                className="w-14 shrink-0 rounded-lg shadow-card"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-base font-bold text-ink">{movie.title}</p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                  <Clock className="h-3.5 w-3.5 shrink-0 -translate-y-[0.5px]" />
                  <Duration minutes={movie.durationMinutes} />
                </p>
              </div>
              <div className="shrink-0 rounded-xl bg-contrast/5 px-3 py-2 text-center">
                <p className="font-display text-base font-bold tabular-nums text-ink">
                  {startTime || '--:--'} ~{' '}
                  {startTime && movie.durationMinutes
                    ? addMinutes(startTime, movie.durationMinutes + AD_MINUTES)
                    : '--:--'}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">Gồm {AD_MINUTES}′ quảng cáo</p>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Ngày" htmlFor="st-date" required>
              <Input
                id="st-date"
                type="date"
                min={today()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </FormField>
            <FormField label="Giờ bắt đầu" htmlFor="st-time" required>
              <Input
                id="st-time"
                type="time"
                step={300}
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </FormField>
          </div>
          {!editing && (
            <label className="flex items-center justify-between gap-4 rounded-2xl border border-border p-4">
              <span>
                <span className="block text-sm font-semibold">Tự động lấp đầy ngày</span>
                <span className="mt-0.5 block text-xs text-muted">
                  Xếp liền các suất từ giờ bắt đầu đến hết ngày.
                </span>
              </span>
              <Switch checked={autoFill} onChange={setAutoFill} label="Tự động lấp đầy ngày" />
            </label>
          )}
          {error && (
            <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
              {error}
            </p>
          )}
        </div>
      </Dialog>
      <ConfirmDialog
        open={confirmDelete}
        title="Xóa suất chiếu?"
        message="Suất chiếu đã có người đặt vé thì không thể xóa."
        confirmLabel="Xóa"
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}
