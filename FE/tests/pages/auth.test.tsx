import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sessionEvents } from '@/services/sessionEvents';
import { tokenStorage } from '@/services/tokenStorage';
import { problem } from '../support/fakeApi';
import { fakeApi } from '../support/fakeApi';
import { registerDefaultBackend, users } from '../support/fixtures';
import { expectTitle, makeToken, renderApp, signIn } from '../support/render';

const authResponse = (role: keyof typeof users) => ({
  accessToken: makeToken(),
  expiresAt: '2030-01-01T00:00:00Z',
  user: users[role],
});

const path = (r: ReturnType<typeof renderApp>) => r.router.state.location.pathname;

describe('Đăng nhập', () => {
  it('báo lỗi khi bỏ trống', async () => {
    registerDefaultBackend();
    const app = renderApp('/login');
    await app.user.click(await screen.findByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByText('Nhập email')).toBeInTheDocument();
    expect(screen.getByText('Nhập mật khẩu')).toBeInTheDocument();
  });

  it('đăng nhập khách → trang chủ, nhớ token ở localStorage', async () => {
    registerDefaultBackend();
    fakeApi.on('POST', '/api/auth/login', authResponse('Customer'));
    const app = renderApp('/login');
    await app.user.type(await screen.findByLabelText('Email'), 'khach@test.local');
    await app.user.type(screen.getByLabelText('Mật khẩu'), '123456');
    await app.user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(path(app)).toBe('/'));
    expect(await screen.findByText(/Xin chào, Nguyễn Khách/)).toBeInTheDocument();
    expect(localStorage.getItem(tokenStorage.key)).not.toBeNull();
    expect(fakeApi.callsTo('POST', '/api/auth/login')[0]!.body).toEqual({
      email: 'khach@test.local',
      password: '123456',
    });
  });

  it('không ghi nhớ → sessionStorage; theo redirect an toàn', async () => {
    registerDefaultBackend();
    fakeApi.on('POST', '/api/auth/login', authResponse('Customer'));
    const app = renderApp('/login?redirect=%2Ftickets');
    await app.user.type(await screen.findByLabelText('Email'), 'khach@test.local');
    await app.user.type(screen.getByLabelText('Mật khẩu'), '123456');
    await app.user.click(screen.getByRole('checkbox'));
    await app.user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(path(app)).toBe('/tickets'));
    expect(sessionStorage.getItem(tokenStorage.key)).not.toBeNull();
  });

  it('quản trị viên vào trang tổng quan', async () => {
    registerDefaultBackend('Admin');
    fakeApi.on('POST', '/api/auth/login', authResponse('Admin'));
    const app = renderApp('/login');
    await app.user.type(await screen.findByLabelText('Email'), 'admin@test.local');
    await app.user.type(screen.getByLabelText('Mật khẩu'), '123456');
    await app.user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(path(app)).toBe('/dashboard'));
  });

  it('lỗi theo trường gắn vào form, lỗi khác hiện toast', async () => {
    registerDefaultBackend();
    fakeApi.on(
      'POST',
      '/api/auth/login',
      problem(400, 'x', 'validation', { Email: ['Email chưa đăng ký'] }),
    );
    const app = renderApp('/login');
    await app.user.type(await screen.findByLabelText('Email'), 'a@b.vn');
    await app.user.type(screen.getByLabelText('Mật khẩu'), '1');
    await app.user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByText('Email chưa đăng ký')).toBeInTheDocument();

    fakeApi.on('POST', '/api/auth/login', problem(401, 'Email hoặc mật khẩu không đúng.'));
    await app.user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByText('Email hoặc mật khẩu không đúng.')).toBeInTheDocument();
  });

  it('liên kết sang đăng ký giữ redirect', async () => {
    registerDefaultBackend();
    const app = renderApp('/login?redirect=%2Fprofile');
    await app.user.click(await screen.findByRole('link', { name: 'Đăng ký ngay' }));
    await expectTitle('Đăng ký');
    expect(app.router.state.location.search).toBe('?redirect=%2Fprofile');
    await app.user.click(screen.getByRole('link', { name: 'Đăng nhập' }));
    await expectTitle('Đăng nhập');
  });
});

describe('Đăng ký', () => {
  const fill = async (app: ReturnType<typeof renderApp>) => {
    await app.user.type(await screen.findByLabelText(/Họ và tên/), 'Nguyễn Mới');
    fireEvent.change(screen.getByLabelText(/Ngày sinh/), { target: { value: '2000-05-05' } });
    await app.user.type(screen.getByLabelText(/^Email/), 'moi@test.local');
    await app.user.type(screen.getByLabelText(/Số điện thoại/), '0901234567');
    await app.user.type(screen.getByLabelText(/^Mật khẩu/), '123456');
    await app.user.type(screen.getByLabelText(/Nhập lại mật khẩu/), '123456');
  };

  it('kiểm tra form', async () => {
    registerDefaultBackend();
    const app = renderApp('/register');
    await app.user.click(await screen.findByRole('button', { name: 'Tạo tài khoản' }));
    expect(await screen.findByText('Nhập họ và tên')).toBeInTheDocument();
    expect(screen.getByText('Chọn ngày sinh')).toBeInTheDocument();
  });

  it('tạo tài khoản thành công rồi về trang chủ', async () => {
    registerDefaultBackend();
    fakeApi.on('POST', '/api/auth/register', authResponse('Customer'));
    const app = renderApp('/register');
    await fill(app);
    await app.user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    await waitFor(() => expect(path(app)).toBe('/'));
    expect(fakeApi.callsTo('POST', '/api/auth/register')[0]!.body).toMatchObject({
      fullName: 'Nguyễn Mới',
      dateOfBirth: '2000-05-05',
    });
    expect(sessionStorage.getItem(tokenStorage.key)).not.toBeNull();
  });

  it('email trùng gắn vào trường; lỗi khác toast', async () => {
    registerDefaultBackend();
    fakeApi.on(
      'POST',
      '/api/auth/register',
      problem(409, 'x', 'dup', { email: ['Email đã được sử dụng.'] }),
    );
    const app = renderApp('/register');
    await fill(app);
    await app.user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await screen.findByText('Email đã được sử dụng.')).toBeInTheDocument();
    fakeApi.on('POST', '/api/auth/register', problem(500, 'Máy chủ lỗi'));
    await app.user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await screen.findByText('Máy chủ lỗi')).toBeInTheDocument();
  });
});

describe('Phiên và phân quyền', () => {
  it('chưa đăng nhập vào trang cần đăng nhập → /login?redirect', async () => {
    registerDefaultBackend();
    const app = renderApp('/tickets?x=1');
    await expectTitle('Đăng nhập');
    expect(app.router.state.location.search).toBe('?redirect=%2Ftickets%3Fx%3D1');
  });

  it('đã đăng nhập vào /login → chuyển đi', async () => {
    signIn('Staff');
    const app = renderApp('/login');
    await waitFor(() => expect(path(app)).toBe('/staff/check-in'));
  });

  it('đã đăng nhập vào /login có redirect', async () => {
    signIn('Customer');
    const app = renderApp('/login?redirect=%2Fprofile');
    await waitFor(() => expect(path(app)).toBe('/profile'));
  });

  it('nhân viên vào khu khách → trang quản lý của mình', async () => {
    signIn('Owner');
    const app = renderApp('/movies');
    await waitFor(() => expect(path(app)).toBe('/dashboard'));
  });

  it('sai vai trò → 403', async () => {
    signIn('Owner');
    const app = renderApp('/admin/users');
    await expectTitle('403');
    expect(path(app)).toBe('/403');
  });

  it('token hết hạn bị xoá; /me lỗi → khách vãng lai', async () => {
    registerDefaultBackend();
    tokenStorage.set(makeToken(-10), true);
    renderApp('/');
    await screen.findAllByRole('link', { name: 'Đăng nhập' });
    expect(tokenStorage.get()).toBeNull();

    tokenStorage.set(makeToken(), true);
    fakeApi.on('GET', '/api/auth/me', problem(403, 'Tài khoản bị khoá'));
    renderApp('/');
    await waitFor(() => expect(tokenStorage.get()).toBeNull());
  });

  it('sự kiện hết phiên và đăng xuất ở tab khác', async () => {
    signIn('Customer');
    renderApp('/');
    expect(await screen.findByRole('link', { name: 'Vé của tôi' })).toBeInTheDocument();
    act(() => sessionEvents.emit({ type: 'expired' }));
    expect(await screen.findByText(/Phiên đăng nhập đã hết hạn/)).toBeInTheDocument();
    expect(tokenStorage.get()).toBeNull();
  });

  it('storage event xoá token → đăng xuất', async () => {
    signIn('Customer');
    renderApp('/');
    await screen.findByRole('link', { name: 'Vé của tôi' });
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'khác', newValue: null }));
      window.dispatchEvent(new StorageEvent('storage', { key: tokenStorage.key, newValue: null }));
    });
    expect(await screen.findAllByRole('link', { name: 'Đăng ký' })).not.toHaveLength(0);
    expect(tokenStorage.get()).toBeNull();
  });
});

describe('Header và menu người dùng', () => {
  it('khách: menu mobile, vé, tài khoản, đăng xuất', async () => {
    signIn('Customer');
    const app = renderApp('/movies?tab=soon');
    await expectTitle('Phim sắp chiếu');
    fireEvent.scroll(window);
    await app.user.click(screen.getByLabelText('Mở menu'));
    expect(screen.getAllByRole('link', { name: 'Sắp chiếu' }).length).toBeGreaterThan(1);
    await app.user.click(screen.getByLabelText('Đóng menu'));

    const trigger = screen.getByRole('button', { name: /Nguyễn Khách/ });
    await app.user.click(trigger);
    const menu = screen.getByRole('menu');
    expect(within(menu).getByText('khach@test.local')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    await app.user.click(trigger);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
    await app.user.click(trigger);
    await app.user.click(screen.getByRole('menuitem', { name: 'Tài khoản' }));
    await expectTitle('Tài khoản của tôi');
    await app.user.click(screen.getByRole('button', { name: /Nguyễn Khách/ }));
    await app.user.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));
    expect(await screen.findByText('Bạn đã đăng xuất.')).toBeInTheDocument();
    await expectTitle('Đăng nhập');
  });

  it('khách vãng lai: menu mobile có Đăng nhập', async () => {
    registerDefaultBackend();
    const app = renderApp('/');
    await app.user.click(await screen.findByLabelText('Mở menu'));
    expect(screen.getAllByRole('link', { name: 'Đăng nhập' }).length).toBe(2);
  });

  it('khu quản lý: drawer mobile, sidebar, menu chỉ có đăng xuất', async () => {
    signIn('Admin');
    const app = renderApp('/dashboard');
    await expectTitle('Tổng quan kinh doanh');
    await app.user.click(screen.getByLabelText('Mở menu'));
    const drawerClose = screen.getAllByLabelText('Đóng menu');
    expect(drawerClose).toHaveLength(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByLabelText('Đóng menu')).toBeNull();
    await app.user.click(screen.getByLabelText('Mở menu'));
    fireEvent.click(screen.getByLabelText('Đóng menu').parentElement!.previousElementSibling!);
    expect(screen.queryByLabelText('Đóng menu')).toBeNull();
    await app.user.click(screen.getByLabelText('Mở menu'));
    const drawer = screen.getByLabelText('Đóng menu').parentElement!;
    await app.user.click(within(drawer).getByRole('link', { name: 'Người dùng' }));
    await expectTitle('Người dùng');
    expect(screen.queryByLabelText('Đóng menu')).toBeNull();

    await app.user.click(screen.getByRole('button', { name: /Phạm Quản Trị/ }));
    expect(screen.queryByRole('menuitem', { name: 'Vé của tôi' })).toBeNull();
    await app.user.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));
    await expectTitle('Đăng nhập');
  });
});
