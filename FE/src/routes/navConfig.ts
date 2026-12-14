import type { LucideIcon } from 'lucide-react';
import {
  Building2,
  CalendarClock,
  Clapperboard,
  LayoutDashboard,
  Popcorn,
  ScanLine,
  TicketPercent,
  Users,
} from 'lucide-react';
import { ROLES, type Role } from '@/models/roles';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const management: Role[] = [ROLES.owner, ROLES.admin];

export const navGroups: NavGroup[] = [
  {
    label: 'Tổng quan',
    items: [{ to: '/dashboard', label: 'Tổng quan', icon: LayoutDashboard, roles: management }],
  },
  {
    label: 'Vận hành',
    items: [
      {
        to: '/manage/showtimes',
        label: 'Lịch chiếu',
        icon: CalendarClock,
        roles: management,
      },
      { to: '/manage/cinemas', label: 'Rạp & phòng chiếu', icon: Building2, roles: management },
      {
        to: '/staff/check-in',
        label: 'Soát vé',
        icon: ScanLine,
        roles: [ROLES.staff, ...management],
      },
    ],
  },
  {
    label: 'Danh mục',
    items: [
      {
        to: '/admin/movies',
        label: 'Quản lý phim',
        icon: Clapperboard,
        roles: [ROLES.admin],
      },
      { to: '/manage/foods', label: 'Bắp nước', icon: Popcorn, roles: management },
      {
        to: '/manage/discounts',
        label: 'Mã giảm giá',
        icon: TicketPercent,
        roles: management,
      },
    ],
  },
  {
    label: 'Hệ thống',
    items: [{ to: '/admin/users', label: 'Người dùng', icon: Users, roles: [ROLES.admin] }],
  },
];

export function navFor(role: Role | undefined): NavGroup[] {
  if (!role) return [];
  return navGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) }))
    .filter((g) => g.items.length > 0);
}

export interface NavMatch {
  group: NavGroup;
  item: NavItem;
}

/** Mục menu ứng với đường dẫn hiện tại (dùng cho breadcrumb và icon đầu trang). */
export function matchNav(pathname: string): NavMatch | null {
  for (const group of navGroups) {
    const item = group.items.find((i) => pathname === i.to || pathname.startsWith(`${i.to}/`));
    if (item) return { group, item };
  }
  return null;
}
