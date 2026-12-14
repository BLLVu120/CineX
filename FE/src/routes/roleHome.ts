import { ROLES, type Role } from '@/models/roles';

/** Trang đích sau khi đăng nhập theo vai trò. */
export function roleHome(role: Role | string | null | undefined): string {
  switch (role) {
    case ROLES.admin:
    case ROLES.owner:
      return '/dashboard';
    case ROLES.staff:
      return '/staff/check-in';
    default:
      return '/';
  }
}

/** Vai trò có khu quản lý riêng (sidebar). */
export function hasWorkspace(role: Role | string | null | undefined): boolean {
  return role === ROLES.admin || role === ROLES.owner || role === ROLES.staff;
}
