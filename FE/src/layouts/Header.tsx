import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { buttonStyles } from '@/components/ui/buttonStyles';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/utils/cn';
import { UserMenu } from './UserMenu';

const links = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/movies?tab=now', label: 'Đang chiếu', match: 'now' },
  { to: '/movies?tab=soon', label: 'Sắp chiếu', match: 'soon' },
];

export function Header() {
  const { status } = useAuth();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setMobileOpen(false), [location.pathname, location.search]);

  const tab = new URLSearchParams(location.search).get('tab') ?? 'now';
  const isActive = (l: (typeof links)[number]) =>
    l.match ? location.pathname === '/movies' && tab === l.match : location.pathname === l.to;

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-all duration-300',
        scrolled || mobileOpen
          ? 'border-b border-contrast/5 bg-canvas/85 backdrop-blur-xl'
          : 'bg-gradient-to-b from-canvas/90 to-transparent',
      )}
    >
      <div className="container-page flex h-16 items-center gap-6 lg:h-[72px]">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Điều hướng chính">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={cn(
                'relative rounded-lg px-3.5 py-2 text-sm font-medium transition',
                isActive(l) ? 'text-ink' : 'text-ink-soft hover:text-ink',
              )}
            >
              {l.label}
              {isActive(l) && (
                <span className="absolute inset-x-3.5 -bottom-0.5 h-0.5 rounded-full bg-primary" />
              )}
            </NavLink>
          ))}
          {status === 'authenticated' && (
            <NavLink
              to="/tickets"
              className={({ isActive: a }) =>
                cn(
                  'rounded-lg px-3.5 py-2 text-sm font-medium transition',
                  a ? 'text-ink' : 'text-ink-soft hover:text-ink',
                )
              }
            >
              Vé của tôi
            </NavLink>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {status === 'authenticated' ? (
            <UserMenu />
          ) : status === 'anonymous' ? (
            <>
              <Link to="/login" className={buttonStyles('outline', 'sm', 'hidden sm:inline-flex')}>
                Đăng nhập
              </Link>
              <Link to="/register" className={buttonStyles('primary', 'sm')}>
                Đăng ký
              </Link>
            </>
          ) : null}
          <button
            type="button"
            className="rounded-lg p-2 text-ink-soft hover:bg-contrast/5 md:hidden"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {mobileOpen && (
        <nav className="container-page animate-fade-in space-y-1 pb-4 md:hidden">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={cn(
                'block rounded-xl px-4 py-3 text-sm font-medium',
                isActive(l) ? 'bg-primary-soft text-primary' : 'text-ink-soft hover:bg-contrast/5',
              )}
            >
              {l.label}
            </Link>
          ))}
          {status === 'authenticated' && (
            <Link
              to="/tickets"
              className="block rounded-xl px-4 py-3 text-sm font-medium text-ink-soft hover:bg-contrast/5"
            >
              Vé của tôi
            </Link>
          )}
          {status === 'anonymous' && (
            <Link
              to="/login"
              className="block rounded-xl px-4 py-3 text-sm font-medium text-ink-soft hover:bg-contrast/5"
            >
              Đăng nhập
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
