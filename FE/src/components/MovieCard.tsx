import { Link } from 'react-router-dom';
import { Clock, Star, Ticket } from 'lucide-react';
import type { MovieCard as MovieCardModel } from '@/models/types';
import { cn } from '@/utils/cn';
import { formatDate } from '@/utils/date';
import { formatRating } from '@/utils/format';
import { AgeRatingBadge } from './AgeRatingBadge';
import { Duration } from './Duration';
import { MoviePoster } from './MoviePoster';

interface MovieCardProps {
  movie: MovieCardModel;
  comingSoon?: boolean;
  rank?: number;
  className?: string;
}

export function MovieCard({ movie, comingSoon, rank, className }: MovieCardProps) {
  return (
    <Link to={`/movies/${movie.id}`} className={cn('group block focus-visible:ring-0', className)}>
      <div className="relative">
        <MoviePoster
          src={movie.poster}
          alt={movie.title}
          className="ring-1 ring-contrast/10 transition duration-300 group-hover:-translate-y-1 group-hover:shadow-glow-lift group-hover:ring-primary/60 group-focus-visible:ring-2 group-focus-visible:ring-primary"
        />
        <div className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-t from-scrim/80 via-transparent to-transparent opacity-0 transition group-hover:-translate-y-1 group-hover:opacity-100" />
        <span className="pointer-events-none absolute inset-x-3 bottom-3 flex translate-y-2 items-center justify-center gap-2 rounded-xl bg-primary py-2 text-sm font-semibold text-primary-foreground opacity-0 transition duration-300 group-hover:-translate-y-1 group-hover:opacity-100">
          <Ticket className="h-4 w-4" />
          {comingSoon ? 'Xem chi tiết' : 'Đặt vé'}
        </span>
        {!comingSoon && movie.reviewCount > 0 && (
          <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg bg-scrim/70 px-2 py-1 text-xs font-bold text-gold backdrop-blur">
            <Star className="h-3 w-3" fill="currentColor" strokeWidth={0} />
            {formatRating(movie.averageRating)}
          </span>
        )}
        <AgeRatingBadge rating={movie.ageRating} className="absolute right-2.5 top-2.5" />
        {comingSoon && movie.releaseDate && (
          <span className="absolute left-2.5 top-2.5 rounded-lg bg-primary/90 px-2 py-1 text-xs font-bold text-primary-foreground backdrop-blur">
            {formatDate(movie.releaseDate)}
          </span>
        )}
      </div>
      <div className="mt-3 flex items-center gap-3">
        {/* Số thứ hạng: chữ đặc, căn giữa theo khối hai dòng chữ bên cạnh. */}
        {rank !== undefined && (
          <span
            className="shrink-0 font-display text-[42px] font-black leading-10 text-ink"
            aria-label={`Hạng ${rank}`}
          >
            {rank}
          </span>
        )}
        {/* 40px = tên phim 20px + 4px + thông tin 16px. */}
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="line-clamp-1 font-display text-[15px] font-semibold leading-5 text-ink transition group-hover:text-primary">
            {movie.title}
          </h3>
          <p className="flex items-center gap-2 text-xs leading-4 text-muted">
            <span className="line-clamp-1">{movie.category ?? '—'}</span>
            <span className="h-1 w-1 shrink-0 rounded-full bg-muted/60" />
            <span className="inline-flex shrink-0 items-center gap-1">
              <Clock className="h-3 w-3" />
              <Duration minutes={movie.durationMinutes} short />
            </span>
          </p>
        </div>
      </div>
    </Link>
  );
}

export function MovieCardSkeleton() {
  return (
    <div>
      <div className="aspect-[2/3] animate-pulse rounded-2xl bg-contrast/[0.05]" />
      <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-contrast/[0.05]" />
      <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-contrast/[0.05]" />
    </div>
  );
}
