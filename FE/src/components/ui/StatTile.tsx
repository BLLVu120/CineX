import type { ReactNode } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '@/utils/cn';

interface StatTileProps {
  label: ReactNode;
  value: ReactNode;
  icon: ReactNode;
  hint?: ReactNode;
  /** Phần trăm thay đổi so với kỳ trước. */
  change?: number | null;
  tone?: 'primary' | 'gold' | 'info' | 'success';
}

const tones = {
  primary: 'from-primary/25 text-primary',
  gold: 'from-gold/25 text-gold',
  info: 'from-info/25 text-info',
  success: 'from-success/25 text-success',
};

export function StatTile({ label, value, icon, hint, change, tone = 'primary' }: StatTileProps) {
  return (
    <div className="relative overflow-hidden rounded-card border border-border bg-surface p-5 shadow-card">
      <div
        className={cn(
          'absolute -right-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-br to-transparent blur-2xl',
          tones[tone],
        )}
      />
      {/* Bố cục ngang: icon | nhãn + dòng phụ | số liệu. */}
      <div className="relative flex items-center gap-4">
        <span
          className={cn(
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-contrast/5 ring-1 ring-contrast/10',
            tones[tone].split(' ')[1],
          )}
        >
          {icon}
        </span>
        {/* Cột trái: nhãn đậm + dòng phụ nhỏ; cột phải: số liệu. */}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{label}</p>
          {(hint || change !== undefined) && (
            <div className="mt-1 flex items-center gap-2 text-xs text-muted">
              {change !== undefined && change !== null && (
                <span
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 font-semibold',
                    change >= 0 ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger',
                  )}
                >
                  {change >= 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {change >= 0 ? '+' : ''}
                  {change}%
                </span>
              )}
              <span className="truncate">{hint}</span>
            </div>
          )}
        </div>
        <p className="shrink-0 text-right font-display text-2xl font-bold text-ink">{value}</p>
      </div>
    </div>
  );
}
