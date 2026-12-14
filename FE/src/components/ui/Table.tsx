import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import {
  ArrowDownAZ,
  ArrowDownWideNarrow,
  ArrowDownZA,
  ArrowUpNarrowWide,
  ChevronsUpDown,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import type { SortDir } from '@/utils/sort';

export function Table({ className, ...props }: HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full min-w-[640px] text-left text-sm', className)} {...props} />
    </div>
  );
}

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        'whitespace-nowrap border-b border-border px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted',
        className,
      )}
      {...props}
    />
  );
}

const SORT_TITLES = {
  text: ['Sắp xếp A-Z', 'Sắp xếp Z-A'],
  date: ['Sắp xếp cũ → mới', 'Sắp xếp mới → cũ'],
} as const;

/** Tiêu đề cột bấm được để sắp xếp (chữ: A-Z / Z-A; ngày: cũ → mới / mới → cũ). */
export function SortTh({
  children,
  dir,
  onSort,
  kind = 'text',
  className,
}: {
  children: ReactNode;
  dir: SortDir;
  onSort: () => void;
  kind?: 'text' | 'date';
  className?: string;
}) {
  const icons =
    kind === 'date' ? [ArrowUpNarrowWide, ArrowDownWideNarrow] : [ArrowDownAZ, ArrowDownZA];
  const Icon = dir === 'asc' ? icons[0] : dir === 'desc' ? icons[1] : ChevronsUpDown;
  const [ascTitle, descTitle] = SORT_TITLES[kind];
  return (
    <Th
      className={className}
      aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none'}
    >
      <button
        type="button"
        onClick={onSort}
        title={dir === null ? ascTitle : dir === 'asc' ? descTitle : 'Bỏ sắp xếp'}
        className={cn(
          '-mx-1.5 inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 uppercase tracking-wider transition hover:bg-contrast/5 hover:text-ink',
          dir && 'text-ink',
        )}
      >
        {children}
        <Icon className={cn('h-3.5 w-3.5', dir ? 'text-primary' : 'opacity-60')} />
      </button>
    </Th>
  );
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      className={cn('border-b border-border/60 px-4 py-3 align-middle text-ink-soft', className)}
      {...props}
    />
  );
}

export function Tr({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('transition-colors hover:bg-contrast/[0.02]', className)} {...props} />;
}
