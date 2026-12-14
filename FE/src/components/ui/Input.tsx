import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { fieldStyles } from './fieldStyles';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid, leftIcon, rightSlot, className, ...props },
  ref,
) {
  return (
    <div className="relative">
      {leftIcon && (
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
          {leftIcon}
        </span>
      )}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={fieldStyles(
          invalid,
          cn('h-11', leftIcon && 'pl-10', rightSlot && 'pr-11', className),
        )}
        {...props}
      />
      {rightSlot && (
        <span className="absolute inset-y-0 right-1.5 flex items-center">{rightSlot}</span>
      )}
    </div>
  );
});
