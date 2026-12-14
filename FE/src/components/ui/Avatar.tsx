import { initials } from '@/utils/format';
import { cn } from '@/utils/cn';

const palette = [
  'from-series-1 to-series-1/60',
  'from-series-2 to-series-2/60',
  'from-series-3 to-series-3/60',
  'from-series-4 to-series-4/60',
  'from-series-5 to-series-5/60',
];

export function Avatar({
  name,
  className,
}: {
  name: string | null | undefined;
  className?: string;
}) {
  const index = [...(name ?? '')].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % palette.length;
  return (
    <span
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-bold text-contrast',
        palette[index],
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
