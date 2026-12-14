import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { isAgeRating } from '@/models/ageRatings';
import { ROLES } from '@/models/roles';
import { matchNav, navFor } from '@/routes/navConfig';
import { hasWorkspace, roleHome } from '@/routes/roleHome';
import { adminApi } from '@/services/adminApi';
import { cleanParams, toFormData } from '@/services/apiClient';
import {
  ApiError,
  applyFieldErrors,
  errorMessage,
  isApiError,
  normalizeApiError,
} from '@/services/apiError';
import { authApi } from '@/services/authApi';
import { bookingsApi } from '@/services/bookingsApi';
import { manageApi } from '@/services/manageApi';
import { moviesApi } from '@/services/moviesApi';
import { profileApi } from '@/services/profileApi';
import { queryClient } from '@/services/queryClient';
import { reportsApi } from '@/services/reportsApi';
import { sessionEvents } from '@/services/sessionEvents';
import { staffApi } from '@/services/staffApi';
import { tokenStorage } from '@/services/tokenStorage';
import { fakeApi, problem, reply } from '../support/fakeApi';

const axiosError = (status?: number, data?: unknown, code?: string) =>
  new AxiosError(
    'x',
    code,
    undefined,
    {},
    status === undefined
      ? undefined
      : {
          status,
          data,
          statusText: '',
          headers: new AxiosHeaders(),
          config: { headers: new AxiosHeaders() },
        },
  );

describe('normalizeApiError', () => {
  it('giữ nguyên ApiError', () => {
    const e = new ApiError({ status: 400, kind: 'http', message: 'x' });
    expect(normalizeApiError(e)).toBe(e);
    expect(isApiError(e)).toBe(true);
    expect(isApiError(new Error())).toBe(false);
  });

  it('lỗi huỷ, mạng, quá thời gian', () => {
    expect(normalizeApiError(axiosError(undefined, undefined, 'ERR_CANCELED')).kind).toBe(
      'canceled',
    );
    const network = normalizeApiError(axiosError(undefined, undefined, 'ERR_NETWORK'));
    expect(network.kind).toBe('network');
    expect(network.isNetworkError).toBe(true);
    expect(network.message).toMatch(/Không kết nối/);
    const timeout = normalizeApiError(axiosError(undefined, undefined, 'ECONNABORTED'));
    expect(timeout.kind).toBe('timeout');
    expect(timeout.isNetworkError).toBe(true);
    expect(normalizeApiError(axiosError(undefined, undefined, 'ETIMEDOUT')).kind).toBe('timeout');
  });

  it('dùng thông điệp tiếng Việt của BE', () => {
    const e = normalizeApiError(
      axiosError(409, { detail: 'Ghế đã có người đặt.', code: 'seat_taken' }),
    );
    expect(e.message).toBe('Ghế đã có người đặt.');
    expect(e.code).toBe('seat_taken');
    expect(e.status).toBe(409);
    expect(e.isNetworkError).toBe(false);
    expect(normalizeApiError(axiosError(400, { title: 'Tiêu đề lỗi' })).message).toBe(
      'Tiêu đề lỗi',
    );
  });

  it.each([
    [400, 'Dữ liệu chưa hợp lệ'],
    [422, 'Dữ liệu chưa hợp lệ'],
    [401, 'Phiên đăng nhập'],
    [403, 'không có quyền'],
    [404, 'Không tìm thấy'],
    [409, 'Dữ liệu đã thay đổi'],
    [429, 'quá nhanh'],
    [418, 'Đã có lỗi xảy ra'],
    [500, 'Máy chủ gặp sự cố'],
    [503, 'Máy chủ gặp sự cố'],
  ])('thông điệp mặc định cho %i', (status, text) => {
    expect(normalizeApiError(axiosError(status, { title: 'Not Found' })).message).toContain(text);
  });

  it('429 luôn dùng thông điệp chờ; body không phải object', () => {
    expect(normalizeApiError(axiosError(429, { detail: 'Too many' })).message).toMatch(/quá nhanh/);
    expect(normalizeApiError(axiosError(404, 'text')).message).toMatch(/Không tìm thấy/);
  });

  it('lấy lỗi trường đầu tiên khi tiêu đề là mặc định', () => {
    const e = normalizeApiError(
      axiosError(400, {
        title: 'One or more validation errors occurred.',
        errors: { email: ['Email đã tồn tại'], password: [] },
      }),
    );
    expect(e.message).toBe('Email đã tồn tại');
    expect(e.fieldErrors).toEqual({ email: 'Email đã tồn tại' });
    const empty = normalizeApiError(axiosError(400, { title: 'Unauthorized', errors: { a: [] } }));
    expect(empty.message).toMatch(/Dữ liệu chưa hợp lệ/);
    expect(new ApiError({ status: 1, kind: 'http', message: '' }).fieldErrors).toEqual({});
  });

  it('lỗi lạ', () => {
    expect(normalizeApiError(new Error('x')).kind).toBe('unknown');
    expect(errorMessage('x')).toMatch(/Đã có lỗi/);
  });

  it('applyFieldErrors gắn lỗi theo trường không phân biệt hoa thường', () => {
    const setError = vi.fn();
    const err = new ApiError({
      status: 400,
      kind: 'http',
      message: 'x',
      errors: { Email: ['Trùng'], other: ['y'] },
    });
    expect(applyFieldErrors(err, setError, ['email', 'password'])).toBe(true);
    expect(setError).toHaveBeenCalledWith('email', { type: 'server', message: 'Trùng' });
    expect(applyFieldErrors(new Error(), setError, ['email'])).toBe(false);
  });
});

describe('apiClient', () => {
  it('cleanParams bỏ giá trị rỗng', () => {
    expect(cleanParams({ a: 1, b: '', c: null, d: undefined, e: 0, f: false })).toEqual({
      a: 1,
      e: 0,
      f: false,
    });
  });

  it('toFormData: mảng thành nhiều trường, kèm tệp', () => {
    const file = new File(['x'], 'p.jpg');
    const form = toFormData(
      { title: 'A', ids: [1, 2], empty: '', none: null },
      { field: 'poster', value: file },
    );
    expect(form.getAll('ids')).toEqual(['1', '2']);
    expect(form.get('title')).toBe('A');
    expect(form.has('empty')).toBe(false);
    expect(form.get('poster')).toBeInstanceOf(File);
    expect(toFormData({}, { field: 'poster', value: null }).has('poster')).toBe(false);
  });

  it('gắn Bearer token, trừ khi skipAuth', async () => {
    tokenStorage.set('tok', true);
    fakeApi.on('GET', '/api/auth/me', { id: 1 });
    fakeApi.on('POST', '/api/auth/login', { accessToken: 'a' });
    await authApi.me();
    await authApi.login({ email: 'a', password: 'b' });
    expect(fakeApi.callsTo('GET', '/api/auth/me')[0]!.headers.Authorization).toBe('Bearer tok');
    expect(fakeApi.callsTo('POST', '/api/auth/login')[0]!.headers.Authorization).toBeUndefined();
  });

  it('401 trên request có token phát sự kiện hết phiên', async () => {
    const listener = vi.fn();
    const off = sessionEvents.subscribe(listener);
    fakeApi.on('GET', '/api/users/me', problem(401, 'Unauthorized'));
    fakeApi.on('POST', '/api/auth/login', problem(401, 'Sai mật khẩu'));
    await expect(profileApi.get()).rejects.toBeInstanceOf(ApiError);
    expect(listener).not.toHaveBeenCalled();
    tokenStorage.set('tok', false);
    await expect(profileApi.get()).rejects.toMatchObject({ status: 401 });
    expect(listener).toHaveBeenCalledWith({ type: 'expired' });
    await expect(authApi.login({ email: 'a', password: 'b' })).rejects.toMatchObject({
      message: 'Sai mật khẩu',
    });
    expect(listener).toHaveBeenCalledTimes(1);
    off();
  });
});

describe('tokenStorage', () => {
  it('nhớ đăng nhập → localStorage, không → sessionStorage', () => {
    tokenStorage.set('a', true);
    expect(localStorage.getItem(tokenStorage.key)).toBe('a');
    tokenStorage.set('b', false);
    expect(localStorage.getItem(tokenStorage.key)).toBeNull();
    expect(tokenStorage.get()).toBe('b');
    tokenStorage.clear();
    expect(tokenStorage.get()).toBeNull();
  });

  it('không ném lỗi khi storage bị chặn', () => {
    const boom = () => {
      throw new Error('x');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(boom);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(boom);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(boom);
    expect(tokenStorage.get()).toBeNull();
    expect(() => tokenStorage.set('a', true)).not.toThrow();
    expect(() => tokenStorage.clear()).not.toThrow();
  });

  it('không truy cập được window.localStorage', () => {
    const spy = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(() => tokenStorage.set('a', true)).not.toThrow();
    spy.mockRestore();
  });
});

describe('queryClient retry', () => {
  it('không thử lại lỗi 4xx, thử lại tối đa 2 lần với lỗi khác', () => {
    const retry = queryClient.getDefaultOptions().queries!.retry as (
      n: number,
      e: unknown,
    ) => boolean;
    expect(retry(0, new ApiError({ status: 404, kind: 'http', message: '' }))).toBe(false);
    expect(retry(0, new ApiError({ status: 500, kind: 'http', message: '' }))).toBe(true);
    expect(retry(2, new Error())).toBe(false);
  });
});

describe('các service gọi đúng endpoint', () => {
  it('gọi toàn bộ hàm', async () => {
    const ok = () => reply(200, { ok: true });
    fakeApi.on('GET', /.*/, ok);
    fakeApi.on('POST', /.*/, ok);
    fakeApi.on('PUT', /.*/, ok);
    fakeApi.on('PATCH', /.*/, ok);
    fakeApi.on('DELETE', /.*/, undefined);
    const file = new File(['x'], 'a.png');
    const movie = { title: 'A', categoryIds: [1], durationMinutes: 90, status: 'Active' as const };
    const food = { name: 'a', price: 1, stock: 1, status: 'Active' as const };
    const discount = { code: 'A', percent: 1, startDate: null, endDate: null };

    await authApi.register({
      fullName: 'a',
      email: 'b',
      password: 'c',
      phoneNumber: '0',
      dateOfBirth: null,
    });
    await adminApi.users({ search: 'x', page: 1 });
    await adminApi.createUser({
      fullName: 'a',
      email: 'b',
      password: 'c',
      role: 'Staff',
      isActive: true,
    });
    await adminApi.updateUser(5, { role: 'Staff', isActive: false });
    await adminApi.deleteUser(5);
    await adminApi.movies({ status: '' });
    await adminApi.movie(3);
    await adminApi.createMovie(movie, file);
    await adminApi.updateMovie(3, movie, null);
    await adminApi.setMovieStatus(3, 'Inactive');
    await bookingsApi.seatMap(1);
    await bookingsApi.releaseHold(1);
    await bookingsApi.foods();
    await bookingsApi.availableDiscounts();
    await bookingsApi.checkDiscount('SALE');
    await bookingsApi.quote({ showtimeId: 1, seatIds: [1], items: [] });
    await bookingsApi.checkout({ showtimeId: 1, seatIds: [1], items: [] });
    await bookingsApi.paymentResult('vnp_TxnRef=1');
    await bookingsApi.paymentResult('?vnp_TxnRef=2');
    await bookingsApi.mine();
    await bookingsApi.detail(4);
    await manageApi.cinemas();
    await manageApi.createCinema({ name: 'a', location: 'b', city: 'c' });
    await manageApi.deleteCinema(1);
    await manageApi.deleteRoom(2);
    await manageApi.cinemaRooms(1);
    await manageApi.rooms();
    await manageApi.createRoom({ cinemaId: 1, name: 'P', rows: [], isActive: true });
    await manageApi.roomLayout(2);
    await manageApi.setRoomStatus(2, false);
    await manageApi.addSeat(3);
    await manageApi.setSeatStatus(4, 'Inactive');
    await manageApi.movieOptions();
    await manageApi.roomWeek(2, '2026-12-07');
    await manageApi.createShowtimes({
      roomId: 2,
      movieId: 1,
      date: null,
      startTime: null,
      autoFill: true,
    });
    await manageApi.updateShowtime(9, { movieId: 1, date: null, startTime: null });
    await manageApi.deleteShowtime(9);
    await manageApi.foods();
    await manageApi.createFood(food, file);
    await manageApi.updateFood(1, food, null);
    await manageApi.deleteFood(1);
    await manageApi.discounts();
    await manageApi.createDiscount(discount);
    await manageApi.updateDiscount(1, discount);
    await manageApi.deleteDiscount(1);
    await moviesApi.createReview(1, { rating: 5, comment: 'hay' });
    await profileApi.update({ fullName: 'a', email: 'b', phoneNumber: 'c', dateOfBirth: null });
    await profileApi.changePassword({ currentPassword: 'a', newPassword: 'b' });
    await reportsApi.dashboard();
    await staffApi.today();
    await staffApi.lookup('AB 1');
    await staffApi.checkIn('AB 1');

    const urls = fakeApi.calls.map((c) => `${c.method} ${c.url}`);
    expect(urls).toHaveLength(52);
    expect(urls).toContain('PATCH /api/admin/movies/3/status');
    expect(urls).toContain('POST /api/staff/tickets/AB%201/check-in');
    expect(urls).toContain('PUT /api/manage/seats/4/status');
    expect(urls).toContain('DELETE /api/manage/rooms/2');
    expect(
      fakeApi.callsTo('GET', '/api/bookings/payment-result').map((c) => c.params.vnp_TxnRef),
    ).toEqual(['1', '2']);
    expect(fakeApi.callsTo('GET', '/api/reports/dashboard')[0]!.params).toEqual({ months: 6 });
    expect(fakeApi.callsTo('GET', '/api/admin/movies')[0]!.params).toEqual({});
    expect(fakeApi.callsTo('POST', '/api/admin/movies')[0]!.body).toBeInstanceOf(FormData);
  });
});

describe('roleHome / navConfig / ageRatings', () => {
  it('trang đích theo vai trò', () => {
    expect(roleHome(ROLES.admin)).toBe('/dashboard');
    expect(roleHome(ROLES.owner)).toBe('/dashboard');
    expect(roleHome(ROLES.staff)).toBe('/staff/check-in');
    expect(roleHome(ROLES.customer)).toBe('/');
    expect(roleHome(null)).toBe('/');
    expect(hasWorkspace('Staff')).toBe(true);
    expect(hasWorkspace('Customer')).toBe(false);
  });

  it('menu theo vai trò', () => {
    expect(navFor(undefined)).toEqual([]);
    expect(navFor('Customer')).toEqual([]);
    expect(navFor('Staff').flatMap((g) => g.items.map((i) => i.to))).toEqual(['/staff/check-in']);
    expect(navFor('Admin').flatMap((g) => g.items)).toHaveLength(8);
    expect(navFor('Owner').flatMap((g) => g.items.map((i) => i.to))).not.toContain('/admin/users');
    expect(matchNav('/manage/cinemas/1')?.item.label).toBe('Rạp & phòng chiếu');
    expect(matchNav('/dashboard')?.group.label).toBe('Tổng quan');
    expect(matchNav('/xyz')).toBeNull();
  });

  it('isAgeRating', () => {
    expect(isAgeRating('T18')).toBe(true);
    expect(isAgeRating('X')).toBe(false);
    expect(isAgeRating(5)).toBe(false);
  });
});
