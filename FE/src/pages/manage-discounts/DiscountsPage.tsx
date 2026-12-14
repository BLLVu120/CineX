import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil, Plus, Search, TicketPercent, Trash2 } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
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
import { SortTh, Table, Td, Th, Tr } from '@/components/ui/Table';
import { compareText, sortDirOf, toggleSort, type SortState } from '@/utils/sort';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import type { Discount, DiscountState } from '@/models/types';
import { applyFieldErrors, errorMessage } from '@/services/apiError';
import { manageApi } from '@/services/manageApi';
import { queryKeys } from '@/services/queryKeys';
import { formatDate, today } from '@/utils/date';
import { discountSchema, type DiscountFormValues, type DiscountFormOutput } from './schemas';

const PAGE_SIZE = 10;

const STATE_LABEL: Record<string, string> = {
  active: 'Đang áp dụng',
  upcoming: 'Sắp áp dụng',
  expired: 'Hết hạn',
};

const stateTone: Record<DiscountState, BadgeTone> = {
  active: 'success',
  upcoming: 'info',
  expired: 'neutral',
};

function DiscountDialog({
  state,
  onClose,
}: {
  state: { discount: Discount | null } | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const discount = state?.discount ?? null;
  const form = useForm<DiscountFormValues, unknown, DiscountFormOutput>({
    resolver: zodResolver(discountSchema),
  });
  const e = form.formState.errors;

  useEffect(() => {
    if (!state) return;
    form.reset({
      code: discount?.code ?? '',
      percent: discount ? String(discount.percent) : '10',
      startDate: discount?.startDate ?? today(),
      endDate: discount?.endDate ?? '',
    });
  }, [state, discount, form]);

  const save = useMutation({
    mutationFn: (v: DiscountFormOutput) => {
      const body = { ...v, code: v.code.toUpperCase() };
      return discount
        ? manageApi.updateDiscount(discount.id, body)
        : manageApi.createDiscount(body);
    },
    onSuccess: () => {
      toast.success(discount ? 'Đã cập nhật mã.' : 'Đã tạo mã.');
      qc.invalidateQueries({ queryKey: queryKeys.discounts });
      onClose();
    },
    onError: (err) => {
      if (!applyFieldErrors(err, form.setError, ['code', 'percent', 'startDate', 'endDate']))
        toast.error(errorMessage(err));
    },
  });

  return (
    <Dialog
      open={!!state}
      onClose={onClose}
      title={discount ? 'Sửa mã giảm giá' : 'Tạo mã giảm giá'}
      locked={save.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" form="discount-form" loading={save.isPending}>
            {discount ? 'Lưu' : 'Tạo mới'}
          </Button>
        </>
      }
    >
      <form
        id="discount-form"
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={form.handleSubmit((v) => save.mutate(v))}
        noValidate
      >
        <FormField label="Mã" htmlFor="dc-code" error={e.code?.message} required>
          <Input
            id="dc-code"
            className="font-mono uppercase"
            invalid={!!e.code}
            {...form.register('code')}
          />
        </FormField>
        <FormField label="Giảm (%)" htmlFor="dc-percent" error={e.percent?.message} required>
          <Input
            id="dc-percent"
            type="number"
            min={1}
            max={100}
            invalid={!!e.percent}
            {...form.register('percent')}
          />
        </FormField>
        <FormField label="Từ ngày" htmlFor="dc-start" error={e.startDate?.message} required>
          <Input
            id="dc-start"
            type="date"
            invalid={!!e.startDate}
            {...form.register('startDate')}
          />
        </FormField>
        <FormField label="Đến ngày" htmlFor="dc-end" error={e.endDate?.message} required>
          <Input id="dc-end" type="date" invalid={!!e.endDate} {...form.register('endDate')} />
        </FormField>
      </form>
    </Dialog>
  );
}

export default function DiscountsPage() {
  useDocumentTitle('Mã giảm giá');
  const qc = useQueryClient();
  const discounts = useQuery({ queryKey: queryKeys.discounts, queryFn: manageApi.discounts });
  const [search, setSearch] = useState('');
  const [state, setState] = useState<'' | DiscountState>('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<SortState<'code' | 'period'>>(null);
  const onSort = (key: 'code' | 'period') => (setSort(toggleSort(sort, key)), setPage(1));
  const [dialog, setDialog] = useState<{ discount: Discount | null } | null>(null);
  const [deleting, setDeleting] = useState<Discount | null>(null);

  const remove = useMutation({
    mutationFn: (id: number) => manageApi.deleteDiscount(id),
    onSuccess: () => {
      toast.success('Đã xóa mã.');
      qc.invalidateQueries({ queryKey: queryKeys.discounts });
      setDeleting(null);
    },
    onError: (e) => {
      toast.error(errorMessage(e));
      setDeleting(null);
    },
  });

  const all = discounts.data ?? [];
  const keyword = search.trim().toUpperCase();
  const list = all.filter(
    (x) =>
      (!state || x.state === state) && (!keyword || (x.code ?? '').toUpperCase().includes(keyword)),
  );
  if (sort?.key === 'code') list.sort((a, b) => compareText(a.code, b.code, sort.dir));
  // Ngày dạng yyyy-mm-dd nên so chuỗi là đúng thứ tự; cùng ngày bắt đầu thì xét ngày kết thúc.
  if (sort?.key === 'period')
    list.sort((a, b) =>
      compareText(`${a.startDate}|${a.endDate}`, `${b.startDate}|${b.endDate}`, sort.dir),
    );
  const filtered = !!keyword || !!state;
  const totalPages = Math.ceil(list.length / PAGE_SIZE);
  const current = Math.min(page, Math.max(1, totalPages));
  const rows = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <>
      <PageHeader
        title="Mã giảm giá"
        description="Tạo mã khuyến mãi theo phần trăm, áp dụng trong khoảng thời gian."
        actions={
          <Button onClick={() => setDialog({ discount: null })}>
            <Plus className="h-4 w-4" />
            Tạo mã
          </Button>
        }
      />
      {discounts.isError ? (
        <ErrorState card error={discounts.error} onRetry={() => discounts.refetch()} />
      ) : (
        <Card>
          <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row">
            <div className="flex-1">
              <Input
                type="search"
                value={search}
                onChange={(e) => (setSearch(e.target.value), setPage(1))}
                placeholder="Tìm theo mã…"
                leftIcon={<Search className="h-4 w-4" />}
                aria-label="Tìm kiếm"
              />
            </div>
            <FilterMenu activeCount={Number(!!state)} onReset={() => (setState(''), setPage(1))}>
              <FilterField label="Trạng thái">
                <Select
                  value={state}
                  onChange={(e) => (setState(e.target.value as '' | DiscountState), setPage(1))}
                >
                  <option value="">Mọi trạng thái</option>
                  {Object.entries(STATE_LABEL).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </Select>
              </FilterField>
            </FilterMenu>
          </div>
          {discounts.isPending ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : list.length === 0 ? (
            <EmptyState
              icon={<TicketPercent className="h-6 w-6" />}
              title={filtered ? 'Không có mã phù hợp' : 'Chưa có mã giảm giá'}
            />
          ) : (
            <>
              <Table>
                <thead>
                  <tr>
                    <SortTh dir={sortDirOf(sort, 'code')} onSort={() => onSort('code')}>
                      Mã
                    </SortTh>
                    <Th>Mức giảm</Th>
                    <SortTh
                      dir={sortDirOf(sort, 'period')}
                      onSort={() => onSort('period')}
                      kind="date"
                    >
                      Thời gian áp dụng
                    </SortTh>
                    <Th>Đã dùng</Th>
                    <Th>Trạng thái</Th>
                    <Th className="text-right">Thao tác</Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <Tr key={x.id}>
                      <Td>
                        <span className="font-mono font-bold tracking-wider text-ink">
                          {x.code}
                        </span>
                      </Td>
                      <Td className="font-display text-base font-bold text-primary">
                        {x.percent}%
                      </Td>
                      <Td className="whitespace-nowrap">
                        {formatDate(x.startDate)} - {formatDate(x.endDate)}
                      </Td>
                      <Td className="whitespace-nowrap">
                        <b className="text-ink">{x.usageCount}</b> lượt
                      </Td>
                      <Td>
                        <Badge tone={stateTone[x.state]} className="h-6 pb-0 pt-px">
                          {STATE_LABEL[x.state]}
                        </Badge>
                      </Td>
                      <Td className="text-right">
                        <div className="inline-flex gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setDialog({ discount: x })}
                          >
                            <Pencil className="h-4 w-4" />
                            Sửa
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDeleting(x)}
                            className="border-danger/40 text-danger hover:border-danger hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 className="h-4 w-4" />
                            Xóa
                          </Button>
                        </div>
                      </Td>
                    </Tr>
                  ))}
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
      <DiscountDialog state={dialog} onClose={() => setDialog(null)} />
      <ConfirmDialog
        open={!!deleting}
        title="Xóa mã giảm giá?"
        message={`Mã “${deleting?.code ?? ''}” sẽ bị xóa. Mã đã được sử dụng không thể xóa.`}
        confirmLabel="Xóa"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
