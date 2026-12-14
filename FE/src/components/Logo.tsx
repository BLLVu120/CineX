import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-from to-brand-to shadow-glow',
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-contrast">
        <path d="M8 5.5v13l11-6.5z" />
      </svg>
    </span>
  );
}

export function Logo({ to = '/', className }: { to?: string; className?: string }) {
  return (
    <Link
      to={to}
      className={cn('flex items-center gap-2.5', className)}
      aria-label="CineX - Trang chủ"
    >
      <LogoMark />
      <span className="font-display text-xl font-extrabold tracking-tight text-ink">
        Cine<span className="text-primary">X</span>
      </span>
    </Link>
  );
}
