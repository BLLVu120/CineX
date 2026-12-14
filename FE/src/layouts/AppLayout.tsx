import { useCallback, useState } from 'react';
import { Outlet, ScrollRestoration } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Breadcrumb } from './Breadcrumb';
import { MobileNavDrawer } from './MobileNavDrawer';
import { Sidebar } from './Sidebar';
import { UserMenu } from './UserMenu';

export function AppLayout() {
  const [drawer, setDrawer] = useState(false);
  const close = useCallback(() => setDrawer(false), []);

  return (
    <div className="min-h-screen">
      <Sidebar />
      <MobileNavDrawer open={drawer} onClose={close} />
      <div className="lg:pl-sidebar">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-canvas/80 px-4 backdrop-blur-xl sm:px-6 lg:h-[72px] lg:px-8">
          <button
            type="button"
            className="rounded-lg p-2 text-ink-soft hover:bg-contrast/5 lg:hidden"
            onClick={() => setDrawer(true)}
            aria-label="Mở menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden min-w-0 sm:block">
            <Breadcrumb />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
