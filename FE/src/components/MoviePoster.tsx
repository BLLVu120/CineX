import { useState } from 'react';
import { Film } from 'lucide-react';
import { cn } from '@/utils/cn';
import { imageUrl } from '@/utils/media';

interface MoviePosterProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  eager?: boolean;
}

/** Poster phim tỉ lệ 2:3, có ảnh thay thế khi không tải được. */
export function MoviePoster({ src, alt, className, eager }: MoviePosterProps) {
  const [failed, setFailed] = useState(false);
  const url = imageUrl(src);
  return (
    <div
      className={cn(
        'relative aspect-[2/3] overflow-hidden rounded-2xl bg-surface-raised',
        className,
      )}
    >
      {url && !failed ? (
        <img
          src={url}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-surface-raised to-surface p-3 text-center text-muted">
          <Film className="h-8 w-8" />
          <span className="line-clamp-2 text-xs font-medium">{alt}</span>
        </div>
      )}
    </div>
  );
}
