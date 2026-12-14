import { describe, it } from 'vitest';
import type { Role } from '@/models/roles';
import { registerDefaultBackend } from '../support/fixtures';
import { expectTitle, renderApp, signIn } from '../support/render';

const cases: [string, Role | null, string][] = [
  ['/', null, 'CineX - Đặt vé'],
  ['/movies', null, 'Phim đang chiếu'],
  ['/movies?tab=soon', null, 'Phim sắp chiếu'],
  ['/movies/1', null, 'Phim Nổi Bật'],
  ['/login', null, 'Đăng nhập'],
  ['/register', null, 'Đăng ký'],
  ['/khong-ton-tai', null, '404'],
  ['/403', null, '403'],
  ['/booking/10', 'Customer', 'Phim Nổi Bật'],
  ['/tickets', 'Customer', 'Vé của tôi'],
  ['/tickets/7', 'Customer', 'Chi tiết vé'],
  ['/profile', 'Customer', 'Tài khoản của tôi'],
  ['/dashboard', 'Owner', 'Tổng quan kinh doanh'],
  ['/manage/cinemas', 'Owner', 'Rạp & phòng chiếu'],
  ['/manage/showtimes', 'Owner', 'Lịch chiếu'],
  ['/manage/foods', 'Owner', 'Bắp nước'],
  ['/manage/discounts', 'Admin', 'Mã giảm giá'],
  ['/admin/users', 'Admin', 'Người dùng'],
  ['/admin/movies', 'Admin', 'Quản lý phim'],
  ['/staff/check-in', 'Staff', 'Soát vé'],
];

describe('mọi route dựng được', () => {
  it.each(cases)('%s (%s)', async (path, role, title) => {
    if (role) signIn(role);
    else registerDefaultBackend();
    renderApp(path);
    await expectTitle(title);
  });
});
