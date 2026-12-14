import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import type { SeatMapRow, SeatMapSeat } from '@/models/types';
import { cn } from '@/utils/cn';

interface SeatMapProps {
  rows: SeatMapRow[];
  selected: Set<number>;
  onToggle: (seat: SeatMapSeat) => void;
}

const isVip = (type: string | null) => type?.toUpperCase() === 'VIP';

/** Số ghế trong hàng: "A12" → "12". */
function seatLabel(seat: SeatMapSeat, rowName: string | null): string {
  const name = seat.name ?? '';
  return rowName && name.toUpperCase().startsWith(rowName.toUpperCase())
    ? name.slice(rowName.length)
    : name;
}

export function SeatMap({ rows, selected, onToggle }: SeatMapProps) {
  return (
    <div>
      <div className="mx-auto mb-12 max-w-2xl px-6">
        <div className="screen-curve h-3 w-full" />
        <p className="mt-4 text-center text-xs font-semibold tracking-[0.5em] text-muted">
          MÀN HÌNH
        </p>
      </div>

      <div className="overflow-x-auto pb-4">
        <div className="mx-auto flex w-max flex-col gap-2.5 px-2">
          {rows.map((row) => {
            const vip = isVip(row.type);
            return (
              <div key={row.name} className="flex items-center gap-3">
                <span className="w-6 text-center text-xs font-bold text-muted">{row.name}</span>
                <div className="flex gap-1.5 sm:gap-2">
                  {row.seats.map((seat) => {
                    const isSelected = selected.has(seat.id);
                    const label = seatLabel(seat, row.name);
                    if (seat.state === 'unavailable') {
                      return <span key={seat.id} className="h-8 w-8 sm:h-9 sm:w-9" aria-hidden />;
                    }
                    const booked = seat.state === 'booked';
                    return (
                      <button
                        key={seat.id}
                        type="button"
                        disabled={booked}
                        onClick={() => onToggle(seat)}
                        aria-pressed={isSelected}
                        aria-label={`${seat.name}${vip ? ' VIP' : ''}${booked ? ` - Đã bán` : ''}`}
                        className={cn(
                          'relative flex h-8 w-8 items-center justify-center rounded-t-xl rounded-b-md text-[11px] font-semibold transition-all duration-150 sm:h-9 sm:w-9',
                          booked && 'cursor-not-allowed bg-contrast/[0.04] text-contrast/20',
                          !booked &&
                            !isSelected &&
                            !vip &&
                            'bg-seat-regular text-ink-soft ring-1 ring-inset ring-contrast/10 hover:-translate-y-0.5 hover:bg-primary/40 hover:text-primary-foreground',
                          !booked &&
                            !isSelected &&
                            vip &&
                            'bg-seat-vip text-gold ring-1 ring-inset ring-gold/40 hover:-translate-y-0.5 hover:bg-gold/40 hover:text-contrast',
                          isSelected &&
                            'scale-105 bg-primary text-primary-foreground shadow-glow ring-0',
                        )}
                      >
                        {booked ? <X className="h-3.5 w-3.5" /> : label}
                      </button>
                    );
                  })}
                </div>
                <span className="w-6 text-center text-xs font-bold text-muted">{row.name}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs text-ink-soft">
        <Legend className="bg-seat-regular ring-1 ring-inset ring-contrast/10">Ghế thường</Legend>
        <Legend className="bg-seat-vip ring-1 ring-inset ring-gold/40">Ghế VIP</Legend>
        <Legend className="bg-primary">Đang chọn</Legend>
        <Legend className="bg-contrast/[0.04]" icon={<X className="h-3 w-3 text-contrast/30" />}>
          Đã bán
        </Legend>
      </div>
    </div>
  );
}

function Legend({
  className,
  icon,
  children,
}: {
  className: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={cn('flex h-5 w-5 items-center justify-center rounded-t-lg rounded-b', className)}
      >
        {icon}
      </span>
      {children}
    </span>
  );
}
