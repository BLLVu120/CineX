import { formatDuration } from '@/utils/format';

/**
 * Thời lượng phim: "2 giờ 8 phút" (hoặc "128′" khi `short`).
 * Phim chưa có thời lượng thì ghi "Chưa xác định" in nghiêng.
 */
export function Duration({
  minutes,
  short,
}: {
  minutes: number | null | undefined;
  short?: boolean;
}) {
  if (!minutes) return <em className="italic">Chưa xác định</em>;
  return <>{short ? `${minutes}′` : formatDuration(minutes)}</>;
}
