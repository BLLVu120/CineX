import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Button } from './Button';

/** Nút "Bộ lọc" gom các ô lọc vào một bảng thả xuống; hiện số bộ lọc đang bật. */
export function FilterMenu({
  activeCount,
  onReset,
  children,
}: {
  activeCount: number;
  onReset: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <Button
        variant="outline"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn('w-full md:w-auto', activeCount > 0 && 'border-primary/50')}
      >
        <SlidersHorizontal className="h-4 w-4" />
        Bộ lọc
        {activeCount > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
            {activeCount}
          </span>
        )}
        <ChevronDown className={cn('h-4 w-4 text-muted transition', open && 'rotate-180')} />
      </Button>
      {open && (
        <div
          role="dialog"
          aria-label="Bộ lọc"
          className="absolute right-0 z-50 mt-2 w-full animate-scale-in rounded-2xl border border-border bg-surface-raised p-4 shadow-overlay md:w-96"
        >
          <div className="space-y-3">{children}</div>
          <div className="mt-4">
            <Button
              variant="outline"
              className="w-full"
              onClick={onReset}
              disabled={activeCount === 0}
            >
              Xoá bộ lọc
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Một ô trong bảng lọc: nhãn bên trái, control bên phải trên cùng một hàng. */
export function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex items-center gap-4">
      <span className="w-20 shrink-0 text-sm font-medium text-muted">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </label>
  );
}
