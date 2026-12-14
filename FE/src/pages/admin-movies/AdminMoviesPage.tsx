import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Clapperboard, Pencil, Plus, Search } from 'lucide-react';
import { MoviePoster } from '@/components/MoviePoster';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterField, FilterMenu } from '@/components/ui/FilterMenu';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { SortTh, Table, Td, Th, Tr } from '@/components/ui/Table';
import { sortDirOf, toggleSort, type SortState } from '@/utils/sort';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import type { AdminMovie, AdminMovieQuery, MovieStatus } from '@/models/types';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/apiError';
import { moviesApi } from '@/services/moviesApi';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/utils/cn';
import { formatDate } from '@/utils/date';
import { Duration } from '@/components/Duration';
import { MovieFormDialog } from './MovieFormDialog';

const STATUS_LABEL: Record<string, string> = {
  Active: 'Hiển thị',
  Inactive: 'Đã ẩn',
};

export default function AdminMoviesPage() {
  useDocumentTitle('Quản lý phim');
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<{ movie: AdminMovie | null } | null>(null);
  const debounced = useDebouncedValue(search.trim());

  const [sort, setSort] = useState<SortState<'title' | 'release'>>(null);
  const onSort = (key: 'title' | 'release') => (setSort(toggleSort(sort, key)), setPage(1));
  const query: AdminMovieQuery = {
    search: debounced || undefined,
    categoryId: categoryId ? Number(categoryId) : undefined,
    status: status || undefined,
    sortBy: sort?.key,
    sort: sort?.dir,
    page,
    pageSize: 10,
  };
  const movies = useQuery({
    queryKey: queryKeys.adminMovies(query),
    queryFn: () => adminApi.movies(query),
    placeholderData: keepPreviousData,
  });
  const categories = useQuery({
    queryKey: queryKeys.categories,
    queryFn: moviesApi.categories,
    staleTime: 5 * 60_000,
  });

  const setMovieStatus = useMutation({
    mutationFn: ({ id, value }: { id: number; value: MovieStatus }) =>
      adminApi.setMovieStatus(id, value),
    onSuccess: () => {
      toast.success('Đã đổi trạng thái phim.');
      qc.invalidateQueries({ queryKey: queryKeys.allAdminMovies });
      qc.invalidateQueries({ queryKey: queryKeys.allMovies });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <PageHeader
        title="Quản lý phim"
        description="Thêm phim mới, cập nhật thông tin và trạng thái hiển thị."
        actions={
          <Button onClick={() => setDialog({ movie: null })}>
            <Plus className="h-4 w-4" />
            Thêm phim
          </Button>
        }
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row">
          <div className="flex-1">
            <Input
              type="search"
              value={search}
              onChange={(e) => (setSearch(e.target.value), setPage(1))}
              placeholder="Tìm theo tên phim…"
              leftIcon={<Search className="h-4 w-4" />}
              aria-label="Tìm kiếm"
            />
          </div>
          <FilterMenu
            activeCount={Number(!!categoryId) + Number(!!status)}
            onReset={() => (setCategoryId(''), setStatus(''), setPage(1))}
          >
            <FilterField label="Thể loại">
              <Select
                value={categoryId}
                onChange={(e) => (setCategoryId(e.target.value), setPage(1))}
              >
                <option value="">Tất cả thể loại</option>
                {categories.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </FilterField>
            <FilterField label="Trạng thái">
              <Select value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))}>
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

        {movies.isError ? (
          <ErrorState error={movies.error} onRetry={() => movies.refetch()} />
        ) : movies.isPending ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : movies.data.items.length === 0 ? (
          <EmptyState icon={<Clapperboard className="h-6 w-6" />} title="Chưa có phim nào" />
        ) : (
          <Table>
            <thead>
              <tr>
                <SortTh dir={sortDirOf(sort, 'title')} onSort={() => onSort('title')}>
                  Phim
                </SortTh>
                <Th>Thể loại</Th>
                <SortTh
                  dir={sortDirOf(sort, 'release')}
                  onSort={() => onSort('release')}
                  kind="date"
                >
                  Khởi chiếu
                </SortTh>
                <Th>Thời lượng</Th>
                <Th>Suất chiếu</Th>
                <Th>Trạng thái</Th>
                <Th className="text-right">Thao tác</Th>
              </tr>
            </thead>
            <tbody className={movies.isPlaceholderData ? 'opacity-60' : ''}>
              {movies.data.items.map((row) => (
                <Tr key={row.id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <MoviePoster
                        src={row.poster}
                        alt={row.title}
                        className="w-10 shrink-0 rounded-lg"
                      />
                      <div className="min-w-0">
                        <p className="line-clamp-1 font-semibold text-ink">{row.title}</p>
                        <p className="line-clamp-1 text-xs text-muted">{row.director ?? ''}</p>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <div className="w-44 truncate" title={row.category ?? undefined}>
                      {row.category ?? '—'}
                    </div>
                  </Td>
                  <Td className="whitespace-nowrap font-semibold text-ink">
                    {formatDate(row.releaseDate)}
                  </Td>
                  <Td className="whitespace-nowrap">
                    {row.durationMinutes ? (
                      `${row.durationMinutes} phút`
                    ) : (
                      <Duration minutes={null} />
                    )}
                  </Td>
                  <Td>{row.showtimeCount}</Td>
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <Switch
                        checked={row.status === 'Active'}
                        onChange={(on) =>
                          setMovieStatus.mutate({ id: row.id, value: on ? 'Active' : 'Inactive' })
                        }
                        disabled={setMovieStatus.isPending}
                        label={`${row.status === 'Active' ? 'Ẩn' : 'Hiển thị'} ${row.title ?? 'phim'}`}
                      />
                      <span
                        className={cn(
                          'whitespace-nowrap text-xs font-semibold',
                          row.status === 'Active' ? 'text-success' : 'text-muted',
                        )}
                      >
                        {row.status === 'Active' ? 'Hiển thị' : 'Đã ẩn'}
                      </span>
                    </div>
                  </Td>
                  <Td className="text-right">
                    <Button size="sm" variant="secondary" onClick={() => setDialog({ movie: row })}>
                      <Pencil className="h-4 w-4" />
                      Sửa
                    </Button>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        {movies.data && movies.data.items.length > 0 && (
          <div className="p-4">
            <Pagination
              page={movies.data.page}
              totalPages={movies.data.totalPages}
              totalItems={movies.data.totalItems}
              pageSize={movies.data.pageSize}
              onChange={setPage}
            />
          </div>
        )}
      </Card>
      <MovieFormDialog
        open={!!dialog}
        movie={dialog?.movie ?? null}
        onClose={() => setDialog(null)}
      />
    </>
  );
}
