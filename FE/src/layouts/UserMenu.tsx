import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, LogOut, Ticket, UserRound } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { useAuth } from '@/hooks/useAuth';
import { hasWorkspace } from '@/routes/roleHome';
import { cn } from '@/utils/cn';

export function UserMenu({ compact }: { compact?: boolean }) {
  const { user, logout } = useAuth();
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

  if (!user) return null;

  const item =
    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink-soft transition hover:bg-contrast/5 hover:text-ink';

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-9 items-center gap-2 rounded-full border border-border-strong pl-1 pr-1 transition hover:border-ink-soft hover:bg-contrast/5 md:pr-3"
      >
        <Avatar name={user.fullName || user.email} className="h-7 w-7 text-[11px]" />
        {!compact && (
          <span className="hidden max-w-[160px] truncate text-sm font-semibold text-ink md:block">
            {user.fullName || user.email}
          </span>
        )}
        <ChevronDown
          className={cn('hidden h-4 w-4 text-muted transition md:block', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 animate-scale-in rounded-2xl border border-border bg-surface-raised p-2 shadow-overlay"
        >
          <div className="mb-1 border-b border-border px-3 pb-3 pt-2">
            <p className="truncate text-sm font-semibold">{user.fullName || user.email}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          {/* Vé và hồ sơ chỉ dành cho khách; tài khoản quản lý chỉ có nút đăng xuất. */}
          {!hasWorkspace(user.role) && (
            <>
              <Link to="/tickets" className={item} onClick={() => setOpen(false)} role="menuitem">
                <Ticket className="h-4 w-4" />
                Vé của tôi
              </Link>
              <Link to="/profile" className={item} onClick={() => setOpen(false)} role="menuitem">
                <UserRound className="h-4 w-4" />
                Tài khoản
              </Link>
              <div className="my-1 border-t border-border" />
            </>
          )}
          <button
            type="button"
            role="menuitem"
            className={cn(item, 'text-danger hover:bg-danger-soft hover:text-danger')}
            onClick={() => {
              setOpen(false);
              logout();
            }}
          >
            <LogOut className="h-4 w-4" />
            Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}
