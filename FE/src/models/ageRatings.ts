/** Phân loại độ tuổi phim (khớp ràng buộc AgeRating ở MovieUpsertRequest của BE). */
export const AGE_RATINGS = ['P', 'K', 'T13', 'T16', 'T18'] as const;

export type AgeRating = (typeof AGE_RATINGS)[number];

/** Mô tả từng mức, dùng cho ô chọn và chú thích. */
export const AGE_RATING_LABELS: Record<AgeRating, string> = {
  P: 'P - Phim được phép phổ biến đến người xem ở mọi độ tuổi',
  K: 'K - Phim được phổ biến đến người xem dưới 13 tuổi và có người bảo hộ đi kèm',
  T13: 'T13 - Phim được phổ biến đến người xem từ đủ 13 tuổi trở lên (13+)',
  T16: 'T16 - Phim được phổ biến đến người xem từ đủ 16 tuổi trở lên (16+)',
  T18: 'T18 - Phim được phổ biến đến người xem từ đủ 18 tuổi trở lên (18+)',
};

export function isAgeRating(value: unknown): value is AgeRating {
  return typeof value === 'string' && (AGE_RATINGS as readonly string[]).includes(value);
}
