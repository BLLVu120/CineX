import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ImagePicker } from '@/components/ImagePicker';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { AGE_RATING_LABELS, AGE_RATINGS, isAgeRating } from '@/models/ageRatings';
import { Textarea } from '@/components/ui/Textarea';
import type { AdminMovie, MovieUpsertRequest } from '@/models/types';
import { adminApi } from '@/services/adminApi';
import { applyFieldErrors, errorMessage } from '@/services/apiError';
import { moviesApi } from '@/services/moviesApi';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/utils/cn';
import { MAX_CATEGORIES, movieSchema, type MovieFormOutput, type MovieFormValues } from './schemas';

interface Props {
  open: boolean;
  movie: AdminMovie | null;
  onClose: () => void;
}

const empty: MovieFormValues = {
  title: '',
  description: '',
  categoryIds: [],
  releaseDate: '',
  durationMinutes: '',
  trailerUrl: '',
  director: '',
  actors: '',
  ageRating: '',
  language: '',
  status: 'Active',
};

export function MovieFormDialog({ open, movie, onClose }: Props) {
  const qc = useQueryClient();
  const categories = useQuery({
    queryKey: queryKeys.categories,
    queryFn: moviesApi.categories,
    staleTime: 5 * 60_000,
  });
  const [poster, setPoster] = useState<File | null>(null);
  const [posterError, setPosterError] = useState<string>();
  const form = useForm<MovieFormValues, unknown, MovieFormOutput>({
    resolver: zodResolver(movieSchema),
    defaultValues: empty,
  });
  const e = form.formState.errors;

  useEffect(() => {
    if (!open) return;
    setPoster(null);
    setPosterError(undefined);
    form.reset(
      movie
        ? {
            title: movie.title,
            description: movie.description ?? '',
            categoryIds: movie.categoryIds ?? [],
            releaseDate: movie.releaseDate ?? '',
            durationMinutes: movie.durationMinutes ? String(movie.durationMinutes) : '',
            trailerUrl: movie.trailerUrl ?? '',
            director: movie.director ?? '',
            actors: movie.actors ?? '',
            ageRating: isAgeRating(movie.ageRating) ? movie.ageRating : '',
            language: movie.language ?? '',
            status: movie.status === 'Inactive' ? 'Inactive' : 'Active',
          }
        : empty,
    );
  }, [open, movie, form]);

  const save = useMutation({
    mutationFn: (values: MovieFormOutput) => {
      const body: MovieUpsertRequest = values;
      return movie
        ? adminApi.updateMovie(movie.id, body, poster)
        : adminApi.createMovie(body, poster);
    },
    onSuccess: () => {
      toast.success(movie ? 'Đã cập nhật phim.' : 'Đã thêm phim.');
      qc.invalidateQueries({ queryKey: queryKeys.allAdminMovies });
      qc.invalidateQueries({ queryKey: queryKeys.allMovies });
      onClose();
    },
    onError: (err) => {
      const applied = applyFieldErrors(err, form.setError, [
        'title',
        'description',
        'categoryIds',
        'releaseDate',
        'durationMinutes',
        'trailerUrl',
        'director',
        'actors',
        'ageRating',
        'language',
        'status',
      ]);
      if (!applied) toast.error(errorMessage(err));
    },
  });

  const submit = form.handleSubmit((values) => {
    if (!movie && !poster) return setPosterError('Chọn ảnh poster');
    save.mutate(values);
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="xl"
      title={movie ? 'Chỉnh sửa phim' : 'Thêm phim mới'}
      locked={save.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Hủy
          </Button>
          <Button type="submit" form="movie-form" loading={save.isPending}>
            {movie ? 'Lưu thay đổi' : 'Tạo mới'}
          </Button>
        </>
      }
    >
      <form
        id="movie-form"
        onSubmit={submit}
        noValidate
        className="grid gap-6 md:grid-cols-[220px_1fr]"
      >
        <div className="space-y-4">
          <FormField label="Poster" required={!movie}>
            <ImagePicker
              value={poster}
              onChange={(file) => {
                setPoster(file);
                setPosterError(undefined);
              }}
              current={movie?.poster}
              error={posterError}
              onError={setPosterError}
            />
          </FormField>
          {/* Trạng thái hiển thị: thẻ có công tắc như các hộp thoại khác (thêm phòng...). */}
          <Controller
            control={form.control}
            name="status"
            render={({ field }) => (
              <label className="flex items-center justify-between gap-4 rounded-2xl border border-border p-4">
                <span className="text-sm font-semibold">Hiển thị</span>
                <Switch
                  checked={field.value === 'Active'}
                  onChange={(on) => field.onChange(on ? 'Active' : 'Inactive')}
                  label="Hiển thị phim cho khách"
                />
              </label>
            )}
          />
        </div>
        <div className="grid content-start gap-4 sm:grid-cols-2">
          <FormField
            label="Tên phim"
            htmlFor="mv-title"
            error={e.title?.message}
            required
            className="sm:col-span-2"
          >
            <Input id="mv-title" invalid={!!e.title} {...form.register('title')} />
          </FormField>
          <FormField
            label={`Thể loại (tối đa ${MAX_CATEGORIES})`}
            error={e.categoryIds?.message}
            required
            className="sm:col-span-2"
          >
            <Controller
              control={form.control}
              name="categoryIds"
              render={({ field }) => (
                <div role="group" aria-label="Thể loại" className="flex flex-wrap gap-2">
                  {categories.data?.map((c) => {
                    const on = field.value.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={on}
                        disabled={!on && field.value.length >= MAX_CATEGORIES}
                        onClick={() =>
                          field.onChange(
                            on ? field.value.filter((id) => id !== c.id) : [...field.value, c.id],
                          )
                        }
                        className={cn(
                          'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40',
                          on
                            ? 'border-primary/60 bg-primary-soft text-primary'
                            : 'border-border bg-surface-raised text-ink-soft hover:border-border-strong hover:text-ink',
                        )}
                      >
                        {on && <Check className="h-3.5 w-3.5" />}
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              )}
            />
          </FormField>
          <FormField
            label="Ngày khởi chiếu"
            htmlFor="mv-release"
            error={e.releaseDate?.message}
            required
          >
            <Input
              id="mv-release"
              type="date"
              invalid={!!e.releaseDate}
              {...form.register('releaseDate')}
            />
          </FormField>
          <FormField
            label="Thời lượng (phút)"
            htmlFor="mv-duration"
            error={e.durationMinutes?.message}
            required
          >
            <Input
              id="mv-duration"
              type="number"
              min={1}
              max={600}
              invalid={!!e.durationMinutes}
              {...form.register('durationMinutes')}
            />
          </FormField>
          <FormField label="Đạo diễn" htmlFor="mv-director" error={e.director?.message}>
            <Input id="mv-director" {...form.register('director')} />
          </FormField>
          <FormField label="Diễn viên" htmlFor="mv-actors" error={e.actors?.message}>
            <Input id="mv-actors" {...form.register('actors')} />
          </FormField>
          <FormField label="Độ tuổi" htmlFor="mv-age" error={e.ageRating?.message}>
            <Select id="mv-age" {...form.register('ageRating')}>
              <option value="">Chưa phân loại</option>
              {AGE_RATINGS.map((a) => (
                <option key={a} value={a}>
                  {AGE_RATING_LABELS[a]}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Ngôn ngữ" htmlFor="mv-language" error={e.language?.message}>
            <Input
              id="mv-language"
              placeholder="vd: Tiếng Anh - Phụ đề Tiếng Việt"
              {...form.register('language')}
            />
          </FormField>
          <FormField
            label="Link trailer YouTube"
            htmlFor="mv-trailer"
            error={e.trailerUrl?.message}
            className="sm:col-span-2"
          >
            <Input
              id="mv-trailer"
              type="url"
              placeholder="https://www.youtube.com/watch?v=…"
              invalid={!!e.trailerUrl}
              {...form.register('trailerUrl')}
            />
          </FormField>
          <FormField
            label="Nội dung"
            htmlFor="mv-desc"
            error={e.description?.message}
            className="sm:col-span-2"
          >
            <Textarea id="mv-desc" rows={5} {...form.register('description')} />
          </FormField>
        </div>
      </form>
    </Dialog>
  );
}
