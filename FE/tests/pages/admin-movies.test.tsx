import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeApi, problem } from '../support/fakeApi';
import { adminMovie, paged } from '../support/fixtures';
import { expectTitle, renderApp, signIn } from '../support/render';

const lastMoviesQuery = () => fakeApi.callsTo('GET', '/api/admin/movies').at(-1)!.params;

async function openPage() {
  signIn('Admin');
  const app = renderApp('/admin/movies');
  await screen.findByText('Phim B');
  return app;
}

const pickPoster = (dialog: HTMLElement) => {
  const input = dialog.querySelector('input[type=file]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(['x'], 'p.png', { type: 'image/png' })] } });
};

describe('Quản lý phim', () => {
  it('danh sách, tiêu đề, phân trang', async () => {
    signIn('Admin');
    fakeApi.on('GET', '/api/admin/movies', (req) =>
      paged(
        [
          { ...adminMovie(1, 'Phim A'), director: null, category: null, durationMinutes: null },
          adminMovie(2, 'Phim B', 'Inactive'),
        ],
        Number(req.params.page ?? 1),
        10,
        12,
      ),
    );
    const app = renderApp('/admin/movies');
    await screen.findByText('Phim B');
    await expectTitle('Quản lý phim');
    const rowA = screen.getByText('Phim A').closest('tr')!;
    expect(within(rowA).getByText('—')).toBeInTheDocument();
    expect(
      within(screen.getByText('Phim B').closest('tr')!).getByText('120 phút'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByText('Phim B').closest('tr')!).getByText('Đã ẩn'),
    ).toBeInTheDocument();
    await app.user.click(screen.getByRole('button', { name: '2' }));
    await waitFor(() => expect(lastMoviesQuery()).toMatchObject({ page: 2 }));
  });

  it('trống và lỗi tải', async () => {
    signIn('Admin');
    fakeApi.on('GET', '/api/admin/movies', paged([]));
    renderApp('/admin/movies');
    expect(await screen.findByText('Chưa có phim nào')).toBeInTheDocument();
  });

  it('lỗi tải danh sách phim', async () => {
    signIn('Admin');
    fakeApi.on('GET', '/api/admin/movies', problem(400, 'Lỗi tải phim'));
    renderApp('/admin/movies');
    expect(await screen.findByText('Lỗi tải phim')).toBeInTheDocument();
  });

  it('tìm kiếm, lọc, sắp xếp gửi đúng tham số', async () => {
    const app = await openPage();
    await app.user.type(screen.getByLabelText('Tìm kiếm'), 'phim');
    await waitFor(() => expect(lastMoviesQuery()).toMatchObject({ search: 'phim' }));
    await app.user.click(screen.getByTitle('Sắp xếp A-Z'));
    await waitFor(() => expect(lastMoviesQuery()).toMatchObject({ sortBy: 'title', sort: 'asc' }));
    await app.user.click(screen.getByRole('button', { name: /Bộ lọc/ }));
    const filters = within(screen.getByRole('dialog', { name: 'Bộ lọc' }));
    await app.user.selectOptions(filters.getAllByRole('combobox')[0]!, '2');
    await app.user.selectOptions(filters.getAllByRole('combobox')[1]!, 'Inactive');
    await waitFor(() =>
      expect(lastMoviesQuery()).toMatchObject({ categoryId: 2, status: 'Inactive' }),
    );
    expect(screen.getByRole('button', { name: /Bộ lọc/ })).toHaveTextContent('2');
    await app.user.click(filters.getByRole('button', { name: 'Xoá bộ lọc' }));
    expect(screen.getByRole('button', { name: /Bộ lọc/ })).toHaveTextContent(/^Bộ lọc$/);
  });

  it('bật/tắt hiển thị phim', async () => {
    fakeApi.on('PATCH', '/api/admin/movies/:id/status', adminMovie(1, 'Phim A', 'Inactive'));
    const app = await openPage();
    await app.user.click(screen.getByRole('switch', { name: 'Ẩn Phim A' }));
    expect(await screen.findByText('Đã đổi trạng thái phim.')).toBeInTheDocument();
    expect(fakeApi.callsTo('PATCH', '/api/admin/movies/1/status')[0]!.body).toEqual({
      status: 'Inactive',
    });

    fakeApi.on('PATCH', '/api/admin/movies/:id/status', problem(409, 'Không đổi được trạng thái'));
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: 'Hiển thị Phim B' })).toBeEnabled(),
    );
    await app.user.click(screen.getByRole('switch', { name: 'Hiển thị Phim B' }));
    expect(await screen.findByText('Không đổi được trạng thái')).toBeInTheDocument();
    expect(fakeApi.callsTo('PATCH', '/api/admin/movies/2/status')[0]!.body).toEqual({
      status: 'Active',
    });
  });

  it('thêm phim: kiểm tra dữ liệu, poster, lỗi theo trường, thành công', async () => {
    fakeApi.on(
      'POST',
      '/api/admin/movies',
      problem(409, 'x', 'dup', { title: ['Tên phim đã tồn tại'] }),
    );
    const app = await openPage();
    await app.user.click(screen.getByRole('button', { name: 'Thêm phim' }));
    const d = screen.getByRole('dialog', { name: 'Thêm phim mới' });
    const dd = within(d);
    await app.user.click(dd.getByRole('button', { name: 'Tạo mới' }));
    expect(await dd.findByText('Nhập tên phim')).toBeInTheDocument();
    expect(dd.getByText('Chọn ít nhất một thể loại')).toBeInTheDocument();
    expect(dd.getByText('Chọn ngày khởi chiếu')).toBeInTheDocument();

    await app.user.type(dd.getByLabelText(/Tên phim/), 'Phim Mới');
    const group = dd.getByRole('group', { name: 'Thể loại' });
    await app.user.click(within(group).getByRole('button', { name: 'Hài' }));
    await app.user.click(within(group).getByRole('button', { name: 'Hành động' }));
    await app.user.click(within(group).getByRole('button', { name: 'Hành động' }));
    expect(within(group).getByRole('button', { name: 'Hài' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.change(dd.getByLabelText(/Ngày khởi chiếu/), { target: { value: '2027-01-01' } });
    await app.user.type(dd.getByLabelText(/Thời lượng/), '700');
    await app.user.type(dd.getByLabelText(/Link trailer/), 'youtube');
    await app.user.click(dd.getByRole('button', { name: 'Tạo mới' }));
    expect(await dd.findByText('Thời lượng từ 1 đến 600 phút')).toBeInTheDocument();
    expect(dd.getByText('Link trailer không hợp lệ')).toBeInTheDocument();

    await app.user.clear(dd.getByLabelText(/Thời lượng/));
    await app.user.type(dd.getByLabelText(/Thời lượng/), '95');
    await app.user.clear(dd.getByLabelText(/Link trailer/));
    await app.user.type(dd.getByLabelText(/Đạo diễn/), 'Ai Đó');
    await app.user.selectOptions(dd.getByLabelText(/Độ tuổi/), 'T13');
    await app.user.click(dd.getByRole('switch', { name: 'Hiển thị phim cho khách' }));
    await app.user.click(dd.getByRole('button', { name: 'Tạo mới' }));
    expect(await dd.findByText('Chọn ảnh poster')).toBeInTheDocument();
    expect(fakeApi.callsTo('POST', '/api/admin/movies')).toHaveLength(0);

    pickPoster(d);
    await waitFor(() => expect(dd.queryByText('Chọn ảnh poster')).toBeNull());
    await app.user.click(dd.getByRole('button', { name: 'Tạo mới' }));
    expect(await dd.findByText('Tên phim đã tồn tại')).toBeInTheDocument();
    const body = fakeApi.callsTo('POST', '/api/admin/movies')[0]!.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('poster')).toBeInstanceOf(File);

    fakeApi.on('POST', '/api/admin/movies', problem(500, 'Lỗi máy chủ phim'));
    await app.user.click(dd.getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Lỗi máy chủ phim')).toBeInTheDocument();

    fakeApi.on('POST', '/api/admin/movies', adminMovie(3, 'Phim Mới'));
    await app.user.click(dd.getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Đã thêm phim.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('giới hạn 5 thể loại', async () => {
    signIn('Admin');
    fakeApi.on(
      'GET',
      '/api/categories',
      Array.from({ length: 6 }, (_, i) => ({ id: i + 1, name: `TL${i + 1}` })),
    );
    const app = renderApp('/admin/movies');
    await screen.findByText('Phim B');
    await app.user.click(screen.getByRole('button', { name: 'Thêm phim' }));
    const group = within(screen.getByRole('group', { name: 'Thể loại' }));
    for (let i = 1; i <= 5; i++)
      await app.user.click(group.getByRole('button', { name: `TL${i}` }));
    expect(group.getByRole('button', { name: 'TL6' })).toBeDisabled();
    await app.user.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('sửa phim: điền sẵn dữ liệu và lưu không cần poster mới', async () => {
    signIn('Admin');
    fakeApi.on(
      'GET',
      '/api/admin/movies',
      paged([
        { ...adminMovie(1, 'Phim A'), ageRating: 'X', description: null },
        adminMovie(2, 'Phim B', 'Inactive'),
      ]),
    );
    fakeApi.on('PUT', '/api/admin/movies/:id', adminMovie(1, 'Phim A'));
    const app = renderApp('/admin/movies');
    await screen.findByText('Phim B');
    const rowB = screen.getByText('Phim B').closest('tr')!;
    await app.user.click(within(rowB).getByRole('button', { name: 'Sửa' }));
    let dd = within(screen.getByRole('dialog', { name: 'Chỉnh sửa phim' }));
    expect(dd.getByLabelText(/Tên phim/)).toHaveValue('Phim B');
    expect(dd.getByLabelText(/Thời lượng/)).toHaveValue(120);
    expect(dd.getByRole('switch', { name: 'Hiển thị phim cho khách' })).not.toBeChecked();
    await app.user.click(dd.getByRole('button', { name: 'Hủy' }));

    const rowA = screen.getByText('Phim A').closest('tr')!;
    await app.user.click(within(rowA).getByRole('button', { name: 'Sửa' }));
    dd = within(screen.getByRole('dialog', { name: 'Chỉnh sửa phim' }));
    expect(dd.getByLabelText(/Độ tuổi/)).toHaveValue('');
    await app.user.clear(dd.getByLabelText(/Tên phim/));
    await app.user.type(dd.getByLabelText(/Tên phim/), 'Phim A2');
    await app.user.click(dd.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Đã cập nhật phim.')).toBeInTheDocument();
    const body = fakeApi.callsTo('PUT', '/api/admin/movies/1')[0]!.body as FormData;
    expect(body.get('poster')).toBeNull();
  });
});
