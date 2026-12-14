import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeApi, problem } from '../support/fakeApi';
import { cinemas, roomLayout, rooms } from '../support/fixtures';
import { renderApp, signIn } from '../support/render';

const rowOf = (text: string) => screen.getByText(text).closest('tr')!;
const dialog = (name?: string) =>
  name ? screen.getByRole('dialog', { name }) : screen.getByRole('dialog');

async function openPage(path = '/manage/cinemas') {
  const app = renderApp(path);
  await screen.findByText('Phòng 1');
  return app;
}

describe('Rạp & phòng chiếu', () => {
  it('tự chọn rạp đầu tiên, hiện phòng, đổi rạp', async () => {
    signIn('Owner');
    const app = await openPage();
    expect(app.router.state.location.search).toBe('?cinema=1');
    expect(within(rowOf('Phòng 1')).getByText('4 ghế')).toBeInTheDocument();
    expect(within(rowOf('Phòng 1')).getByText('1 ghế')).toBeInTheDocument();
    expect(within(rowOf('Phòng 2')).getByText('Tạm ngưng')).toBeInTheDocument();
    expect(screen.getByText('2 phòng')).toBeInTheDocument();

    await app.user.selectOptions(screen.getByLabelText('Rạp chiếu'), '2');
    expect(await screen.findByText('Rạp chưa có phòng chiếu')).toBeInTheDocument();
    expect(app.router.state.location.search).toBe('?cinema=2');
  });

  it('thông tin rạp', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/cinemas', [{ ...cinemas[0]!, status: 'Lạ', city: null }]);
    const app = await openPage();
    await app.user.click(screen.getByRole('button', { name: 'Thông tin rạp' }));
    const d = dialog('Thông tin rạp');
    expect(within(d).getByText('72 Lê Thánh Tôn')).toBeInTheDocument();
    expect(within(d).getByText('7/8 ghế')).toBeInTheDocument();
    expect(within(d).getByText('Lạ')).toBeInTheDocument();
    expect(within(d).getByText('Chưa cập nhật')).toBeInTheDocument();
    await app.user.click(within(d).getByLabelText('Đóng'));
    fakeApi.on('GET', '/api/manage/cinemas', [{ ...cinemas[0]!, status: 'Active' }]);
  });

  it('chưa có rạp nào; lỗi tải rạp; lỗi tải phòng', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/cinemas', []);
    renderApp('/manage/cinemas');
    expect(await screen.findByRole('heading', { name: 'Chưa có rạp nào' })).toBeInTheDocument();
    expect(screen.getByLabelText('Rạp chiếu')).toBeDisabled();
  });

  it('lỗi tải rạp', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/cinemas', problem(400, 'Lỗi rạp'));
    renderApp('/manage/cinemas');
    expect(await screen.findByText('Lỗi rạp')).toBeInTheDocument();
  });

  it('lỗi tải phòng; rạp chọn không tồn tại', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/cinemas/:id/rooms', problem(400, 'Lỗi phòng'));
    renderApp('/manage/cinemas?cinema=99');
    expect(await screen.findByText('Chọn một rạp để xem phòng chiếu')).toBeInTheDocument();
    expect(await screen.findByText('Lỗi phòng')).toBeInTheDocument();
  });

  it('thêm rạp', async () => {
    signIn('Owner');
    fakeApi.on(
      'POST',
      '/api/manage/cinemas',
      problem(409, 'x', 'dup', { name: ['Tên rạp đã tồn tại'] }),
    );
    const app = await openPage();
    await app.user.click(screen.getByRole('button', { name: 'Thêm rạp' }));
    const d = dialog('Thêm rạp');
    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(await within(d).findAllByText('Bắt buộc')).toHaveLength(3);
    await app.user.type(within(d).getByLabelText(/Tên rạp/), 'CineX Đà Nẵng');
    await app.user.type(within(d).getByLabelText(/Địa chỉ/), '1 Bạch Đằng');
    await app.user.type(within(d).getByLabelText(/Thành phố/), 'Đà Nẵng');
    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(await within(d).findByText('Tên rạp đã tồn tại')).toBeInTheDocument();
    fakeApi.on('POST', '/api/manage/cinemas', problem(500, 'Lỗi thêm rạp'));
    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Lỗi thêm rạp')).toBeInTheDocument();
    fakeApi.on('POST', '/api/manage/cinemas', { ...cinemas[1]!, id: 3 });
    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Đã thêm rạp.')).toBeInTheDocument();
    await waitFor(() => expect(app.router.state.location.search).toBe('?cinema=3'));

    await app.user.click(screen.getByRole('button', { name: 'Thêm rạp' }));
    await app.user.click(within(dialog('Thêm rạp')).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('xoá rạp: bị chặn rồi thành công', async () => {
    signIn('Owner');
    fakeApi.on(
      'DELETE',
      '/api/manage/cinemas/:id',
      problem(409, 'Rạp còn phòng chiếu nên không thể xoá.'),
    );
    const app = await openPage();
    await app.user.click(screen.getByRole('button', { name: 'Xóa rạp' }));
    await app.user.click(within(dialog()).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(fakeApi.callsTo('DELETE', '/api/manage/cinemas/1')).toHaveLength(0);

    await app.user.click(screen.getByRole('button', { name: 'Xóa rạp' }));
    expect(screen.getByText(/“CineX Sài Gòn” sẽ bị xóa vĩnh viễn/)).toBeInTheDocument();
    await app.user.click(within(dialog()).getByRole('button', { name: 'Xóa' }));
    expect(await screen.findByText('Rạp còn phòng chiếu nên không thể xoá.')).toBeInTheDocument();

    fakeApi.on('DELETE', '/api/manage/cinemas/:id', undefined);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await app.user.click(screen.getByRole('button', { name: 'Xóa rạp' }));
    await app.user.click(within(dialog()).getByRole('button', { name: 'Xóa' }));
    expect(await screen.findByText('Đã xóa rạp CineX Sài Gòn.')).toBeInTheDocument();
    expect(fakeApi.callsTo('DELETE', '/api/manage/cinemas/1')).toHaveLength(2);
  });

  it('tạm ngưng / mở lại phòng', async () => {
    signIn('Owner');
    fakeApi.on('PUT', '/api/manage/rooms/:id/status', (req, m) => ({
      ...rooms[Number(m[1]) - 1]!,
      isActive: (req.body as { isActive: boolean }).isActive,
    }));
    const app = await openPage();
    await app.user.click(screen.getByRole('switch', { name: 'Tạm ngưng Phòng 1' }));
    expect(await screen.findByText('Đã tạm ngưng Phòng 1.')).toBeInTheDocument();
    await app.user.click(screen.getByRole('switch', { name: 'Mở lại Phòng 2' }));
    expect(await screen.findByText('Đã mở lại Phòng 2.')).toBeInTheDocument();
    fakeApi.on('PUT', '/api/manage/rooms/:id/status', problem(409, 'Phòng còn suất chiếu.'));
    await app.user.click(screen.getByRole('switch', { name: 'Tạm ngưng Phòng 1' }));
    expect(await screen.findByText('Phòng còn suất chiếu.')).toBeInTheDocument();
  });

  it('xoá phòng', async () => {
    signIn('Owner');
    fakeApi.on(
      'DELETE',
      '/api/manage/rooms/:id',
      problem(409, 'Phòng đã có suất chiếu nên không thể xoá.'),
    );
    fakeApi.on('GET', '/api/manage/cinemas/:id/rooms', [
      ...rooms,
      { ...rooms[1]!, id: 3, name: null },
    ]);
    const app = await openPage();
    await app.user.click(within(rowOf('Phòng 2')).getByRole('button', { name: 'Xóa' }));
    expect(screen.getByText(/“Phòng 2” cùng sơ đồ ghế/)).toBeInTheDocument();
    await app.user.click(within(dialog()).getByRole('button', { name: 'Xóa' }));
    expect(
      await screen.findByText('Phòng đã có suất chiếu nên không thể xoá.'),
    ).toBeInTheDocument();

    fakeApi.on('DELETE', '/api/manage/rooms/:id', undefined);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await app.user.click(within(rowOf('Phòng 2')).getByRole('button', { name: 'Xóa' }));
    await app.user.click(within(dialog()).getByRole('button', { name: 'Xóa' }));
    expect(await screen.findByText('Đã xóa Phòng 2.')).toBeInTheDocument();

    const unnamed = screen.getByRole('switch', { name: 'Mở lại phòng' }).closest('tr')!;
    await app.user.click(within(unnamed).getByRole('button', { name: 'Xóa' }));
    await app.user.click(within(dialog()).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('thêm phòng: cấu hình hàng ghế', async () => {
    signIn('Owner');
    fakeApi.on('POST', '/api/manage/rooms', problem(409, 'Tên phòng đã tồn tại trong rạp.'));
    const app = await openPage();
    await app.user.click(screen.getByRole('button', { name: 'Thêm phòng' }));
    const d = dialog('Thêm phòng chiếu');
    expect(within(d).getByText('96 ghế')).toBeInTheDocument();
    expect(within(d).getAllByLabelText('Hàng')).toHaveLength(8);

    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(within(d).getByText('Tên phòng', { selector: 'p' })).toBeInTheDocument();
    await app.user.type(within(d).getByLabelText(/Tên phòng/), 'Phòng 9');

    await app.user.click(within(d).getByRole('button', { name: 'Thêm hàng' }));
    expect(within(d).getAllByLabelText('Hàng')).toHaveLength(9);
    expect(within(d).getAllByLabelText('Hàng')[8]).toHaveValue('I');
    const counts = within(d).getAllByLabelText('Số ghế');
    fireEvent.change(counts[8]!, { target: { value: '40' } });
    expect(counts[8]).toHaveValue(30);
    fireEvent.change(counts[0]!, { target: { value: '' } });
    await app.user.selectOptions(within(d).getAllByLabelText('Loại')[0]!, 'VIP');
    await app.user.clear(within(d).getAllByLabelText('Hàng')[0]!);
    await app.user.type(within(d).getAllByLabelText('Hàng')[0]!, 'aa');
    expect(within(d).getAllByLabelText('Hàng')[0]).toHaveValue('AA');
    await app.user.click(within(d).getAllByRole('button', { name: 'Xóa' })[1]!);
    expect(within(d).getAllByLabelText('Hàng')).toHaveLength(8);
    await app.user.click(within(d).getByRole('switch', { name: 'Đang hoạt động' }));

    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(await within(d).findByText('Tên phòng đã tồn tại trong rạp.')).toBeInTheDocument();
    fakeApi.on('POST', '/api/manage/rooms', roomLayout);
    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Đã tạo phòng chiếu.')).toBeInTheDocument();
    const body = fakeApi.callsTo('POST', '/api/manage/rooms').at(-1)!.body as {
      rows: { name: string; type: string; seatCount: number }[];
      isActive: boolean;
      name: string;
      cinemaId: number;
    };
    expect(body).toMatchObject({ cinemaId: 1, name: 'Phòng 9', isActive: false });
    expect(body.rows[0]).toEqual({ name: 'AA', type: 'VIP', seatCount: 0 });
    expect(body.rows).toHaveLength(8);
    expect(body.rows.at(-1)).toEqual({ name: 'I', type: 'Regular', seatCount: 30 });

    await app.user.click(screen.getByRole('button', { name: 'Thêm phòng' }));
    await app.user.click(within(dialog('Thêm phòng chiếu')).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('thêm hàng tối đa 26, xoá đến khi còn 1 hàng', async () => {
    signIn('Owner');
    const app = await openPage();
    await app.user.click(screen.getByRole('button', { name: 'Thêm phòng' }));
    const d = dialog('Thêm phòng chiếu');
    const add = within(d).getByRole('button', { name: 'Thêm hàng' });
    for (let i = 0; i < 18; i++) await app.user.click(add);
    expect(add).toBeDisabled();
    expect(within(d).getAllByLabelText('Hàng').at(-1)).toHaveValue('Z');
    for (let i = 0; i < 25; i++)
      await app.user.click(within(d).getAllByRole('button', { name: 'Xóa' })[0]!);
    expect(within(d).getByRole('button', { name: 'Xóa' })).toBeDisabled();
  });

  it('sơ đồ ghế: bật/tắt ghế, thêm ghế', async () => {
    signIn('Owner');
    fakeApi.on('PUT', '/api/manage/seats/:id/status', { id: 101 });
    fakeApi.on('POST', '/api/manage/rows/:id/seats', { id: 103 });
    const app = await openPage();
    await app.user.click(within(rowOf('Phòng 1')).getByRole('button', { name: 'Sơ đồ ghế' }));
    const d = await screen.findByRole('dialog', { name: 'Sơ đồ ghế · Phòng 1' });
    expect(within(d).getByText('trên tổng 3 ghế')).toBeInTheDocument();
    await app.user.click(within(d).getByLabelText('A1 · Đang bán'));
    expect(await screen.findByText('Đã cập nhật ghế.')).toBeInTheDocument();
    expect(fakeApi.callsTo('PUT', '/api/manage/seats/101/status')[0]!.body).toEqual({
      status: 'Inactive',
    });
    await app.user.click(within(d).getByLabelText('A2 · Đã tắt'));
    await waitFor(() =>
      expect(fakeApi.callsTo('PUT', '/api/manage/seats/102/status')[0]!.body).toEqual({
        status: 'Available',
      }),
    );
    await app.user.click(within(d).getByLabelText('Thêm ghế vào hàng B'));
    expect(await screen.findByText('Đã thêm ghế.')).toBeInTheDocument();

    fakeApi.on('PUT', '/api/manage/seats/:id/status', problem(409, 'Ghế đã có vé.'));
    fakeApi.on('POST', '/api/manage/rows/:id/seats', problem(409, 'Hàng đã đủ 30 ghế.'));
    await waitFor(() => expect(within(d).getByLabelText('B1 · Đang bán')).toBeEnabled());
    await app.user.click(within(d).getByLabelText('B1 · Đang bán'));
    expect(await screen.findByText('Ghế đã có vé.')).toBeInTheDocument();
    await waitFor(() => expect(within(d).getByLabelText('Thêm ghế vào hàng A')).toBeEnabled());
    await app.user.click(within(d).getByLabelText('Thêm ghế vào hàng A'));
    expect(await screen.findByText('Hàng đã đủ 30 ghế.')).toBeInTheDocument();
    await app.user.click(within(d).getByLabelText('Đóng'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('sơ đồ ghế lỗi tải', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/rooms/:id/layout', problem(404, 'Không tìm thấy phòng.'));
    const app = await openPage();
    await app.user.click(within(rowOf('Phòng 2')).getByRole('button', { name: 'Sơ đồ ghế' }));
    expect(await screen.findByText('Không tìm thấy phòng.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Sơ đồ ghế' })).toBeInTheDocument();
  });
});
