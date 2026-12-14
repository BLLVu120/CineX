import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Film, Search } from 'lucide-react';
import { MovieCard, MovieCardSkeleton } from '@/components/MovieCard';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import type { MovieQuery, MovieTab } from '@/models/types';
import { moviesApi } from '@/services/moviesApi';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/utils/cn';

const PAGE_SIZE = 12;

export default function MoviesPage() {
  const [params, setParams] = useSearchParams();
  const tab: MovieTab = params.get('tab') === 'soon' ? 'soon' : 'now';
  const categoryId = Number(params.get('category')) || undefined;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [search, setSearch] = useState(params.get('q') ?? '');
  const debounced = useDebouncedValue(search.trim());
  useDocumentTitle(tab === 'soon' ? 'Phim sắp chiếu' : 'Phim đang chiếu');

  const update = (patch: Record<string, string | number | undefined>, resetPage = true) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined || v === '') next.delete(k);
          else next.set(k, String(v));
        }
        if (resetPage) next.delete('page');
        return next;
      },
      { replace: true },
    );
  };

  useEffect(() => {
    if ((params.get('q') ?? '') !== debounced) update({ q: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const query: MovieQuery = {
    tab,
    categoryId,
    search: debounced || undefined,
    page,
    pageSize: PAGE_SIZE,
  };
  const categories = useQuery({
    queryKey: queryKeys.categories,
    queryFn: moviesApi.categories,
    staleTime: 5 * 60_000,
  });
  const movies = useQuery({
    queryKey: queryKeys.movies(query),
    queryFn: () => moviesApi.list(query),
    placeholderData: keepPreviousData,
  });

  const hasFilters = !!(debounced || categoryId);

  return (
    <div className="pt-24 sm:pt-28">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-[28px] border border-border bg-gradient-to-br from-surface-raised to-surface p-6 sm:p-10">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-extrabold sm:text-4xl">
                {tab === 'soon' ? 'Phim sắp chiếu' : 'Phim đang chiếu'}
              </h1>
              <p className="mt-2 text-muted">
                {tab === 'soon'
                  ? 'Đánh dấu lịch, đừng bỏ lỡ suất chiếu đầu tiên.'
                  : 'Tìm phim yêu thích và chọn suất chiếu phù hợp với bạn.'}
              </p>
            </div>
            {/* Số phim khớp bộ lọc hiện tại. */}
            <div className="flex shrink-0 items-center self-start rounded-2xl border border-border bg-surface/70 px-4 py-2.5 backdrop-blur sm:self-auto">
              <span className="flex items-baseline gap-1.5">
                <span className="font-display text-xl font-bold text-ink">
                  {movies.data ? movies.data.totalItems : '…'}
                </span>
                <span className="text-sm text-muted">kết quả</span>
              </span>
            </div>
          </div>
        </div>

        {/* Tìm kiếm và lọc thể loại: một thẻ riêng bên dưới header. */}
        <div className="mt-5 flex flex-col gap-3 rounded-card border border-border bg-surface p-3 sm:flex-row sm:p-4">
          <div className="min-w-0 flex-1">
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên phim…"
              leftIcon={<Search className="h-4 w-4" />}
              aria-label="Tìm kiếm"
            />
          </div>
          <Select
            className="sm:w-60 sm:shrink-0"
            value={categoryId ?? ''}
            onChange={(e) => update({ category: e.target.value || undefined })}
            aria-label="Thể loại"
          >
            <option value="">Tất cả thể loại</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="mt-10">
          {movies.isError ? (
            <ErrorState card error={movies.error} onRetry={() => movies.refetch()} />
          ) : movies.isPending ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 lg:gap-x-5">
              {Array.from({ length: 12 }, (_, i) => (
                <MovieCardSkeleton key={i} />
              ))}
            </div>
          ) : movies.data.items.length === 0 ? (
            <EmptyState
              card
              icon={<Film className="h-6 w-6" />}
              title="Không tìm thấy phim phù hợp"
              description="Thử từ khóa khác hoặc bỏ bớt bộ lọc."
              action={
                hasFilters && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearch('');
                      update({ q: undefined, category: undefined });
                    }}
                  >
                    Xóa bộ lọc
                  </Button>
                )
              }
            />
          ) : (
            <>
              <div
                className={cn(
                  'grid grid-cols-2 gap-x-4 gap-y-8 transition-opacity sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 lg:gap-x-5',
                  movies.isPlaceholderData && 'opacity-60',
                )}
              >
                {movies.data.items.map((m) => (
                  <MovieCard key={m.id} movie={m} comingSoon={tab === 'soon'} />
                ))}
              </div>
              <Pagination
                className="mt-10"
                page={movies.data.page}
                totalPages={movies.data.totalPages}
                onChange={(p) => {
                  update({ page: p }, false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
