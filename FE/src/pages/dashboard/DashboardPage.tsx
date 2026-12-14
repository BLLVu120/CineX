import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2, CalendarClock, Film, Ticket, Users, Wallet } from 'lucide-react';
import { MonthlyBarChart } from '@/components/charts/MonthlyBarChart';
import { MoviePoster } from '@/components/MoviePoster';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatTile } from '@/components/ui/StatTile';
import { Tabs } from '@/components/ui/Tabs';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { queryKeys } from '@/services/queryKeys';
import { reportsApi } from '@/services/reportsApi';
import { cn } from '@/utils/cn';
import { formatCompact, formatCurrency, formatNumber, percentChange } from '@/utils/format';

type Range = '6' | '12';

/** Tiêu đề khu vực, đặt phía trên thẻ. */
function SectionTitle({ children }: { children: string }) {
  return <h2 className="mb-3 text-lg font-bold text-ink">{children}</h2>;
}

export default function DashboardPage() {
  useDocumentTitle('Tổng quan kinh doanh');
  const [range, setRange] = useState<Range>('6');
  const months = Number(range);
  const report = useQuery({
    queryKey: queryKeys.dashboard(months),
    queryFn: () => reportsApi.dashboard(months),
  });

  const header = (
    <PageHeader
      title="Tổng quan kinh doanh"
      description="Doanh thu, lượng vé và hiệu suất phim theo thời gian."
      actions={
        <Tabs<Range>
          value={range}
          onChange={setRange}
          items={[
            { value: '6', label: `${6} tháng` },
            { value: '12', label: `${12} tháng` },
          ]}
        />
      }
    />
  );

  if (report.isError) {
    return (
      <>
        {header}
        <ErrorState card error={report.error} onRetry={() => report.refetch()} />
      </>
    );
  }

  if (report.isPending) {
    return (
      <>
        {header}
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </>
    );
  }

  const r = report.data;
  const hasRevenue = r.revenueByMonth.some((m) => m.revenue > 0);
  const cinemaTotal = r.revenueByCinema.reduce((s, c) => s + c.revenue, 0);

  return (
    <>
      {header}
      <div className="grid gap-4 sm:grid-cols-2">
        <StatTile
          label="Doanh thu tháng này"
          value={formatCurrency(r.revenueThisMonth)}
          icon={<Wallet className="h-5 w-5" />}
          change={percentChange(r.revenueThisMonth, r.revenueLastMonth)}
          hint="so với tháng trước"
        />
        <StatTile
          tone="gold"
          label="Vé bán tháng này"
          value={formatNumber(r.ticketsThisMonth)}
          icon={<Ticket className="h-5 w-5" />}
          hint={`${r.bookingsThisMonth} đơn đặt`}
        />
        <StatTile
          tone="info"
          label="Khách hàng"
          value={formatNumber(r.totalCustomers)}
          icon={<Users className="h-5 w-5" />}
          hint={`${r.totalStaffAccounts} tài khoản nhân viên`}
        />
        <StatTile
          tone="success"
          label="Suất chiếu sắp tới"
          value={formatNumber(r.upcomingShowtimes)}
          icon={<CalendarClock className="h-5 w-5" />}
          hint={`${r.activeMovies} phim đang hiển thị`}
        />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section>
          <SectionTitle>Doanh thu theo tháng</SectionTitle>
          <Card>
            <div className="p-5">
              {hasRevenue ? (
                <MonthlyBarChart data={r.revenueByMonth} ticketsLabel="vé" />
              ) : (
                <EmptyState title="Chưa có số liệu trong kỳ" />
              )}
            </div>
          </Card>
        </section>

        <section>
          <SectionTitle>Phim bán chạy</SectionTitle>
          <Card>
            <div className="px-5 py-2">
              {r.topMovies.length ? (
                <RankList
                  rows={r.topMovies.map((m, i) => ({
                    key: m.movieId ?? i,
                    label: m.title ?? '—',
                    value: m.revenue,
                    valueLabel: `${formatCompact(m.revenue)}đ`,
                    hint: `${formatNumber(m.tickets)} vé`,
                    leading: (
                      <MoviePoster
                        src={m.poster}
                        alt={m.title ?? ''}
                        className="w-9 shrink-0 rounded-lg"
                      />
                    ),
                  }))}
                />
              ) : (
                <EmptyState icon={<Film className="h-6 w-6" />} title="Chưa có số liệu trong kỳ" />
              )}
            </div>
          </Card>
        </section>
      </div>

      <section className="mt-6">
        <SectionTitle>Doanh thu theo rạp</SectionTitle>
        <Card>
          <div className="px-5 py-2">
            {r.revenueByCinema.length ? (
              <RankList
                rows={r.revenueByCinema.map((c, i) => ({
                  key: c.cinemaId ?? i,
                  label: c.cinemaName ?? '—',
                  value: c.revenue,
                  valueLabel: formatCurrency(c.revenue),
                  hint: `${formatNumber(c.tickets)} vé · ${cinemaTotal ? Math.round((c.revenue / cinemaTotal) * 100) : 0}%`,
                }))}
              />
            ) : (
              <EmptyState
                icon={<Building2 className="h-6 w-6" />}
                title="Chưa có số liệu trong kỳ"
              />
            )}
          </div>
        </Card>
      </section>
    </>
  );
}

interface RankRow {
  key: string | number;
  label: string;
  value: number;
  valueLabel: string;
  hint: string;
  leading?: ReactNode;
}

/** Bảng xếp hạng: hạng | ảnh (nếu có) | tên + doanh thu, thanh tỉ lệ (so với hạng 1) + dòng phụ. */
function RankList({ rows }: { rows: RankRow[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ol className="divide-y divide-border">
      {rows.map((r, i) => (
        <li key={r.key} className="flex items-center gap-3 py-3">
          <span
            className={cn(
              'w-5 shrink-0 text-center font-display text-lg font-extrabold',
              i === 0 ? 'text-gold' : 'text-muted',
            )}
          >
            {i + 1}
          </span>
          {r.leading}
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <p className="truncate text-sm font-semibold text-ink">{r.label}</p>
              <p className="shrink-0 font-display text-sm font-bold text-ink">{r.valueLabel}</p>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-contrast/5">
                <div
                  className={cn(
                    'h-full rounded-full bg-gradient-to-r',
                    i === 0 ? 'from-primary to-gold' : 'from-primary/80 to-primary/40',
                  )}
                  style={{ width: `${(r.value / max) * 100}%` }}
                />
              </div>
              <span className="shrink-0 text-right text-xs text-muted">{r.hint}</span>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
