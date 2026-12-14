import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ProfilePage from '@/pages/profile/ProfilePage';
import { fakeApi, problem } from '../support/fakeApi';
import { bookingDetail, profile, registerDefaultBackend } from '../support/fixtures';
import { expectTitle, renderApp, renderWithProviders, signIn } from '../support/render';

describe('Vé của tôi', () => {
  it('chia vé sắp xem / lịch sử', async () => {
    signIn('Customer');
    const app = renderApp('/tickets');
    expect(await screen.findByRole('heading', { name: 'Phim vé 1' })).toBeInTheDocument();
    expect(screen.queryByText('Phim vé 2')).toBeNull();
    await app.user.click(screen.getByRole('tab', { name: /Lịch sử/ }));
    expect(screen.getByText('Vé đã sử dụng, đã hết hạn hoặc đã bị huỷ.')).toBeInTheDocument();
    const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(['Phim vé 4', 'Phim vé 2', 'Phim vé 3']);
    await app.user.click(screen.getAllByRole('link', { name: /Phim vé 2/ })[0]!);
    await expectTitle('Chi tiết vé');
  });

  it('không có vé; lỗi tải', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/bookings/me', []);
    const app = renderApp('/tickets');
    expect(await screen.findByText('Bạn chưa có vé nào sắp xem')).toBeInTheDocument();
    await app.user.click(screen.getByRole('tab', { name: /Lịch sử/ }));
    expect(screen.getByText('Chưa có lịch sử đặt vé')).toBeInTheDocument();
  });

  it('lỗi tải vé', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/bookings/me', problem(400, 'Lỗi tải vé'));
    renderApp('/tickets');
    expect(await screen.findByText('Lỗi tải vé')).toBeInTheDocument();
  });
});

describe('Chi tiết vé', () => {
  it('hiện ghế, bắp nước, giảm giá và rạp', async () => {
    signIn('Customer');
    renderApp('/tickets/7');
    expect(await screen.findByText('AB123456')).toBeInTheDocument();
    expect(screen.getByText('Chưa sử dụng')).toBeInTheDocument();
    expect(screen.getByText('Giảm giá (SALE10 -10%)')).toBeInTheDocument();
    expect(screen.getByText('-32.000đ')).toBeInTheDocument();
    expect(screen.getByText('288.000đ')).toBeInTheDocument();
    expect(screen.getByText('72 Lê Thánh Tôn')).toBeInTheDocument();
  });

  it('không giảm giá, không có địa chỉ rạp', async () => {
    signIn('Customer');
    fakeApi.on(
      'GET',
      '/api/bookings/:id',
      bookingDetail({
        total: 320000,
        discountCode: null,
        cinemaLocation: null,
        seats: [{ name: 'A1', type: 'Lạ', price: null }],
        items: [{ name: 'Nước', quantity: 1, amount: null }],
      }),
    );
    renderApp('/tickets/7');
    expect(await screen.findByText('Lạ')).toBeInTheDocument();
    expect(screen.queryByText(/Giảm giá/)).toBeNull();
  });

  it('giảm giá không có mã', async () => {
    signIn('Customer');
    fakeApi.on(
      'GET',
      '/api/bookings/:id',
      bookingDetail({ discountCode: null, discountPercent: null }),
    );
    renderApp('/tickets/7');
    expect(await screen.findByText('Giảm giá')).toBeInTheDocument();
  });

  it('404 và lỗi khác', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/bookings/:id', problem(404, 'Không thấy'));
    renderApp('/tickets/9');
    expect(await screen.findByText('404')).toBeInTheDocument();
  });

  it('id sai; lỗi tải', async () => {
    signIn('Customer');
    renderApp('/tickets/x');
    expect(await screen.findByText('404')).toBeInTheDocument();
  });

  it('lỗi tải chi tiết vé', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/bookings/:id', problem(403, 'Không phải vé của bạn'));
    renderApp('/tickets/9');
    expect(await screen.findByText('Không phải vé của bạn')).toBeInTheDocument();
  });
});

describe('Tài khoản của tôi', () => {
  it('xem thông tin và thống kê đặt vé', async () => {
    signIn('Customer');
    renderApp('/profile');
    expect(await screen.findByRole('heading', { name: 'Nguyễn Khách' })).toBeInTheDocument();
    expect(screen.getByText('Khách hàng')).toBeInTheDocument();
    expect(screen.getByText('01/01/2000')).toBeInTheDocument();
    expect(await screen.findByText('6 vé')).toBeInTheDocument();
    expect(screen.getByText('1 suất chiếu')).toBeInTheDocument();
    expect(screen.getByText('720.000đ')).toBeInTheDocument();
  });

  it('sửa thông tin: kiểm tra, lỗi trường, lưu thành công', async () => {
    signIn('Customer');
    const app = renderApp('/profile');
    await app.user.click(await screen.findByRole('button', { name: 'Chỉnh sửa' }));
    const dialog = screen.getByRole('dialog', { name: 'Chỉnh sửa thông tin' });
    const save = within(dialog).getByRole('button', { name: 'Lưu thay đổi' });
    expect(save).toBeDisabled();
    const name = within(dialog).getByLabelText(/Họ và tên/);
    await app.user.clear(name);
    await app.user.type(name, 'A');
    await app.user.click(save);
    expect(await within(dialog).findByText('Nhập họ và tên')).toBeInTheDocument();

    fakeApi.on('PUT', '/api/users/me', problem(409, 'x', 'dup', { email: ['Email đã được dùng'] }));
    await app.user.clear(name);
    await app.user.type(name, 'Anh Mới');
    await app.user.click(save);
    expect(await within(dialog).findByText('Email đã được dùng')).toBeInTheDocument();

    fakeApi.on('PUT', '/api/users/me', problem(500, 'Lỗi lưu'));
    await app.user.click(save);
    expect(await screen.findByText('Lỗi lưu')).toBeInTheDocument();

    fakeApi.on('PUT', '/api/users/me', (req) => ({ ...profile, ...(req.body as object) }));
    fireEvent.change(within(dialog).getByLabelText('Ngày sinh'), { target: { value: '' } });
    await app.user.click(save);
    expect(await screen.findByText('Đã cập nhật thông tin.')).toBeInTheDocument();
    expect(fakeApi.callsTo('PUT', '/api/users/me').at(-1)!.body).toMatchObject({
      fullName: 'Anh Mới',
      dateOfBirth: null,
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('heading', { name: 'Anh Mới' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Anh Mới/ })).toBeInTheDocument();

    await app.user.click(screen.getByRole('button', { name: 'Chỉnh sửa' }));
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('đổi mật khẩu', async () => {
    signIn('Customer');
    const app = renderApp('/profile');
    await app.user.click(await screen.findByRole('button', { name: 'Đổi mật khẩu' }));
    const dialog = screen.getByRole('dialog', { name: 'Đổi mật khẩu' });
    const submit = within(dialog).getByRole('button', { name: 'Đổi mật khẩu' });
    await app.user.click(submit);
    expect(await within(dialog).findByText('Nhập mật khẩu')).toBeInTheDocument();

    await app.user.type(within(dialog).getByLabelText(/Mật khẩu hiện tại/), 'cu');
    await app.user.type(within(dialog).getByLabelText(/^Mật khẩu mới/), '123456');
    await app.user.type(within(dialog).getByLabelText(/Nhập lại mật khẩu mới/), '123456');
    fakeApi.on(
      'PUT',
      '/api/users/me/password',
      problem(400, 'x', 'v', { currentPassword: ['Mật khẩu hiện tại không đúng'] }),
    );
    await app.user.click(submit);
    expect(await within(dialog).findByText('Mật khẩu hiện tại không đúng')).toBeInTheDocument();
    fakeApi.on('PUT', '/api/users/me/password', problem(429, 'x'));
    await app.user.click(submit);
    expect(await screen.findByText(/thao tác quá nhanh/)).toBeInTheDocument();
    fakeApi.on('PUT', '/api/users/me/password', undefined);
    await app.user.click(submit);
    expect(await screen.findByText('Đã đổi mật khẩu.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await app.user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('lỗi tải hồ sơ', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/users/me', problem(400, 'Lỗi hồ sơ'));
    renderApp('/profile');
    expect(await screen.findByText('Lỗi hồ sơ')).toBeInTheDocument();
  });

  it('tài khoản không phải khách: không có thống kê, thông tin trống', async () => {
    registerDefaultBackend();
    fakeApi.on('GET', '/api/users/me', {
      ...profile,
      fullName: null,
      phoneNumber: null,
      dateOfBirth: null,
      role: 'Staff',
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    renderWithProviders(<ProfilePage />, { role: 'Staff' });
    expect(await screen.findByRole('heading', { name: 'khach@test.local' })).toBeInTheDocument();
    expect(screen.getAllByText('Chưa cập nhật')).toHaveLength(3);
    expect(screen.queryByText('Hoạt động đặt vé')).toBeNull();
    expect(fakeApi.callsTo('GET', '/api/bookings/me')).toHaveLength(0);
  });
});
