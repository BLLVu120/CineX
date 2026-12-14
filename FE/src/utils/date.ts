/** Các ngày ở API là "yyyy-MM-dd" (giờ địa phương), giờ là "HH:mm". */

const pad = (n: number) => String(n).padStart(2, '0');

/** Date → "yyyy-MM-dd" theo giờ địa phương. */
export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "yyyy-MM-dd" → Date (00:00 giờ địa phương). */
export function parseIsoDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

export function addDays(value: string, days: number): string {
  const date = parseIsoDate(value);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

export function today(): string {
  return toIsoDate(new Date());
}

/** Thứ Hai của tuần chứa ngày đã cho. */
export function weekStartOf(value: string): string {
  const date = parseIsoDate(value);
  const diff = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - diff);
  return toIsoDate(date);
}

const weekdayShort = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const weekdayLong = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

export function weekdayShortOf(value: string): string {
  return weekdayShort[parseIsoDate(value).getDay()]!;
}

export function weekdayLongOf(value: string): string {
  return weekdayLong[parseIsoDate(value).getDay()]!;
}

/** "2026-12-13" → "13/12/2026". */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const [y, m, d] = value.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** "2026-12-13" → "13/12". */
export function formatDayMonth(value: string): string {
  const [, m, d] = value.split('-');
  return `${d}/${m}`;
}

/** ISO date-time → "13/12/2026 18:30". */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** "18:30:00" | "18:30" → "18:30". */
export function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 5) : '—';
}

/** "2026-12" → "T12/2026". */
export function formatMonth(value: string): string {
  const [y, m] = value.split('-');
  return `T${Number(m)}/${y}`;
}

export function relativeLabel(value: string): string | null {
  const t = today();
  if (value === t) return 'Hôm nay';
  if (value === addDays(t, 1)) return 'Ngày mai';
  return null;
}

/** Số phút từ "HH:mm". */
export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}
