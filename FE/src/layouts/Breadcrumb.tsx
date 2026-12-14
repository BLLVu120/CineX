import { useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { matchNav } from '@/routes/navConfig';
import { cn } from '@/utils/cn';

interface Crumb {
  label: string;
}

function crumbsFor(pathname: string): Crumb[] {
  const match = matchNav(pathname);
  if (!match) return [];
  const { group, item } = match;
  // Nhóm có một mục trùng tên (vd "Tổng quan") thì không lặp lại.
  return group.label === item.label
    ? [{ label: item.label }]
    : [{ label: group.label }, { label: item.label }];
}

/** Đường dẫn trang quản lý hiện tại: Trang quản lý › Nhóm › Trang. */
export function Breadcrumb() {
  const { pathname } = useLocation();
  const crumbs: Crumb[] = [{ label: 'Trang quản lý' }, ...crumbsFor(pathname)];

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1.5 text-sm">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li
              key={`${c.label}-${i}`}
              className={cn('flex items-center gap-1.5', last ? 'min-w-0' : 'shrink-0')}
            >
              {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />}
              <span
                className={last ? 'truncate font-semibold text-ink' : 'text-muted'}
                aria-current={last ? 'page' : undefined}
              >
                {c.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
