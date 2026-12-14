import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Info, MessageSquareText, Star } from 'lucide-react';
import { RatingInput, RatingStars } from '@/components/RatingStars';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Textarea } from '@/components/ui/Textarea';
import { useAuth } from '@/hooks/useAuth';
import { errorMessage } from '@/services/apiError';
import { moviesApi } from '@/services/moviesApi';
import { queryKeys } from '@/services/queryKeys';
import { formatDateTime } from '@/utils/date';
import { formatRating } from '@/utils/format';

const RATING_TEXT: Record<number, string> = {
  1: 'Tệ',
  2: 'Chưa hay',
  3: 'Bình thường',
  4: 'Hay',
  5: 'Tuyệt vời',
};

// Thẻ thông báo (không phải nút) cho trường hợp chưa thể viết đánh giá.
const notice =
  'flex items-start gap-3 rounded-2xl border border-info/20 bg-info-soft px-4 py-3 text-sm leading-6 text-ink-soft';

export function ReviewSection({ movieId }: { movieId: number }) {
  const { status, user } = useAuth();
  const qc = useQueryClient();
  const reviews = useQuery({
    queryKey: queryKeys.movieReviewsFor(movieId, user?.id ?? 0),
    queryFn: () => moviesApi.reviews(movieId),
  });
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () => moviesApi.createReview(movieId, { rating, comment: comment.trim() }),
    onSuccess: () => {
      toast.success('Cảm ơn bạn đã đánh giá!');
      setRating(0);
      setComment('');
      qc.invalidateQueries({ queryKey: queryKeys.movieReviews(movieId) });
      qc.invalidateQueries({ queryKey: queryKeys.movie(movieId) });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (reviews.isPending) return <Skeleton className="h-56 w-full rounded-card" />;
  if (reviews.isError)
    return <ErrorState card error={reviews.error} onRetry={() => reviews.refetch()} />;

  const data = reviews.data;
  const distribution = [5, 4, 3, 2, 1].map((star) => {
    const count = data.items.filter((r) => Math.round(r.rating) === star).length;
    return { star, count, percent: data.count ? Math.round((count / data.count) * 100) : 0 };
  });

  return (
    <div className="space-y-6">
      {/* Tổng quan điểm */}
      <div className="grid gap-6 rounded-card border border-border bg-surface p-6 sm:p-8 md:grid-cols-[220px_1fr] md:gap-10">
        <div className="flex flex-col items-center justify-center text-center md:border-r md:border-border md:pr-10">
          <p className="font-display text-6xl font-extrabold leading-none">
            {formatRating(data.averageRating)}
            <span className="ml-1 text-xl font-semibold text-muted">/5</span>
          </p>
          <RatingStars value={data.averageRating} size="md" className="mt-3" />
          <p className="mt-3 rounded-full bg-contrast/5 px-3 py-1 text-xs font-medium text-ink-soft ring-1 ring-inset ring-contrast/10">
            {data.count} đánh giá
          </p>
        </div>
        <ul className="flex flex-col justify-center gap-2.5" aria-label="Phân bố số sao">
          {distribution.map(({ star, count, percent }) => (
            <li key={star} className="flex items-center gap-3 text-sm">
              <span className="inline-flex w-9 shrink-0 items-center gap-1 font-medium text-ink-soft">
                {star}
                <Star className="h-3.5 w-3.5 text-gold" fill="currentColor" strokeWidth={0} />
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-contrast/5">
                <div className="h-full rounded-full bg-gold" style={{ width: `${percent}%` }} />
              </div>
              <span className="w-6 shrink-0 text-right text-xs text-muted">{count}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Viết đánh giá / lời nhắc */}
      {status === 'authenticated' && data.canReview && (
        <form
          className="rounded-card border border-primary/30 bg-primary/[0.05] p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (rating < 1) return setError('Chọn số sao');
            if (comment.trim().length < 2 || comment.trim().length > 1000)
              return setError('Nội dung dài 2-1000 ký tự');
            setError(null);
            submit.mutate();
          }}
        >
          <h3 className="text-lg font-semibold">Viết đánh giá của bạn</h3>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <RatingInput value={rating} onChange={setRating} />
            {rating > 0 && (
              <span className="text-sm font-semibold text-gold">{RATING_TEXT[rating]}</span>
            )}
          </div>
          <Textarea
            className="mt-4"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Chia sẻ cảm nhận của bạn về bộ phim…"
            maxLength={1000}
            aria-label="Nội dung đánh giá"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className={error ? 'text-xs font-medium text-danger' : 'text-xs text-muted'}>
              {error ?? `${comment.trim().length}/1000 ký tự`}
            </span>
            <Button type="submit" loading={submit.isPending}>
              Gửi đánh giá
            </Button>
          </div>
        </form>
      )}
      {status === 'authenticated' && !data.canReview && data.cannotReviewReason && (
        <div className={notice}>
          <Info className="mt-1 h-4 w-4 shrink-0 text-info" />
          <p>{data.cannotReviewReason}</p>
        </div>
      )}
      {status === 'anonymous' && (
        <div className={notice}>
          <Info className="mt-1 h-4 w-4 shrink-0 text-info" />
          <p>
            <Link
              to={`/login?redirect=${encodeURIComponent(`/movies/${movieId}`)}`}
              className="font-semibold text-primary hover:underline"
            >
              Đăng nhập
            </Link>{' '}
            để chia sẻ cảm nhận của bạn về bộ phim này.
          </p>
        </div>
      )}

      {/* Danh sách đánh giá */}
      {data.items.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={<MessageSquareText />}
            title="Chưa có đánh giá"
            description="Hãy là người đầu tiên chia sẻ cảm nhận sau khi xem phim."
          />
        </div>
      ) : (
        <ul className="space-y-4">
          {data.items.map((r) => (
            <li
              key={r.id}
              className="flex flex-col rounded-card border border-border bg-surface p-6 transition hover:border-border-strong"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[15px] font-semibold leading-6">
                      {r.fullName || 'Khách hàng'}
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">{formatDateTime(r.createdAt)}</p>
                </div>
                <RatingStars value={r.rating} />
              </div>
              {r.comment && (
                <p className="mt-4 whitespace-pre-line border-t border-border pt-4 text-[15px] leading-7 text-ink-soft">
                  “{r.comment}”
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
