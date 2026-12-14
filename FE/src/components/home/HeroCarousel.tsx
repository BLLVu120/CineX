import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Play, Star, Ticket } from 'lucide-react';
import { AgeRatingBadge } from '@/components/AgeRatingBadge';
import { Duration } from '@/components/Duration';
import { MoviePoster } from '@/components/MoviePoster';
import { TrailerDialog } from '@/components/TrailerDialog';
import { Button } from '@/components/ui/Button';
import { buttonStyles } from '@/components/ui/buttonStyles';
import { Skeleton } from '@/components/ui/Skeleton';
import type { FeaturedMovie } from '@/models/types';
import { formatDate } from '@/utils/date';
import { formatRating } from '@/utils/format';
import { cn } from '@/utils/cn';
import { imageUrl } from '@/utils/media';

const INTERVAL = 8000;

// Chip thông tin phim (thời lượng, năm) trên slide.
const chip =
  'inline-flex h-9 items-center gap-1.5 rounded-full bg-contrast/[0.06] px-3.5 text-sm font-medium text-ink-soft ring-1 ring-inset ring-contrast/10 backdrop-blur-md';

// Nút lùi/tiến ở hai bên hông, cùng kiểu với nút cuộn của hàng "Phim đang chiếu".
const arrowButton =
  'absolute top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-border-strong bg-surface/90 text-ink shadow-overlay backdrop-blur transition duration-200 hover:border-primary hover:bg-primary hover:text-primary-foreground md:flex';

export function HeroCarousel({
  movies,
  loading,
}: {
  movies: FeaturedMovie[] | undefined;
  loading?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [trailer, setTrailer] = useState<FeaturedMovie | null>(null);
  const count = movies?.length ?? 0;
  useEffect(() => {
    if (count < 2 || paused || trailer) return;
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL);
    return () => window.clearTimeout(id);
  }, [index, count, paused, trailer]);

  if (loading) {
    return (
      <section className="relative min-h-[min(88vh,860px)] pt-24">
        <div className="container-page grid items-center gap-10 py-16 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-16 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-12 w-64" />
          </div>
          <Skeleton className="mx-auto hidden aspect-[2/3] w-72 lg:block" />
        </div>
      </section>
    );
  }

  if (!count) return <div className="h-24" />;

  const movie = movies![Math.min(index, count - 1)]!;

  return (
    <section
      className="relative isolate flex min-h-[min(88vh,860px)] flex-col justify-center overflow-hidden pb-12 pt-24"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
    >
      {/* Nền: poster phóng to, làm mờ. */}
      {/* Chỉ vẽ nền của slide hiện tại: lớp blur lớn rất tốn GPU, không nên chồng nhiều lớp hay tạo chuyển động. */}
      {imageUrl(movie.poster) && (
        <div
          key={movie.id}
          className="absolute inset-0 -z-10 motion-safe:animate-fade-in"
          aria-hidden
        >
          <img
            src={imageUrl(movie.poster)}
            alt=""
            className="h-full w-full scale-110 object-cover object-top opacity-50 blur-2xl"
          />
        </div>
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-canvas via-canvas/80 to-canvas/30" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-canvas via-transparent to-canvas/40" />
      <div className="absolute -left-40 top-1/3 -z-10 h-96 w-96 rounded-full bg-primary/20 blur-[120px]" />

      {/* Chừa chỗ cho hai mũi tên hai bên khi màn hình chưa đủ rộng để chúng nằm ngoài lề. */}
      <div className="container-page grid w-full items-center gap-12 md:px-20 lg:grid-cols-[1.35fr_1fr] min-[1440px]:px-8">
        <div key={movie.id} className="max-w-2xl motion-safe:animate-rise-in">
          <p className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] text-primary">
            <span className="relative flex h-2 w-2" aria-hidden>
              <span className="absolute inline-flex h-full w-full rounded-full bg-primary opacity-60 motion-safe:animate-ping" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
            Đang chiếu tại CineX
            <span
              className="h-px w-12 bg-gradient-to-r from-primary/70 to-transparent"
              aria-hidden
            />
          </p>
          <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl xl:text-7xl">
            {movie.title}
          </h1>
          <ul className="mt-6 flex flex-wrap items-center gap-2" aria-label="Thông tin phim">
            {movie.averageRating > 0 && (
              <li className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gold/15 px-3.5 text-sm font-bold text-gold ring-1 ring-inset ring-gold/30">
                <Star className="h-4 w-4 translate-y-[0.5px]" fill="currentColor" strokeWidth={0} />
                <span>
                  {formatRating(movie.averageRating)}
                  <span className="font-medium text-gold/60">/5</span>
                </span>
              </li>
            )}
            <li className={chip}>
              <Clock className="h-4 w-4 translate-y-[0.5px] text-muted" />
              <Duration minutes={movie.durationMinutes} />
            </li>
            {movie.releaseDate && (
              <li className={chip}>
                <CalendarDays className="h-4 w-4 translate-y-[0.5px] text-muted" />
                {formatDate(movie.releaseDate)}
              </li>
            )}
          </ul>
          {movie.description && (
            <p className="mt-6 line-clamp-3 max-w-xl text-[15px] leading-7 text-ink-soft/90 sm:text-base sm:leading-7">
              {movie.description}
            </p>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={`/movies/${movie.id}#showtimes`} className={buttonStyles('primary', 'lg')}>
              <Ticket className="h-5 w-5" />
              Đặt vé
            </Link>
            {movie.trailerEmbedUrl && (
              <Button variant="glass" size="lg" onClick={() => setTrailer(movie)}>
                <Play className="h-5 w-5" fill="currentColor" />
                Xem trailer
              </Button>
            )}
          </div>
        </div>

        <div className="relative mx-auto hidden w-full max-w-[320px] lg:block">
          <div className="absolute -inset-6 rounded-[32px] bg-primary/25 blur-3xl" />
          <Link
            to={`/movies/${movie.id}`}
            key={movie.id}
            className="relative block motion-safe:animate-scale-in"
          >
            <AgeRatingBadge
              rating={movie.ageRating}
              size="md"
              className="absolute left-3 top-3 z-10"
            />
            <MoviePoster
              src={movie.poster}
              alt={movie.title}
              eager
              className="rounded-3xl shadow-overlay ring-1 ring-contrast/15"
            />
          </Link>
        </div>
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => setIndex((i) => (i - 1 + count) % count)}
            aria-label="Phim trước"
            className={cn(arrowButton, 'left-4 min-[1440px]:left-8')}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => (i + 1) % count)}
            aria-label="Phim tiếp theo"
            className={cn(arrowButton, 'right-4 min-[1440px]:right-8')}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}

      <TrailerDialog
        open={!!trailer}
        onClose={() => setTrailer(null)}
        embedUrl={trailer?.trailerEmbedUrl}
        title={trailer?.title ?? ''}
      />
    </section>
  );
}
