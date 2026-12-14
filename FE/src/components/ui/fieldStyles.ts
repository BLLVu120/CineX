import { cn } from '@/utils/cn';

export function fieldStyles(invalid?: boolean, className?: string): string {
  return cn(
    'block w-full rounded-field border bg-surface-raised px-3.5 text-sm text-ink placeholder:text-muted transition-colors',
    'focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30',
    'disabled:cursor-not-allowed disabled:opacity-60',
    invalid ? 'border-danger' : 'border-border hover:border-border-strong',
    className,
  );
}
