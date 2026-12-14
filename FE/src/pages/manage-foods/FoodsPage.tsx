import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil, Plus, Popcorn, Search, Trash2 } from 'lucide-react';
import { ImagePicker } from '@/components/ImagePicker';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterField, FilterMenu } from '@/components/ui/FilterMenu';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { SortTh, Table, Td, Th, Tr } from '@/components/ui/Table';
import { compareText, nextSort, type SortDir } from '@/utils/sort';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import type { Food } from '@/models/types';
import { applyFieldErrors, errorMessage } from '@/services/apiError';
import { manageApi } from '@/services/manageApi';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/utils/cn';
import { formatCurrency } from '@/utils/format';
import { imageUrl } from '@/utils/media';
import { foodSchema, type FoodFormValues, type FoodFormOutput } from './schemas';

const PAGE_SIZE = 10;

const STATUS_LABEL: Record<string, string> = {
  Active: 'Đang bán',
  Inactive: 'Ngưng bán',
};

function FoodDialog({
  state,
  onClose,
}: {
  state: { food: Food | null } | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const food = state?.food ?? null;
  const [image, setImage] = useState<File | null>(null);
  const [imageError, setImageError] = useState<string>();
  const form = useForm<FoodFormValues, unknown, FoodFormOutput>({
    resolver: zodResolver(foodSchema),
  });
  const e = form.formState.errors;

  useEffect(() => {
    if (!state) return;
    setImage(null);
    setImageError(undefined);
    form.reset({
      name: food?.name ?? '',
      price: food ? String(food.price) : '',
      stock: food ? String(food.stock ?? 0) : '100',
      status: food?.status === 'Inactive' ? 'Inactive' : 'Active',
    });
  }, [state, food, form]);

  const save = useMutation({
    mutationFn: (v: FoodFormOutput) =>
      food ? manageApi.updateFood(food.id, v, image) : manageApi.createFood(v, image),
    onSuccess: () => {
      toast.success(food ? 'Đã cập nhật món.' : 'Đã thêm món.');
      qc.invalidateQueries({ queryKey: queryKeys.manageFoods });
      qc.invalidateQueries({ queryKey: queryKeys.foods });
      onClose();
    },
    onError: (err) => {
      if (!applyFieldErrors(err, form.setError, ['name', 'price', 'stock', 'status']))
        toast.error(errorMessage(err));
    },
  });

  return (
    <Dialog
      open={!!state}
      onClose={onClose}
      size="lg"
      title={food ? 'Sửa món' : 'Thêm món'}
      locked={save.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" form="food-form" loading={save.isPending}>
            {food ? 'Lưu' : 'Tạo mới'}
          </Button>
        </>
      }
    >
      <form
        id="food-form"
        className="grid gap-5 sm:grid-cols-[180px_1fr]"
        onSubmit={form.handleSubmit((v) => save.mutate(v))}
        noValidate
      >
        <FormField label="Ảnh">
          <ImagePicker
            value={image}
            onChange={setImage}
            current={food?.image}
            aspect="square"
            error={imageError}
            onError={setImageError}
          />
        </FormField>
        <div className="grid content-start gap-4 sm:grid-cols-2">
          <FormField
            label="Tên món"
            htmlFor="fd-name"
            error={e.name?.message}
            required
            className="sm:col-span-2"
          >
            <Input id="fd-name" invalid={!!e.name} {...form.register('name')} />
          </FormField>
          <FormField label="Giá (đ)" htmlFor="fd-price" error={e.price?.message} required>
            <Input
              id="fd-price"
              type="number"
              min={1000}
              step={1000}
              invalid={!!e.price}
              {...form.register('price')}
            />
          </FormField>
          <FormField label="Tồn kho" htmlFor="fd-stock" error={e.stock?.message} required>
            <Input
              id="fd-stock"
              type="number"
              min={0}
              invalid={!!e.stock}
              {...form.register('stock')}
            />
          </FormField>
          {/* Trạng thái bán: thẻ có công tắc như các hộp thoại khác. */}
          <div className="space-y-1.5 sm:col-span-2">
            <Controller
              control={form.control}
              name="status"
              render={({ field }) => (
                <label
                  className={cn(
                    'flex items-center justify-between gap-4 rounded-2xl border p-4',
                    e.status ? 'border-danger' : 'border-border',
                  )}
                >
                  <span className="text-sm font-semibold">Đang bán</span>
                  <Switch
                    checked={field.value === 'Active'}
                    onChange={(on) => field.onChange(on ? 'Active' : 'Inactive')}
                    label="Mở bán món"
                  />
                </label>
              )}
            />
            {e.status && <p className="text-xs text-danger">{e.status.message}</p>}
          </div>
        </div>
      </form>
    </Dialog>
  );
}

export default function FoodsPage() {
  useDocumentTitle('Bắp nước');
  const qc = useQueryClient();
  const foods = useQuery({ queryKey: queryKeys.manageFoods, queryFn: manageApi.foods });
  const [dialog, setDialog] = useState<{ food: Food | null } | null>(null);
  const [deleting, setDeleting] = useState<Food | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<SortDir>(null);

  // Mở / ngưng bán ngay trên bảng: gửi lại thông tin hiện có, không kèm ảnh (BE giữ ảnh cũ).
  const setStatus = useMutation({
    mutationFn: ({ food, on }: { food: Food; on: boolean }) =>
      manageApi.updateFood(
        food.id,
        {
          name: food.name ?? '',
          price: food.price,
          stock: food.stock ?? 0,
          status: on ? 'Active' : 'Inactive',
        },
        null,
      ),
    onSuccess: (_, v) => {
      toast.success(v.on ? 'Đã mở bán món.' : 'Đã ngưng bán món.');
      qc.invalidateQueries({ queryKey: queryKeys.manageFoods });
      qc.invalidateQueries({ queryKey: queryKeys.foods });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (id: number) => manageApi.deleteFood(id),
    onSuccess: () => {
      toast.success('Đã xóa món.');
      qc.invalidateQueries({ queryKey: queryKeys.manageFoods });
      qc.invalidateQueries({ queryKey: queryKeys.foods });
      setDeleting(null);
    },
    onError: (e) => {
      toast.error(errorMessage(e));
      setDeleting(null);
    },
  });

  const keyword = search.trim().toLowerCase();
  const list = (foods.data ?? []).filter(
    (x) =>
      (!status || (x.status ?? 'Active') === status) &&
      (!keyword || (x.name ?? '').toLowerCase().includes(keyword)),
  );
  if (sort) list.sort((a, b) => compareText(a.name, b.name, sort));
  const filtered = !!keyword || !!status;
  const totalPages = Math.ceil(list.length / PAGE_SIZE);
  const current = Math.min(page, Math.max(1, totalPages));
  const rows = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <>
      <PageHeader
        title="Bắp nước"
        description="Thực đơn bán kèm khi khách đặt vé."
        actions={
          <Button onClick={() => setDialog({ food: null })}>
            <Plus className="h-4 w-4" />
            Thêm món
          </Button>
        }
      />
      {foods.isError ? (
        <ErrorState card error={foods.error} onRetry={() => foods.refetch()} />
      ) : (
        <Card>
          <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row">
            <div className="flex-1">
              <Input
                type="search"
                value={search}
                onChange={(e) => (setSearch(e.target.value), setPage(1))}
                placeholder="Tìm theo tên món…"
                leftIcon={<Search className="h-4 w-4" />}
                aria-label="Tìm kiếm"
              />
            </div>
            <FilterMenu
              activeCount={Number(!!status)}
              onReset={() => (setStatusFilter(''), setPage(1))}
            >
              <FilterField label="Trạng thái">
                <Select
                  value={status}
                  onChange={(e) => (setStatusFilter(e.target.value), setPage(1))}
                >
                  <option value="">Mọi trạng thái</option>
                  {Object.entries(STATUS_LABEL).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </Select>
              </FilterField>
            </FilterMenu>
          </div>
          {foods.isPending ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : list.length === 0 ? (
            <EmptyState
              icon={<Popcorn className="h-6 w-6" />}
              title={filtered ? 'Không có món phù hợp' : 'Chưa có món nào'}
            />
          ) : (
            <>
              <Table>
                <thead>
                  <tr>
                    <SortTh dir={sort} onSort={() => (setSort(nextSort(sort)), setPage(1))}>
                      Món
                    </SortTh>
                    <Th>Giá</Th>
                    <Th>Tồn kho</Th>
                    <Th>Trạng thái</Th>
                    <Th className="text-right">Thao tác</Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((food) => {
                    const active = food.status !== 'Inactive';
                    const stock = food.stock ?? 0;
                    return (
                      <Tr key={food.id}>
                        <Td>
                          <div className="flex items-center gap-3">
                            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-surface-raised">
                              {imageUrl(food.image) ? (
                                <img
                                  src={imageUrl(food.image)}
                                  alt=""
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center text-muted">
                                  <Popcorn className="h-5 w-5" />
                                </div>
                              )}
                            </div>
                            <p className="truncate font-semibold text-ink">{food.name}</p>
                          </div>
                        </Td>
                        <Td className="whitespace-nowrap font-semibold text-gold">
                          {formatCurrency(food.price)}
                        </Td>
                        <Td
                          className={cn(
                            'whitespace-nowrap',
                            stock <= 10 && 'font-semibold text-warning',
                          )}
                        >
                          {stock.toLocaleString('vi-VN')}
                        </Td>
                        <Td>
                          <div
                            className="flex items-center gap-2.5"
                            title={
                              !active && stock < 1
                                ? 'Hết hàng: nhập tồn kho trước khi mở bán'
                                : undefined
                            }
                          >
                            <Switch
                              checked={active}
                              onChange={(on) => setStatus.mutate({ food, on })}
                              disabled={setStatus.isPending || (!active && stock < 1)}
                              label={`${active ? 'Ngưng bán' : 'Mở bán'} ${food.name ?? 'món'}`}
                            />
                            <span
                              className={cn(
                                'whitespace-nowrap text-xs font-semibold',
                                active ? 'text-success' : 'text-muted',
                              )}
                            >
                              {!active && stock < 1
                                ? 'Hết hàng'
                                : STATUS_LABEL[active ? 'Active' : 'Inactive']}
                            </span>
                          </div>
                        </Td>
                        <Td className="text-right">
                          <div className="inline-flex gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setDialog({ food })}
                            >
                              <Pencil className="h-4 w-4" />
                              Sửa
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setDeleting(food)}
                              className="border-danger/40 text-danger hover:border-danger hover:bg-danger-soft hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                              Xóa
                            </Button>
                          </div>
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
              <div className="p-4">
                <Pagination
                  page={current}
                  totalPages={totalPages}
                  totalItems={list.length}
                  pageSize={PAGE_SIZE}
                  onChange={setPage}
                />
              </div>
            </>
          )}
        </Card>
      )}
      <FoodDialog state={dialog} onClose={() => setDialog(null)} />
      <ConfirmDialog
        open={!!deleting}
        title="Xóa món?"
        message={`“${deleting?.name ?? ''}” sẽ bị xóa khỏi thực đơn. Món đã từng được bán sẽ không xóa được, hãy chuyển sang Ngưng bán.`}
        confirmLabel="Xóa"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
