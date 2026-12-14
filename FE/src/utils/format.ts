const vnd = new Intl.NumberFormat('vi-VN');
const compact = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 });

/** 120000 → "120.000đ". */
export function formatCurrency(value: number | null | undefined): string {
  return `${vnd.format(value ?? 0)}đ`;
}

/** 205274000 → "205,3 Tr". */
export function formatCompact(value: number | null | undefined): string {
  return compact.format(value ?? 0);
}

export function formatNumber(value: number | null | undefined): string {
  return vnd.format(value ?? 0);
}

/** 135 → "2 giờ 15 phút". */
export function formatDuration(minutes: number | null | undefined): string {
  if (!minutes) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} phút`;
  return m ? `${h} giờ ${m} phút` : `${h} giờ`;
}

export function formatRating(value: number | null | undefined): string {
  return (value ?? 0).toFixed(1);
}

/** Phần trăm thay đổi giữa hai kỳ; null khi kỳ trước bằng 0. */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0]![0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]![0] ?? '') : '';
  return (first + last).toUpperCase();
}
