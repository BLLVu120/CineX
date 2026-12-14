import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { fieldStyles } from './fieldStyles';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { invalid, className, rows = 4, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={fieldStyles(invalid, `resize-y py-2.5 leading-relaxed ${className ?? ''}`)}
      {...props}
    />
  );
});
