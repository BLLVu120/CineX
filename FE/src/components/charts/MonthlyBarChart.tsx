import { useState } from 'react';
import { formatMonth } from '@/utils/date';
import { formatCompact, formatCurrency, formatNumber } from '@/utils/format';

interface Datum {
  month: string;
  revenue: number;
  tickets: number;
}

/** Cột doanh thu theo tháng (một chuỗi, một màu), có tooltip khi rê chuột. */
export function MonthlyBarChart({ data, ticketsLabel }: { data: Datum[]; ticketsLabel: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = 260;
  const pad = { top: 16, right: 8, bottom: 28, left: 52 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const max = Math.max(1, ...data.map((d) => d.revenue));
  // Mốc trục y "đẹp".
  const step = niceStep(max / 4);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const slot = innerW / Math.max(1, data.length);
  const barW = Math.min(44, slot * 0.56);
  const y = (v: number) => pad.top + innerH - (v / top) * innerH;

  const active = hover !== null ? data[hover] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label="Biểu đồ doanh thu theo tháng"
      >
        {ticks.map((tk) => (
          <g key={tk}>
            <line
              x1={pad.left}
              x2={W - pad.right}
              y1={y(tk)}
              y2={y(tk)}
              className="stroke-contrast/[0.07]"
            />
            <text
              x={pad.left - 10}
              y={y(tk)}
              dy="0.32em"
              textAnchor="end"
              className="fill-muted text-[11px]"
            >
              {formatCompact(tk)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.left + slot * i + (slot - barW) / 2;
          const h = Math.max(0, pad.top + innerH - y(d.revenue));
          const r = Math.min(4, h);
          const isHover = hover === i;
          return (
            <g key={d.month}>
              {/* Thanh: bo 4px ở đầu dữ liệu, chân vuông trên trục. */}
              {h > 0 && (
                <path
                  d={`M${x},${y(0)} V${y(d.revenue) + r} Q${x},${y(d.revenue)} ${x + r},${y(d.revenue)} H${x + barW - r} Q${x + barW},${y(d.revenue)} ${x + barW},${y(d.revenue) + r} V${y(0)} Z`}
                  className="fill-primary transition-opacity"
                  opacity={hover === null || isHover ? 1 : 0.45}
                />
              )}
              <text
                x={pad.left + slot * i + slot / 2}
                y={H - 8}
                textAnchor="middle"
                className="fill-muted text-[11px]"
              >
                {formatMonth(d.month)}
              </text>
              {/* Vùng bắt chuột rộng hơn thanh. */}
              <rect
                x={pad.left + slot * i}
                y={pad.top}
                width={slot}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              />
            </g>
          );
        })}
        <line x1={pad.left} x2={W - pad.right} y1={y(0)} y2={y(0)} className="stroke-contrast/20" />
      </svg>
      {active && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl border border-border bg-surface-raised px-3 py-2 text-xs shadow-overlay"
          style={{ left: `${((pad.left + slot * hover + slot / 2) / W) * 100}%` }}
        >
          <p className="font-semibold text-ink">{formatMonth(active.month)}</p>
          <p className="mt-0.5 text-ink-soft">{formatCurrency(active.revenue)}</p>
          <p className="text-muted">
            {formatNumber(active.tickets)} {ticketsLabel}
          </p>
        </div>
      )}
    </div>
  );
}

function niceStep(raw: number): number {
  if (raw <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}
