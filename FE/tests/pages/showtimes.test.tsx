import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Showtime, WeekSchedule } from '@/models/types';
import { fakeApi, problem } from '../support/fakeApi';
import { rooms } from '../support/fixtures';
import { renderApp, signIn } from '../support/render';

// Thứ Tư 10/03/2027 10:00; tuần hiện tại 08/03 - 14/03.
const NOW = new Date(2027, 2, 10, 10, 0);

const st = (
  id: number,
  date: string,
  start: string,
  end: string,
  movieId = 1,
  booked = 0,
): Showtime => ({
  id,
  movieId,
  movieTitle: movieId === 1 ? 'Phim Nổi Bật' : 'Phim Thứ Hai',
  poster: null,
  roomId: 1,
  roomName: 'Phòng 1',
  date,
  startTime: start,
  endTime: end,
  bookedSeats: booked,
});

const schedule: WeekSchedule = {
  roomId: 1,
  roomName: 'Phòng 1',
  cinemaName: 'CineX Sài Gòn',
  weekStart: '2027-03-08',
  showtimes: [
    st(1, '2027-03-09', '09:00', '11:25'),
    st(2, '2027-03-11', '09:00', '11:25', 1, 3),
    st(3, '2027-03-11', '10:00', '12:00', 2),
    st(4, '2027-03-11', '13:00', '15:00', 2),
    st(5, '2027-03-12', '07:00', '07:10'),
  ],
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
});

async function openPage(path = '/manage/showtimes') {
  signIn('Owner');
  fakeApi.on('GET', '/api/manage/rooms/:id/showtimes', schedule);
  const app = renderApp(path);
  await screen.findAllByText('Phim Thứ Hai');
  return app;
}

const slot = (title: string) => screen.getByTitle(title);
const dialog = () => screen.getByRole('dialog');

describe('Lịch chiếu', () => {
  it('lịch tuần: chọn phòng, chuyển tuần, suất đã qua không mở được', async () => {
    const app = await openPage();
    expect(app.router.state.location.search).toBe('?room=1');
    expect(screen.getByText('08/03/2027 ~ 14/03/2027')).toBeInTheDocument();
    expect(screen.getByText('5 suất')).toBeInTheDocument();
    expect(screen.getByText('07:00')).toBeInTheDocument();
    expect(screen.getByText('3 vé')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Phòng 2 (tạm ngưng)' })).toBeInTheDocument();

    const past = screen.getAllByTitle('Phim Nổi Bật · 09:00-11:25')[0]!;
    await app.user.click(past);
    expect(screen.queryByRole('dialog')).toBeNull();

    await app.user.click(screen.getByLabelText('Tuần sau'));
    await waitFor(() => expect(app.router.state.location.search).toContain('week=2027-03-15'));
    expect(screen.getByText('15/03/2027 ~ 21/03/2027')).toBeInTheDocument();
    await app.user.click(screen.getByLabelText('Tuần trước'));
    await app.user.click(screen.getByLabelText('Tuần trước'));
    expect(await screen.findByText('01/03/2027 ~ 07/03/2027')).toBeInTheDocument();
    await app.user.click(screen.getByRole('button', { name: 'Tuần này' }));
    expect(await screen.findByText('08/03/2027 ~ 14/03/2027')).toBeInTheDocument();

    await app.user.selectOptions(screen.getByLabelText('Phòng chiếu'), '2');
    await waitFor(() => expect(app.router.state.location.search).toContain('room=2'));
  });

  it('thêm suất: kiểm tra, giờ kết thúc dự kiến, tự lấp đầy', async () => {
    fakeApi.on('POST', '/api/manage/showtimes', problem(409, 'Trùng giờ với suất khác.'));
    const app = await openPage();
    await app.user.click(screen.getByRole('button', { name: 'Thêm suất chiếu' }));
    const d = screen.getByRole('dialog', { name: 'Thêm suất chiếu' });
    expect(within(d).getByLabelText(/Ngày/)).toHaveValue('2027-03-10');
    expect(within(d).getByLabelText(/Giờ bắt đầu/)).toHaveValue('10:15');

    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(within(d).getByText('Chọn phim', { ignore: 'option' })).toBeInTheDocument();
    await app.user.selectOptions(within(d).getByLabelText(/Phim/), '1');
    expect(within(d).getByText(/10:15 ~ 12:40/)).toBeInTheDocument();
    fireEvent.change(within(d).getByLabelText(/Giờ bắt đầu/), { target: { value: '23:00' } });
    expect(within(d).getByText(/23:00 ~ —/)).toBeInTheDocument();
    fireEvent.change(within(d).getByLabelText(/Giờ bắt đầu/), { target: { value: '' } });
    expect(within(d).getByText(/--:-- ~ --:--/)).toBeInTheDocument();
    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(within(d).getByText('Chọn giờ bắt đầu')).toBeInTheDocument();
    fireEvent.change(within(d).getByLabelText(/Ngày/), { target: { value: '' } });
    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(within(d).getByText('Chọn ngày')).toBeInTheDocument();
    fireEvent.change(within(d).getByLabelText(/Ngày/), { target: { value: '2027-03-12' } });
    fireEvent.change(within(d).getByLabelText(/Giờ bắt đầu/), { target: { value: '14:00' } });
    await app.user.click(within(d).getByRole('switch', { name: 'Tự động lấp đầy ngày' }));

    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(await within(d).findByText('Trùng giờ với suất khác.')).toBeInTheDocument();
    fakeApi.on('POST', '/api/manage/showtimes', { created: 3, skipped: 1, showtimes: [] });
    await app.user.click(within(d).getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Đã tạo 3 suất (bỏ qua 1 suất trùng giờ).')).toBeInTheDocument();
    expect(fakeApi.callsTo('POST', '/api/manage/showtimes').at(-1)!.body).toEqual({
      movieId: 1,
      date: '2027-03-12',
      startTime: '14:00',
      roomId: 1,
      autoFill: true,
    });

    fakeApi.on('POST', '/api/manage/showtimes', { created: 1, skipped: 0, showtimes: [] });
    await app.user.click(screen.getByRole('button', { name: 'Thêm suất chiếu' }));
    expect(within(dialog()).getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    await app.user.selectOptions(within(dialog()).getByLabelText(/Phim/), '2');
    await app.user.click(within(dialog()).getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Đã tạo 1 suất chiếu.')).toBeInTheDocument();
  });

  it('nhấp đúp vào ô trống để thêm suất; ngày đã qua thì không', async () => {
    const app = await openPage();
    const pastColumn = screen.getAllByTitle('Phim Nổi Bật · 09:00-11:25')[0]!.parentElement!;
    fireEvent.doubleClick(pastColumn, { clientY: 100 });
    expect(screen.queryByRole('dialog')).toBeNull();

    const futureColumn = slot('Phim Nổi Bật · 07:00-07:10').parentElement!;
    fireEvent.doubleClick(futureColumn, { clientY: 112 });
    expect(within(dialog()).getByLabelText(/Giờ bắt đầu/)).toHaveValue('09:00');
    expect(within(dialog()).getByLabelText(/Ngày/)).toHaveValue('2027-03-12');
    await app.user.click(within(dialog()).getByRole('button', { name: 'Hủy' }));

    // Hôm nay (cột thứ 3): giờ đề xuất không sớm hơn hiện tại + 15 phút; muộn nhất 23:00.
    const columns = [...futureColumn.parentElement!.children].filter(
      (c) => (c as HTMLElement).style.height,
    );
    const todayColumn = columns[2] as HTMLElement;
    fireEvent.doubleClick(todayColumn, { clientY: 0 });
    expect(within(dialog()).getByLabelText(/Giờ bắt đầu/)).toHaveValue('10:15');
    await app.user.click(within(dialog()).getByLabelText('Đóng'));
    fireEvent.doubleClick(todayColumn, { clientY: 56 * 30 });
    expect(within(dialog()).getByLabelText(/Giờ bắt đầu/)).toHaveValue('23:00');
  });

  it('sửa và xoá suất chiếu', async () => {
    fakeApi.on('PUT', '/api/manage/showtimes/:id', problem(409, 'Suất đã có người đặt.'));
    fakeApi.on(
      'DELETE',
      '/api/manage/showtimes/:id',
      problem(409, 'Không xoá được suất đã bán vé.'),
    );
    const app = await openPage();
    const future = screen.getAllByTitle('Phim Nổi Bật · 09:00-11:25')[1]!;
    await app.user.click(future);
    const d = screen.getByRole('dialog', { name: 'Sửa suất chiếu' });
    expect(within(d).getByLabelText(/Phim/)).toHaveValue('1');
    expect(within(d).queryByRole('switch')).toBeNull();
    await app.user.click(within(d).getByRole('button', { name: 'Lưu' }));
    expect(await within(d).findByText('Suất đã có người đặt.')).toBeInTheDocument();
    fakeApi.on('PUT', '/api/manage/showtimes/:id', { id: 2 });
    await app.user.click(within(d).getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('Đã cập nhật suất chiếu.')).toBeInTheDocument();
    expect(fakeApi.callsTo('PUT', '/api/manage/showtimes/2')[1]!.body).toEqual({
      movieId: 1,
      date: '2027-03-11',
      startTime: '09:00',
    });

    await app.user.click(slot('Phim Thứ Hai · 10:00-12:00'));
    await app.user.click(within(dialog()).getByRole('button', { name: 'Xóa' }));
    const confirm = screen.getAllByRole('dialog').at(-1)!;
    expect(
      within(confirm).getByText('Suất chiếu đã có người đặt vé thì không thể xóa.'),
    ).toBeInTheDocument();
    await app.user.click(within(confirm).getByRole('button', { name: 'Hủy' }));
    await app.user.click(within(dialog()).getByRole('button', { name: 'Xóa' }));
    await app.user.click(
      within(screen.getAllByRole('dialog').at(-1)!).getByRole('button', { name: 'Xóa' }),
    );
    expect(await screen.findByText('Không xoá được suất đã bán vé.')).toBeInTheDocument();
    fakeApi.on('DELETE', '/api/manage/showtimes/:id', undefined);
    await app.user.click(within(dialog()).getByRole('button', { name: 'Xóa' }));
    await app.user.click(
      within(screen.getAllByRole('dialog').at(-1)!).getByRole('button', { name: 'Xóa' }),
    );
    expect(await screen.findByText('Đã xóa suất chiếu.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('suất không có phim gắn kèm', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/rooms/:id/showtimes', {
      ...schedule,
      showtimes: [
        { ...st(9, '2027-03-13', '09:00', '10:00'), movieId: null, movieTitle: 'Phim đã xoá' },
      ],
    });
    const app = renderApp('/manage/showtimes?room=1&week=2027-03-08');
    await app.user.click(await screen.findByTitle('Phim đã xoá · 09:00-10:00'));
    expect(within(dialog()).getByLabelText(/Phim/)).toHaveValue('');
  });

  it('chưa có phòng; lỗi tải phòng; lỗi tải lịch', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/rooms', []);
    renderApp('/manage/showtimes');
    expect(
      await screen.findByText('Chưa có phòng chiếu. Hãy tạo rạp và phòng trước.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm suất chiếu' })).toBeNull();
  });

  it('lỗi tải phòng', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/rooms', problem(400, 'Lỗi phòng'));
    renderApp('/manage/showtimes');
    expect(await screen.findByText('Lỗi phòng')).toBeInTheDocument();
  });

  it('lỗi tải lịch tuần', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/rooms/:id/showtimes', problem(400, 'Lỗi lịch'));
    renderApp(`/manage/showtimes?room=${rooms[0]!.id}`);
    expect(await screen.findByText('Lỗi lịch')).toBeInTheDocument();
  });
});
