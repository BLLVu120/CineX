import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Clock, Play, Star } from 'lucide-react';
import { AgeRatingBadge } from '@/components/AgeRatingBadge';
import { Duration } from '@/components/Duration';
import { MoviePoster } from '@/components/MoviePoster';
import { ReviewSection } from '@/components/movie/ReviewSection';
import { ShowtimePicker } from '@/components/movie/ShowtimePicker';
import { TrailerDialog } from '@/components/TrailerDialog';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { isApiError } from '@/services/apiError';
import { moviesApi } from '@/services/moviesApi';
import { queryKeys } from '@/services/queryKeys';
import NotFoundPage from '@/pages/errors/NotFoundPage';
import { formatDate } from '@/utils/date';
import { formatRating } from '@/utils/format';
import { imageUrl } from '@/utils/media';

// Chip thông tin phim (thể loại, thời lượng, ngày khởi chiếu).
const chip =
  'inline-flex h-9 items-center gap-1.5 rounded-full bg-contrast/[0.06] px-3.5 text-sm font-medium text-ink-soft ring-1 ring-inset ring-contrast/10 backdrop-blur-md';

export default function MovieDetailPage() {
  const id = Number(useParams().id);
  const location = useLocation();
  const [trailer, setTrailer] = useState(false);
  const movie = useQuery({
    queryKey: queryKeys.movie(id),
    queryFn: () => moviesApi.detail(id),
    enabled: id > 0,
  });
  useDocumentTitle(movie.data?.title);
  useEffect(() => {
    if (location.hash === '#showtimes' && movie.data) {
      window.setTimeout(
        () => document.getElementById('showtimes')?.scrollIntoView({ behavior: 'smooth' }),
        150,
      );
    }
  }, [location.hash, movie.data]);

  if (!(id > 0) || (movie.isError && isApiError(movie.error) && movie.error.status === 404))
    return <NotFoundPage />;
  if (movie.isError) {
    return (
      <div className="container-page pt-28">
        <ErrorState card error={movie.error} onRetry={() => movie.refetch()} />
      </div>
    );
  }

  if (movie.isPending) {
    return (
      <div className="container-page grid gap-10 pt-28 md:grid-cols-[280px_1fr]">
        <Skeleton className="aspect-[2/3] w-full" />
        <div className="space-y-4">
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-28 w-full" />
        </div>
      </div>
    );
  }

  const m = movie.data;
  // Ngày khởi chiếu đã có trong hàng chip; thể loại hiện cùng ê-kíp.
  const credits = [
    { label: 'Thể loại', value: m.category },
    { label: 'Đạo diễn', value: m.director },
    { label: 'Diễn viên', value: m.actors },
    { label: 'Ngôn ngữ', value: m.language },
  ].filter((c) => c.value);
  const accent = m.isNowShowing ? 'text-primary' : 'text-gold';
  const accentBg = m.isNowShowing ? 'bg-primary' : 'bg-gold';

  return (
    <>
      <section className="relative isolate overflow-hidden pb-14 pt-28 lg:pt-36">
        {imageUrl(m.poster) && (
          <img
            src={imageUrl(m.poster)}
            alt=""
            className="absolute inset-0 -z-10 h-full w-full scale-110 object-cover opacity-40 blur-3xl"
            aria-hidden
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-canvas via-canvas/80 to-canvas/40" />
        <div className="container-page grid gap-8 md:grid-cols-[260px_1fr] lg:grid-cols-[300px_1fr] lg:gap-12">
          <div className="relative mx-auto w-52 md:w-full">
            <AgeRatingBadge rating={m.ageRating} size="md" className="absolute left-3 top-3 z-10" />
            <MoviePoster
              src={m.poster}
              alt={m.title}
              eager
              className="rounded-3xl shadow-overlay ring-1 ring-contrast/15"
            />
            {m.trailerEmbedUrl && (
              <Button
                variant="glass"
                size="lg"
                className="mt-4 w-full"
                onClick={() => setTrailer(true)}
              >
                <Play className="h-5 w-5" fill="currentColor" />
                Xem trailer
              </Button>
            )}
          </div>
          <div className="min-w-0 animate-rise-in">
            <p
              className={`flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] ${accent}`}
            >
              <span className="relative flex h-2 w-2" aria-hidden>
                <span
                  className={`absolute inline-flex h-full w-full rounded-full opacity-60 motion-safe:animate-ping ${accentBg}`}
                />
                <span className={`relative inline-flex h-2 w-2 rounded-full ${accentBg}`} />
              </span>
              {m.isNowShowing ? 'Đang chiếu' : 'Sắp chiếu'}
              <span
                className={`h-px w-12 bg-gradient-to-r to-transparent ${m.isNowShowing ? 'from-primary/70' : 'from-gold/70'}`}
                aria-hidden
              />
            </p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight lg:text-6xl">{m.title}</h1>

            <ul className="mt-6 flex flex-wrap items-center gap-2" aria-label="Thông tin phim">
              {m.reviewCount > 0 && (
                <li className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gold/15 px-3.5 text-sm font-bold text-gold ring-1 ring-inset ring-gold/30">
                  <Star
                    className="h-4 w-4 translate-y-[0.5px]"
                    fill="currentColor"
                    strokeWidth={0}
                  />
                  <span>
                    {formatRating(m.averageRating)}
                    <span className="font-medium text-gold/60">/5</span>
                  </span>
                </li>
              )}
              <li className={chip}>
                <Clock className="h-4 w-4 translate-y-[0.5px] text-muted" />
                <Duration minutes={m.durationMinutes} />
              </li>
              {m.releaseDate && (
                <li className={chip}>
                  <CalendarDays className="h-4 w-4 translate-y-[0.5px] text-muted" />
                  {formatDate(m.releaseDate)}
                </li>
              )}
            </ul>

            {m.description && (
              <p className="mt-6 max-w-2xl text-[15px] leading-7 text-ink-soft/90 sm:text-base sm:leading-7">
                {m.description}
              </p>
            )}

            {credits.length > 0 && (
              <dl className="mt-8 max-w-2xl divide-y divide-contrast/10 rounded-2xl border border-contrast/10 bg-surface/50 px-5 backdrop-blur-md">
                {credits.map((c) => (
                  <div key={c.label} className="flex gap-4 py-3.5 text-sm">
                    <dt className="w-24 shrink-0 text-muted">{c.label}</dt>
                    <dd className="min-w-0 font-medium text-ink">{c.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </section>

      <section id="showtimes" className="container-page scroll-mt-24">
        <h2 className="mb-6 text-2xl font-bold sm:text-3xl">Lịch chiếu</h2>
        <ShowtimePicker movieId={id} />
      </section>

      <section className="container-page mt-16">
        <h2 className="mb-6 text-2xl font-bold sm:text-3xl">Đánh giá từ khán giả</h2>
        <ReviewSection movieId={id} />
      </section>

      <TrailerDialog
        open={trailer}
        onClose={() => setTrailer(false)}
        embedUrl={m.trailerEmbedUrl}
        title={m.title}
      />
    </>
  );
}
