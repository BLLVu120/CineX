import { Check } from 'lucide-react';
import { cn } from '@/utils/cn';

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-2 sm:gap-4">
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li
            key={label}
            className={cn(
              'flex items-center gap-2 sm:gap-3',
              // Bước cuối không có đường nối: chỉ rộng vừa nội dung để nằm sát mép phải.
              i < steps.length - 1 ? 'flex-1' : 'flex-none',
            )}
          >
            <span
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold leading-none transition',
                done && 'bg-primary/20 text-primary',
                active && 'bg-primary text-primary-foreground shadow-glow',
                // Viền vẽ vào trong để mọi vòng đều đúng 32px.
                !done && !active && 'bg-contrast/5 text-muted ring-1 ring-inset ring-contrast/10',
              )}
            >
              {done ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span
              className={cn(
                'hidden text-sm font-semibold sm:block',
                active ? 'text-ink' : 'text-muted',
              )}
            >
              {label}
            </span>
            {i < steps.length - 1 && (
              <span className={cn('h-px flex-1', done ? 'bg-primary/50' : 'bg-border')} />
            )}
          </li>
        );
      })}
    </ol>
  );
}
