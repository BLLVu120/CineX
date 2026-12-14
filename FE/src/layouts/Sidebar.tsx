import { NavLink } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/hooks/useAuth';
import { navFor } from '@/routes/navConfig';
import { roleHome } from '@/routes/roleHome';
import { cn } from '@/utils/cn';

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const groups = navFor(user?.role);
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] items-center px-6">
        <Logo to={roleHome(user?.role)} />
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-4 py-4" aria-label="Điều hướng quản lý">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="eyebrow mb-2 px-3 text-[11px]">{group.label}</p>
            <ul className="space-y-1">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                        isActive
                          ? 'bg-primary-soft text-ink'
                          : 'text-muted hover:bg-contrast/5 hover:text-ink',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span className="absolute -left-4 top-2 h-7 w-1 rounded-r-full bg-primary" />
                        )}
                        <item.icon
                          className={cn(
                            'h-[18px] w-[18px]',
                            isActive ? 'text-primary' : 'text-muted group-hover:text-ink',
                          )}
                        />
                        {item.label}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-sidebar border-r border-border bg-surface/60 backdrop-blur lg:block">
      <SidebarContent />
    </aside>
  );
}
