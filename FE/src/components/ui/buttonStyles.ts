import { cn } from '@/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger' | 'glass';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

const base =
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition-all duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-foreground shadow-glow hover:bg-primary-hover',
  secondary: 'bg-surface-raised text-ink hover:bg-surface-hover border border-border',
  ghost: 'text-ink-soft hover:bg-contrast/5 hover:text-ink',
  outline: 'border border-border-strong text-ink hover:border-ink-soft hover:bg-contrast/5',
  danger: 'bg-danger/90 text-contrast hover:bg-danger',
  glass: 'glass text-ink hover:bg-surface/80',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 rounded-field px-3 text-sm',
  md: 'h-11 rounded-field px-5 text-sm',
  lg: 'h-12 rounded-field px-6 text-base',
  icon: 'h-10 w-10 rounded-field',
  'icon-sm': 'h-8 w-8 rounded-lg',
};

export function buttonStyles(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn(base, variants[variant], sizes[size], className);
}
