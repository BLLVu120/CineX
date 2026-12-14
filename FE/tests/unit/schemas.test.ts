import { describe, expect, it } from 'vitest';
import { movieSchema } from '@/pages/admin-movies/schemas';
import { createUserSchema } from '@/pages/admin-users/schemas';
import { loginSchema, registerSchema } from '@/pages/auth/schemas';
import { passwordSchema, profileSchema } from '@/pages/profile/schemas';
import { addDays, today } from '@/utils/date';

type Parsed = { success: boolean; error?: { issues: { message: string }[] } };
const firstError = (r: Parsed) => (r.success ? null : r.error!.issues[0]!.message);

describe('auth schemas', () => {
  it('đăng nhập', () => {
    expect(loginSchema.safeParse({ email: 'a@b.vn', password: 'x', remember: true }).success).toBe(
      true,
    );
    expect(firstError(loginSchema.safeParse({ email: '', password: 'x', remember: false }))).toBe(
      'Nhập email',
    );
    expect(
      firstError(loginSchema.safeParse({ email: 'abc', password: 'x', remember: false })),
    ).toBe('Email không hợp lệ');
    expect(
      firstError(loginSchema.safeParse({ email: 'a@b.vn', password: '', remember: false })),
    ).toBe('Nhập mật khẩu');
  });

  const reg = {
    fullName: 'Nguyễn An',
    email: 'a@b.vn',
    phoneNumber: '0901234567',
    dateOfBirth: '2000-01-01',
    password: '123456',
    confirmPassword: '123456',
  };

  it.each([
    [{ confirmPassword: 'x' }, 'Mật khẩu nhập lại không khớp'],
    [{ phoneNumber: '123' }, 'Số điện thoại bắt đầu bằng 0, gồm 10-11 chữ số'],
    [{ dateOfBirth: '' }, 'Chọn ngày sinh'],
    [{ dateOfBirth: today() }, 'Ngày sinh không hợp lệ'],
    [{ fullName: 'A' }, 'Nhập họ và tên'],
    [{ email: 'x' }, 'Email không hợp lệ'],
    [{ password: '1', confirmPassword: '1' }, 'Mật khẩu tối thiểu 6 ký tự'],
  ])('đăng ký lỗi %o', (patch, message) => {
    expect(registerSchema.safeParse(reg).success).toBe(true);
    expect(firstError(registerSchema.safeParse({ ...reg, ...patch }))).toBe(message);
  });
});

describe('profile schemas', () => {
  it('hồ sơ', () => {
    const p = {
      fullName: 'Nguyễn An',
      email: 'a@b.vn',
      phoneNumber: '0901234567',
      dateOfBirth: '',
    };
    expect(profileSchema.safeParse(p).success).toBe(true);
    expect(firstError(profileSchema.safeParse({ ...p, dateOfBirth: addDays(today(), 1) }))).toBe(
      'Ngày sinh không hợp lệ',
    );
  });

  it('đổi mật khẩu', () => {
    const ok = { currentPassword: 'a', newPassword: '123456', confirmPassword: '123456' };
    expect(passwordSchema.safeParse(ok).success).toBe(true);
    expect(firstError(passwordSchema.safeParse({ ...ok, confirmPassword: '1' }))).toBe(
      'Mật khẩu nhập lại không khớp',
    );
    expect(firstError(passwordSchema.safeParse({ ...ok, currentPassword: '' }))).toBe(
      'Nhập mật khẩu',
    );
  });
});

describe('createUserSchema', () => {
  const u = {
    fullName: 'Trần B',
    email: 'b@c.vn',
    phoneNumber: '',
    password: '123456',
    role: 'Staff',
    isActive: true,
  };
  it('cho phép bỏ trống số điện thoại, kiểm tra khi có nhập', () => {
    expect(createUserSchema.safeParse(u).success).toBe(true);
    expect(createUserSchema.safeParse({ ...u, phoneNumber: '0901234567' }).success).toBe(true);
    expect(firstError(createUserSchema.safeParse({ ...u, phoneNumber: '12' }))).toMatch(
      /Số điện thoại/,
    );
    expect(createUserSchema.safeParse({ ...u, role: 'Root' }).success).toBe(false);
  });
});

describe('movieSchema', () => {
  const m = {
    title: 'Phim',
    description: '',
    categoryIds: [1],
    releaseDate: '2026-12-01',
    durationMinutes: '120',
    trailerUrl: '',
    director: '',
    actors: '',
    ageRating: '' as const,
    language: '',
    status: 'Active' as const,
  };

  it('hợp lệ và ép kiểu thời lượng', () => {
    const r = movieSchema.safeParse({ ...m, trailerUrl: 'https://youtu.be/x', ageRating: 'T13' });
    expect(r.success && r.data.durationMinutes).toBe(120);
  });

  it.each([
    [{ title: ' ' }, 'Nhập tên phim'],
    [{ categoryIds: [] }, 'Chọn ít nhất một thể loại'],
    [{ categoryIds: [1, 2, 3, 4, 5, 6] }, 'Chọn tối đa 5 thể loại'],
    [{ releaseDate: '' }, 'Chọn ngày khởi chiếu'],
    [{ durationMinutes: '0' }, 'Thời lượng từ 1 đến 600 phút'],
    [{ durationMinutes: '601' }, 'Thời lượng từ 1 đến 600 phút'],
    [{ durationMinutes: '1.5' }, 'Thời lượng từ 1 đến 600 phút'],
    [{ trailerUrl: 'youtube.com' }, 'Link trailer không hợp lệ'],
  ])('%o → %s', (patch, message) => {
    expect(firstError(movieSchema.safeParse({ ...m, ...patch }))).toBe(message);
  });
});
