import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MonthlyBarChart } from '@/components/charts/MonthlyBarChart';
import { fakeApi, problem } from '../support/fakeApi';
import { bookingDetail, dashboard, staffToday, ticketLookup } from '../support/fixtures';
import { expectTitle, renderApp, signIn } from '../support/render';

describe('Tổng quan kinh doanh', () => {
  it('số liệu, biểu đồ, xếp hạng; đổi kỳ 12 tháng', async () => {
    signIn('Owner');
    const app = renderApp('/dashboard');
    expect(await screen.findByText('205.274.000đ')).toBeInTheDocument();
    expect(screen.getByText('+36.8%')).toBeInTheDocument();
    expect(screen.getByText('500 đơn đặt')).toBeInTheDocument();
    expect(screen.getByText('5 tài khoản nhân viên')).toBeInTheDocument();
    expect(screen.getByText('8 phim đang hiển thị')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Biểu đồ doanh thu theo tháng' })).toBeInTheDocument();
    expect(screen.getByText('500 vé')).toBeInTheDocument();
    expect(screen.getByText('600 vé · 73%')).toBeInTheDocument();

    await app.user.click(screen.getByRole('tab', { name: '12 tháng' }));
    await waitFor(() =>
      expect(fakeApi.callsTo('GET', '/api/reports/dashboard').at(-1)!.params).toEqual({
        months: 12,
      }),
    );
  });

  it('chưa có số liệu', async () => {
    signIn('Admin');
    fakeApi.on('GET', '/api/reports/dashboard', {
      ...dashboard,
      revenueLastMonth: 0,
      revenueByMonth: [{ month: '2026-12', revenue: 0, tickets: 0 }],
      topMovies: [],
      revenueByCinema: [],
    });
    renderApp('/dashboard');
    expect(await screen.findAllByText('Chưa có số liệu trong kỳ')).toHaveLength(3);
  });

  it('tên trống và doanh thu rạp bằng 0', async () => {
    signIn('Admin');
    fakeApi.on('GET', '/api/reports/dashboard', {
      ...dashboard,
      topMovies: [{ movieId: null, title: null, poster: null, tickets: 0, revenue: 0 }],
      revenueByCinema: [{ cinemaId: null, cinemaName: null, revenue: 0, tickets: 0 }],
    });
    renderApp('/dashboard');
    expect(await screen.findAllByText('—')).toHaveLength(2);
    expect(screen.getByText('0 vé · 0%')).toBeInTheDocument();
  });

  it('lỗi tải báo cáo', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/reports/dashboard', problem(403, 'Không có quyền xem báo cáo'));
    renderApp('/dashboard');
    expect(await screen.findByText('Không có quyền xem báo cáo')).toBeInTheDocument();
  });

  it('biểu đồ: tooltip khi rê chuột, cột bằng 0', () => {
    const { container } = render(
      <MonthlyBarChart
        ticketsLabel="vé"
        data={[
          { month: '2026-11', revenue: 0, tickets: 0 },
          { month: '2026-12', revenue: 1500000, tickets: 12 },
        ]}
      />,
    );
    expect(container.querySelectorAll('path')).toHaveLength(1);
    const slots = container.querySelectorAll('rect');
    fireEvent.mouseEnter(slots[1]!);
    expect(screen.getByText('1.500.000đ')).toBeInTheDocument();
    expect(screen.getByText('12 vé')).toBeInTheDocument();
    fireEvent.mouseLeave(slots[1]!);
    expect(screen.queryByText('12 vé')).toBeNull();
    render(<MonthlyBarChart ticketsLabel="vé" data={[]} />);
  });
});

describe('Soát vé', () => {
  it('tra mã, xác nhận vào rạp', async () => {
    signIn('Staff');
    fakeApi.on(
      'POST',
      '/api/staff/tickets/:code/check-in',
      ticketLookup({
        booking: bookingDetail({ status: 'Confirmed' }),
        canCheckIn: false,
        reason: 'Vé đã được soát.',
      }),
    );
    const app = renderApp('/staff/check-in');
    await expectTitle('Soát vé');
    expect(await screen.findByText('2/5')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();

    const input = screen.getByLabelText(/Nhập mã vé/);
    await app.user.type(input, ' ab123456 ');
    expect(input).toHaveValue(' AB123456 ');
    await app.user.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    expect(await screen.findByText('Vé hợp lệ, có thể vào rạp')).toBeInTheDocument();
    expect(fakeApi.callsTo('GET', '/api/staff/tickets/AB123456')).toHaveLength(1);
    expect(screen.getByText('A1, B1')).toBeInTheDocument();
    expect(screen.getByText('Ngày mai', { exact: false })).toBeInTheDocument();

    await app.user.click(screen.getByRole('button', { name: 'Xác nhận vào rạp' }));
    expect(await screen.findByText('Đã xác nhận vào rạp.')).toBeInTheDocument();
    expect(screen.getByText('Không thể soát vé')).toBeInTheDocument();
    expect(screen.getByText('Đã soát vé')).toBeInTheDocument();
    expect(input).toHaveValue('');
  });

  it('không tìm thấy mã; lỗi khác; xác nhận lỗi', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/staff/tickets/:code', problem(404, 'x'));
    const app = renderApp('/staff/check-in');
    const input = await screen.findByLabelText(/Nhập mã vé/);
    await app.user.type(input, 'SAI{Enter}');
    expect(await screen.findByText('Không tìm thấy vé với mã này.')).toBeInTheDocument();

    fakeApi.on('GET', '/api/staff/tickets/:code', problem(400, 'Mã vé không hợp lệ'));
    await app.user.type(input, '{Enter}');
    expect(await screen.findByText('Mã vé không hợp lệ')).toBeInTheDocument();

    fakeApi.on(
      'GET',
      '/api/staff/tickets/:code',
      ticketLookup({
        booking: bookingDetail({ items: [], showDate: null, customerName: null, seats: [] }),
      }),
    );
    fakeApi.on(
      'POST',
      '/api/staff/tickets/:code/check-in',
      problem(409, 'Suất chiếu chưa mở soát vé.'),
    );
    await app.user.type(input, '{Enter}');
    expect(await screen.findByText('Vé hợp lệ, có thể vào rạp')).toBeInTheDocument();
    expect(screen.queryByText('Bắp nước kèm theo')).toBeNull();
    await app.user.click(screen.getByRole('button', { name: 'Xác nhận vào rạp' }));
    expect(await screen.findByText('Suất chiếu chưa mở soát vé.')).toBeInTheDocument();
  });

  it('không còn suất chiếu; suất chưa có khách; lỗi tải', async () => {
    signIn('Staff');
    fakeApi.on('GET', '/api/staff/today', { ...staffToday, upcoming: [] });
    renderApp('/staff/check-in');
    expect(await screen.findByText('Không còn suất chiếu nào trong hôm nay.')).toBeInTheDocument();
  });

  it('suất chưa có khách đặt', async () => {
    signIn('Staff');
    fakeApi.on('GET', '/api/staff/today', {
      ...staffToday,
      upcoming: [{ ...staffToday.upcoming[0]!, booked: 0, checkedIn: 0 }],
    });
    renderApp('/staff/check-in');
    expect(await screen.findByText('Chưa có khách đặt vé')).toBeInTheDocument();
  });

  it('lỗi tải số liệu hôm nay', async () => {
    signIn('Staff');
    fakeApi.on('GET', '/api/staff/today', problem(400, 'Lỗi hôm nay'));
    renderApp('/staff/check-in');
    expect(await screen.findByText('Lỗi hôm nay')).toBeInTheDocument();
  });
});
