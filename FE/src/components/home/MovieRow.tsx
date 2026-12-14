import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { MovieCard, MovieCardSkeleton } from '@/components/MovieCard';
import type { MovieCard as MovieCardModel } from '@/models/types';
import { cn } from '@/utils/cn';

interface MovieRowProps {
  title: ReactNode;
  subtitle?: ReactNode;
  movies: MovieCardModel[] | undefined;
  loading?: boolean;
  viewAllTo?: string;
  comingSoon?: boolean;
  ranked?: boolean;
}

// Nút cuộn nằm hai bên hàng phim, căn giữa theo poster (trừ phần tên phim bên dưới).
const arrowButton =
  'absolute top-[calc(50%-1.75rem)] z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-border-strong bg-surface/90 text-ink shadow-overlay backdrop-blur transition duration-200 hover:border-primary hover:bg-primary hover:text-primary-foreground md:flex';

/** Hàng phim cuộn ngang theo trang (chỉ hiện thẻ trọn vẹn); trên desktop có nút cuộn ở hai bên. */
export function MovieRow({
  title,
  subtitle,
  movies,
  loading,
  viewAllTo,
  comingSoon,
  ranked,
}: MovieRowProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  // Chỉ hiện nút khi còn phim ở phía đó.
  const updateArrows = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateArrows();
    window.addEventListener('resize', updateArrows);
    return () => window.removeEventListener('resize', updateArrows);
  }, [updateArrows, movies, loading]);

  const scroll = (dir: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    el.scrollBy({ left: dir * (el.clientWidth + gap), behavior: 'smooth' });
  };

  if (!loading && !movies?.length) return null;

  return (
    <section className="container-page mt-16">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {viewAllTo && (
          <Link
            to={viewAllTo}
            className="group inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border-strong px-4 text-sm font-semibold text-ink-soft transition hover:border-primary hover:text-primary"
          >
            Xem tất cả
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>

      <div className="relative">
        <div
          ref={scroller}
          onScroll={updateArrows}
          className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 pt-1 sm:gap-5"
        >
          {loading
            ? Array.from({ length: 6 }, (_, i) => (
                <div
                  key={i}
                  className="w-[calc((100%-1rem)/2)] shrink-0 sm:w-[calc((100%-2.5rem)/3)] md:w-[calc((100%-3.75rem)/4)] lg:w-[calc((100%-5rem)/5)]"
                >
                  <MovieCardSkeleton />
                </div>
              ))
            : movies!.map((movie, i) => (
                <div
                  key={movie.id}
                  className="w-[calc((100%-1rem)/2)] shrink-0 sm:w-[calc((100%-2.5rem)/3)] md:w-[calc((100%-3.75rem)/4)] lg:w-[calc((100%-5rem)/5)] snap-start"
                >
                  <MovieCard
                    movie={movie}
                    comingSoon={comingSoon}
                    rank={ranked ? i + 1 : undefined}
                  />
                </div>
              ))}
        </div>

        <button
          type="button"
          onClick={() => scroll(-1)}
          aria-label="Xem phim trước"
          tabIndex={canPrev ? 0 : -1}
          className={cn(
            arrowButton,
            'left-0 -translate-x-1/2',
            canPrev ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => scroll(1)}
          aria-label="Xem phim tiếp theo"
          tabIndex={canNext ? 0 : -1}
          className={cn(
            arrowButton,
            'right-0 translate-x-1/2',
            canNext ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </section>
  );
}
