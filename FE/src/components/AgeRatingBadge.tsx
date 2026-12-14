import { AGE_RATING_LABELS, isAgeRating, type AgeRating } from '@/models/ageRatings';
import { cn } from '@/utils/cn';

/** Màu nền từng mức độ tuổi. */
const TONES: Record<AgeRating, string> = {
  P: 'bg-success',
  K: 'bg-info',
  T13: 'bg-gold',
  T16: 'bg-violet',
  T18: 'bg-danger',
};

// md: chữ in hoa nằm thấp ~1px trong hộp dòng, pb-0.5 đẩy thân chữ về giữa (đã đo).
const SIZES = {
  sm: 'h-6 min-w-9 px-2 text-xs',
  md: 'h-8 min-w-11 px-2.5 pb-0.5 text-sm',
};

/** Nhãn độ tuổi (P, K, T13, T16, T18) đặt trên poster; không hiện gì khi phim chưa phân loại. */
export function AgeRatingBadge({
  rating,
  size = 'sm',
  className,
}: {
  rating: string | null | undefined;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  if (!isAgeRating(rating)) return null;
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-lg font-display font-extrabold leading-none text-contrast shadow-overlay',
        SIZES[size],
        TONES[rating],
        className,
      )}
      title={AGE_RATING_LABELS[rating]}
    >
      {rating}
    </span>
  );
}
