import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import type { RowSpec, RowType } from '@/models/types';
import { applyFieldErrors, errorMessage } from '@/services/apiError';
import { manageApi } from '@/services/manageApi';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/utils/cn';
import { cinemaSchema, type CinemaFormValues } from './schemas';

export function CreateCinemaDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: number) => void;
}) {
  const qc = useQueryClient();
  const form = useForm<CinemaFormValues>({
    resolver: zodResolver(cinemaSchema),
    defaultValues: { name: '', location: '', city: '' },
  });
  const e = form.formState.errors;
  useEffect(() => {
    if (open) form.reset();
  }, [open, form]);

  const create = useMutation({
    mutationFn: manageApi.createCinema,
    onSuccess: (cinema) => {
      toast.success('Đã thêm rạp.');
      qc.invalidateQueries({ queryKey: queryKeys.cinemas });
      onCreated(cinema.id);
      onClose();
    },
    onError: (err) => {
      if (!applyFieldErrors(err, form.setError, ['name', 'location', 'city']))
        toast.error(errorMessage(err));
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Thêm rạp"
      locked={create.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" form="cinema-form" loading={create.isPending}>
            Tạo mới
          </Button>
        </>
      }
    >
      <form
        id="cinema-form"
        className="space-y-4"
        onSubmit={form.handleSubmit((v) => create.mutate(v))}
        noValidate
      >
        <FormField label="Tên rạp" htmlFor="ci-name" error={e.name?.message} required>
          <Input id="ci-name" invalid={!!e.name} {...form.register('name')} />
        </FormField>
        <FormField label="Địa chỉ" htmlFor="ci-location" error={e.location?.message} required>
          <Input id="ci-location" invalid={!!e.location} {...form.register('location')} />
        </FormField>
        <FormField label="Thành phố" htmlFor="ci-city" error={e.city?.message} required>
          <Input id="ci-city" invalid={!!e.city} {...form.register('city')} />
        </FormField>
      </form>
    </Dialog>
  );
}

const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function defaultRows(): RowSpec[] {
  return Array.from({ length: 8 }, (_, i) => ({
    name: letters[i]!,
    type: i >= 6 ? 'VIP' : 'Regular',
    seatCount: 12,
  }));
}

export function CreateRoomDialog({
  cinemaId,
  onClose,
}: {
  cinemaId: number | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [rows, setRows] = useState<RowSpec[]>(defaultRows);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cinemaId) {
      setName('');
      setRows(defaultRows());
      setIsActive(true);
      setError(null);
    }
  }, [cinemaId]);

  const create = useMutation({
    mutationFn: () =>
      manageApi.createRoom({ cinemaId: cinemaId!, name: name.trim(), rows, isActive }),
    onSuccess: () => {
      toast.success('Đã tạo phòng chiếu.');
      qc.invalidateQueries({ queryKey: queryKeys.manage });
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const patchRow = (i: number, patch: Partial<RowSpec>) =>
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const maxSeats = Math.max(1, ...rows.map((r) => r.seatCount || 0));

  return (
    <Dialog
      open={!!cinemaId}
      onClose={onClose}
      size="xl"
      title="Thêm phòng chiếu"
      locked={create.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button
            onClick={() => {
              if (name.trim().length < 2) return setError('Tên phòng');
              create.mutate();
            }}
            loading={create.isPending}
          >
            Tạo mới
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Tên phòng" htmlFor="room-name" required>
          <Input
            id="room-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Phòng 5"
          />
        </FormField>
        <label className="flex items-center justify-between gap-4 rounded-2xl border border-border p-4">
          <span>
            <span className="block text-sm font-semibold">Đang hoạt động</span>
            <span className="mt-0.5 block text-xs text-muted">
              Tắt để tạo phòng ở trạng thái tạm ngưng, chưa xếp suất và bán vé.
            </span>
          </span>
          <Switch checked={isActive} onChange={setIsActive} label="Đang hoạt động" />
        </label>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card className="overflow-hidden">
            <CardHeader
              className="h-16 items-center py-0"
              title="Cấu hình hàng ghế"
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={rows.length >= 26}
                  onClick={() =>
                    setRows((rs) => [
                      ...rs,
                      {
                        name: letters[rs.length] ?? 'Z',
                        type: 'Regular',
                        seatCount: rs.at(-1)?.seatCount ?? 12,
                      },
                    ])
                  }
                >
                  <Plus className="h-4 w-4" />
                  Thêm hàng
                </Button>
              }
            />
            <div className="p-4">
              <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                {rows.map((row, i) => (
                  <div key={i} className="grid grid-cols-[64px_1fr_88px_44px] items-center gap-2">
                    <Input
                      aria-label="Hàng"
                      value={row.name}
                      maxLength={2}
                      onChange={(e) => patchRow(i, { name: e.target.value.toUpperCase() })}
                    />
                    <Select
                      aria-label="Loại"
                      value={row.type}
                      onChange={(e) => patchRow(i, { type: e.target.value as RowType })}
                    >
                      <option value="Regular">Ghế thường</option>
                      <option value="VIP">Ghế VIP</option>
                    </Select>
                    <Input
                      aria-label="Số ghế"
                      type="number"
                      min={1}
                      max={30}
                      value={row.seatCount}
                      onChange={(e) =>
                        patchRow(i, {
                          seatCount: Math.min(30, Math.max(0, Number(e.target.value))),
                        })
                      }
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-11 w-11 hover:border-danger hover:bg-danger-soft hover:text-danger"
                      disabled={rows.length <= 1}
                      onClick={() => setRows((rs) => rs.filter((_, idx) => idx !== i))}
                      aria-label="Xóa"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </Card>
          <Card className="overflow-hidden">
            <CardHeader
              className="h-16 items-center py-0"
              title="Xem trước"
              action={
                <Badge tone="primary" className="h-6 pb-0 pt-px">
                  {rows.reduce((s, r) => s + (r.seatCount || 0), 0)} ghế
                </Badge>
              }
            />
            <div className="p-4">
              <div className="screen-curve mx-auto mb-6 h-1.5 w-3/4" />
              <div className="flex flex-col items-center gap-1.5 overflow-x-auto">
                {rows.map((row, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-5 text-center text-[10px] font-bold text-muted">
                      {row.name}
                    </span>
                    <div className="flex gap-1" style={{ minWidth: maxSeats * 14 }}>
                      {Array.from({ length: row.seatCount || 0 }, (_, s) => (
                        <span
                          key={s}
                          className={cn(
                            'h-2.5 w-2.5 rounded-sm',
                            row.type === 'VIP' ? 'bg-gold/70' : 'bg-contrast/25',
                          )}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
        {error && <p className="text-sm font-medium text-danger">{error}</p>}
      </div>
    </Dialog>
  );
}
