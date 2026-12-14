import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Armchair, ArrowRight, CreditCard, Gift, QrCode } from 'lucide-react';
import { HeroCarousel } from '@/components/home/HeroCarousel';
import { MovieRow } from '@/components/home/MovieRow';
import { buttonStyles } from '@/components/ui/buttonStyles';
import { ErrorState } from '@/components/ui/ErrorState';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { moviesApi } from '@/services/moviesApi';
import { queryKeys } from '@/services/queryKeys';

const PERKS = [
  {
    title: 'Chọn ghế trực quan',
    body: 'Sơ đồ phòng chiếu theo thời gian thực, ghế VIP rõ ràng.',
  },
  {
    title: 'Thanh toán VNPay',
    body: 'Thanh toán an toàn bằng thẻ ATM, Visa, QR ngân hàng.',
  },
  {
    title: 'Vé điện tử tức thì',
    body: 'Nhận mã vé ngay, đưa mã cho nhân viên soát vé là vào rạp.',
  },
  {
    title: 'Ưu đãi mỗi tuần',
    body: 'Mã giảm giá và combo bắp nước hấp dẫn.',
  },
];

const perkIcons = [Armchair, CreditCard, QrCode, Gift];

export default function HomePage() {
  useDocumentTitle(null);
  const { status } = useAuth();
  const home = useQuery({ queryKey: queryKeys.home, queryFn: moviesApi.home });
  const favourites = useMemo(
    () =>
      [...(home.data?.nowShowing ?? [])]
        .filter((m) => m.reviewCount > 0)
        .sort((a, b) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount)
        .slice(0, 5),
    [home.data],
  );

  if (home.isError) {
    return (
      <div className="container-page pt-28">
        <ErrorState card error={home.error} onRetry={() => home.refetch()} />
      </div>
    );
  }

  return (
    <>
      <HeroCarousel movies={home.data?.featured} loading={home.isPending} />

      <MovieRow
        title="Phim đang chiếu"
        movies={home.data?.nowShowing}
        loading={home.isPending}
        viewAllTo="/movies?tab=now"
      />

      {favourites.length >= 3 && <MovieRow title="Khán giả yêu thích" movies={favourites} ranked />}

      <MovieRow
        title="Phim sắp chiếu"
        movies={home.data?.comingSoon}
        loading={home.isPending}
        viewAllTo="/movies?tab=soon"
        comingSoon
      />

      <section className="container-page mt-24">
        <h2 className="text-center text-2xl font-bold sm:text-3xl">Vì sao bạn nên chọn CineX?</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 sm:gap-5">
          {PERKS.map((perk, i) => {
            const Icon = perkIcons[i]!;
            return (
              <div
                key={perk.title}
                className="group flex items-center gap-5 rounded-card border border-border bg-surface p-6 transition hover:-translate-y-1 hover:border-primary/40"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="h-6 w-6" />
                </span>
                {/* Cao 48px = icon: tiêu đề 24px + 4px + mô tả 20px. */}
                <div className="flex min-h-12 min-w-0 flex-col justify-between gap-1">
                  <h3 className="text-lg font-semibold leading-6">{perk.title}</h3>
                  <p className="text-sm leading-5 text-muted">{perk.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {status === 'anonymous' && (
        <section className="container-page mt-24">
          <div className="relative flex flex-col gap-8 overflow-hidden rounded-[28px] border border-primary/30 bg-gradient-to-br from-primary/30 via-primary/10 to-transparent px-6 py-10 sm:px-12 sm:py-12 md:flex-row md:items-center md:justify-between">
            <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-primary/30 blur-3xl" />
            <div className="relative max-w-2xl">
              <h2 className="text-3xl font-extrabold sm:text-4xl">
                Sẵn sàng cho suất chiếu tiếp theo?
              </h2>
              <p className="mt-3 text-ink-soft">
                Tạo tài khoản miễn phí để đặt vé nhanh hơn và lưu lại toàn bộ vé đã mua.
              </p>
            </div>
            <Link
              to="/register"
              className={buttonStyles(
                'primary',
                'lg',
                'group relative shrink-0 self-start md:self-auto',
              )}
            >
              Tạo tài khoản
              <ArrowRight className="h-5 w-5 transition group-hover:translate-x-0.5" />
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
