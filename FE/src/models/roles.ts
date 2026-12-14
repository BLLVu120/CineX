export const ROLES = {
  admin: 'Admin',
  customer: 'Customer',
  owner: 'Owner',
  staff: 'Staff',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ALL_ROLES: Role[] = [ROLES.admin, ROLES.owner, ROLES.staff, ROLES.customer];

/** Tên hiển thị của vai trò. */
export const ROLE_LABELS: Record<string, string> = {
  Admin: 'Quản trị viên',
  Owner: 'Chủ rạp',
  Staff: 'Nhân viên',
  Customer: 'Khách hàng',
};
