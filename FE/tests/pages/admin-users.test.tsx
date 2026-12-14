import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { AdminUser } from '@/models/types';
import { fakeApi, problem } from '../support/fakeApi';
import { adminUsers, paged } from '../support/fixtures';
import { renderApp, signIn } from '../support/render';

const rowOf = (text: string) => screen.getByText(text).closest('tr')!;
const lastUsersQuery = () => fakeApi.callsTo('GET', '/api/admin/users').at(-1)!.params;

async function openPage() {
  signIn('Admin');
  const app = renderApp('/admin/users');
  await screen.findByText('Khoá Tài Khoản');
  return app;
}

describe('Người dùng', () => {
  it('danh sách: bản thân không sửa được, trạng thái, phân trang', async () => {
    const many: AdminUser[] = Array.from({ length: 10 }, (_, i) => ({
      ...adminUsers[1]!,
      id: 100 + i,
      fullName: null,
      email: `u${i}@test.local`,
      role: 'Lạ' as AdminUser['role'],
      status: null,
    }));
    signIn('Admin');
    fakeApi.on('GET', '/api/admin/users', (req) =>
      Number(req.params.page) === 2 ? paged(many, 2, 10, 13) : paged(adminUsers, 1, 10, 13),
    );
    const app = renderApp('/admin/users');
    const me = (await screen.findByText('admin@test.local')).closest('tr')!;
    expect(within(me).getByText('Bạn')).toBeInTheDocument();
    expect(within(me).getByRole('combobox')).toBeDisabled();
    expect(within(me).getByRole('switch')).toBeDisabled();
    expect(within(me).getByRole('button', { name: 'Xóa' })).toBeDisabled();
    expect(within(rowOf('Khoá Tài Khoản')).getByText('Đã khóa')).toBeInTheDocument();
    expect(screen.getByText(/Hiển thị/)).toHaveTextContent('1–10 trên 13');

    await app.user.click(screen.getByRole('button', { name: '2' }));
    expect(await screen.findByLabelText('Vai trò của u0@test.local')).toBeInTheDocument();
    expect(screen.getAllByText('Lạ')).toHaveLength(10);
    expect(screen.getAllByText('Hoạt động').length).toBeGreaterThan(0);
  });

  it('tìm kiếm, lọc, sắp xếp gửi đúng tham số', async () => {
    const app = await openPage();
    await app.user.type(screen.getByLabelText('Tìm kiếm'), 'khach');
    await waitFor(() => expect(lastUsersQuery()).toMatchObject({ search: 'khach' }));
    await app.user.click(screen.getByTitle('Sắp xếp A-Z'));
    await waitFor(() => expect(lastUsersQuery()).toMatchObject({ sort: 'asc' }));
    await app.user.click(screen.getByRole('button', { name: /Bộ lọc/ }));
    const filters = within(screen.getByRole('dialog', { name: 'Bộ lọc' }));
    await app.user.selectOptions(filters.getAllByRole('combobox')[0]!, 'Staff');
    await app.user.selectOptions(filters.getAllByRole('combobox')[1]!, 'Inactive');
    await waitFor(() =>
      expect(lastUsersQuery()).toMatchObject({ role: 'Staff', status: 'Inactive' }),
    );
    expect(screen.getByRole('button', { name: /Bộ lọc/ })).toHaveTextContent('2');
    await app.user.click(filters.getByRole('button', { name: 'Xoá bộ lọc' }));
    // Bộ lọc trở về mặc định (kết quả lấy lại từ cache nên không cần gọi API lần nữa).
    expect(screen.getByRole('button', { name: /Bộ lọc/ })).toHaveTextContent(/^Bộ lọc$/);
  });

  it('không có kết quả; lỗi tải', async () => {
    signIn('Admin');
    fakeApi.on('GET', '/api/admin/users', paged([]));
    renderApp('/admin/users');
    expect(await screen.findByText('Không có người dùng phù hợp')).toBeInTheDocument();
  });

  it('lỗi tải người dùng', async () => {
    signIn('Admin');
    fakeApi.on('GET', '/api/admin/users', problem(400, 'Lỗi người dùng'));
    renderApp('/admin/users');
    expect(await screen.findByText('Lỗi người dùng')).toBeInTheDocument();
  });

  it('đổi vai trò, khoá và mở khoá', async () => {
    fakeApi.on('PUT', '/api/admin/users/:id', { id: 1 });
    const app = await openPage();
    await app.user.selectOptions(screen.getByLabelText('Vai trò của Nguyễn Khách'), 'Owner');
    expect(await screen.findByText('Đã đổi vai trò.')).toBeInTheDocument();
    expect(fakeApi.callsTo('PUT', '/api/admin/users/1')[0]!.body).toEqual({
      role: 'Owner',
      isActive: true,
    });

    await app.user.click(screen.getByRole('switch', { name: 'Khoá Nguyễn Khách' }));
    expect(screen.getByText(/“Nguyễn Khách” sẽ không đăng nhập được/)).toBeInTheDocument();
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    await app.user.click(screen.getByRole('switch', { name: 'Khoá Nguyễn Khách' }));
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Khoá' }));
    expect(await screen.findByText('Đã khoá tài khoản.')).toBeInTheDocument();
    expect(fakeApi.callsTo('PUT', '/api/admin/users/1')[1]!.body).toEqual({
      role: 'Customer',
      isActive: false,
    });

    await app.user.click(screen.getByRole('switch', { name: 'Mở khoá Khoá Tài Khoản' }));
    expect(await screen.findByText('Đã mở khoá tài khoản.')).toBeInTheDocument();
    expect(fakeApi.callsTo('PUT', '/api/admin/users/5')[0]!.body).toEqual({
      role: 'Staff',
      isActive: true,
    });

    fakeApi.on('PUT', '/api/admin/users/:id', problem(409, 'Phải còn ít nhất một quản trị viên.'));
    await waitFor(() => expect(screen.getByLabelText('Vai trò của Nguyễn Khách')).toBeEnabled());
    await app.user.selectOptions(screen.getByLabelText('Vai trò của Nguyễn Khách'), 'Staff');
    expect(await screen.findByText('Phải còn ít nhất một quản trị viên.')).toBeInTheDocument();
  });

  it('xoá người dùng', async () => {
    fakeApi.on('DELETE', '/api/admin/users/:id', problem(409, 'Tài khoản đã có lịch sử đặt vé.'));
    const app = await openPage();
    await app.user.click(within(rowOf('Nguyễn Khách')).getByRole('button', { name: 'Xóa' }));
    expect(screen.getByText(/Tài khoản “Nguyễn Khách” sẽ bị xóa vĩnh viễn/)).toBeInTheDocument();
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    expect(await screen.findByText('Tài khoản đã có lịch sử đặt vé.')).toBeInTheDocument();
    fakeApi.on('DELETE', '/api/admin/users/:id', undefined);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await app.user.click(within(rowOf('Khoá Tài Khoản')).getByRole('button', { name: 'Xóa' }));
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    expect(await screen.findByText('Đã xóa người dùng.')).toBeInTheDocument();
    await app.user.click(within(rowOf('Khoá Tài Khoản')).getByRole('button', { name: 'Xóa' }));
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('thêm người dùng', async () => {
    fakeApi.on(
      'POST',
      '/api/admin/users',
      problem(409, 'x', 'dup', { email: ['Email đã tồn tại'] }),
    );
    const app = await openPage();
    await app.user.click(screen.getByRole('button', { name: 'Thêm người dùng' }));
    const d = screen.getByRole('dialog', { name: 'Thêm người dùng' });
    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(await within(d).findByText('Nhập họ và tên')).toBeInTheDocument();
    await app.user.type(within(d).getByLabelText(/Họ và tên/), 'Nhân Viên Mới');
    await app.user.type(within(d).getByLabelText(/^Email/), 'nv@test.local');
    await app.user.type(within(d).getByLabelText(/^Mật khẩu/), '123456');
    await app.user.selectOptions(within(d).getByLabelText(/Vai trò/), 'Owner');
    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(await within(d).findByText('Email đã tồn tại')).toBeInTheDocument();

    fakeApi.on('POST', '/api/admin/users', problem(500, 'Lỗi tạo tài khoản'));
    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Lỗi tạo tài khoản')).toBeInTheDocument();

    fakeApi.on('POST', '/api/admin/users', { user: adminUsers[0], emailSent: false });
    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(
      await screen.findByText('Đã tạo tài khoản (chưa gửi được email thông báo).'),
    ).toBeInTheDocument();
    expect(fakeApi.callsTo('POST', '/api/admin/users').at(-1)!.body).toEqual({
      fullName: 'Nhân Viên Mới',
      email: 'nv@test.local',
      phoneNumber: null,
      password: '123456',
      role: 'Owner',
      isActive: true,
    });

    fakeApi.on('POST', '/api/admin/users', { user: adminUsers[0], emailSent: true });
    await app.user.click(screen.getByRole('button', { name: 'Thêm người dùng' }));
    const d2 = screen.getByRole('dialog');
    await app.user.type(within(d2).getByLabelText(/Họ và tên/), 'Người Hai');
    await app.user.type(within(d2).getByLabelText(/^Email/), 'hai@test.local');
    await app.user.type(within(d2).getByLabelText(/Số điện thoại/), '0901234567');
    await app.user.type(within(d2).getByLabelText(/^Mật khẩu/), '123456');
    await app.user.click(within(d2).getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Đã tạo tài khoản.')).toBeInTheDocument();

    await app.user.click(screen.getByRole('button', { name: 'Thêm người dùng' }));
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
