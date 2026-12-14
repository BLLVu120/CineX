import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { savePendingOrder } from '@/utils/pendingOrder';
import { fakeApi, problem } from '../support/fakeApi';
import { bookingDetail, foods, quoteFor, seatMap } from '../support/fixtures';
import { expectTitle, renderApp, signIn } from '../support/render';

/** Nút hành động chính xuất hiện ở cả thanh dưới (mobile) và thẻ tóm tắt (desktop). */
const action = (name: string | RegExp) => screen.getAllByRole('button', { name })[0]!;

async function openBooking(path = '/booking/10') {
  const app = renderApp(path);
  await expectTitle('Phim Nổi Bật');
  return app;
}

describe('Đặt vé', () => {
  it('chọn ghế → bắp nước → mã giảm giá → thanh toán VNPay', async () => {
    signIn('Customer');
    fakeApi.on('POST', '/api/bookings/quote', (req) => {
      const body = req.body as {
        seatIds: number[];
        discountCode?: string | null;
        items: { foodId: number; quantity: number }[];
      };
      const q = quoteFor(body.seatIds, body.discountCode);
      q.items = body.items.map((i) => ({
        foodId: i.foodId,
        name: 'Bắp rang',
        quantity: i.quantity,
        unitPrice: 50000,
        amount: 50000 * i.quantity,
      }));
      return q;
    });
    fakeApi.on('POST', '/api/bookings/checkout', (req) => ({
      orderId: 'ORD9',
      paymentUrl: 'https://pay.test/?order=ORD9',
      expiresAt: '2030-01-01T00:00:00',
      quote: quoteFor((req.body as { seatIds: number[] }).seatIds),
    }));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = await openBooking();

    expect(fakeApi.callsTo('DELETE', '/api/showtimes/10/hold')).toHaveLength(1);
    expect(screen.getByText('Mỗi lần đặt tối đa 8 ghế.')).toBeInTheDocument();
    expect(action('Tiếp tục')).toBeDisabled();
    expect(screen.getByLabelText('A2 - Đã bán')).toBeDisabled();

    await app.user.click(screen.getByLabelText('A4'));
    await app.user.click(screen.getByLabelText('B1 VIP'));
    await app.user.click(screen.getByLabelText('A1'));
    await app.user.click(screen.getByLabelText('A4'));
    expect(screen.getByLabelText('A1')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('A1, B1')).toBeInTheDocument();
    expect(screen.getAllByText('270.000đ').length).toBeGreaterThan(0);

    await app.user.click(action('Tiếp tục'));
    expect(await screen.findByText('Đã chọn 0/20 phần')).toBeInTheDocument();
    expect(screen.queryByText('Hết hàng')).toBeNull();
    await app.user.click(screen.getByLabelText('Thêm Bắp rang'));
    await app.user.click(screen.getByLabelText('Thêm Bắp rang'));
    await app.user.click(screen.getByLabelText('Bớt Bắp rang'));
    expect(screen.getByText('Đã chọn 1/20 phần')).toBeInTheDocument();
    expect(screen.getByText('Bắp nước × 1')).toBeInTheDocument();

    await app.user.click(action('Tiếp tục'));
    expect(await screen.findByText('Tóm tắt đơn hàng')).toBeInTheDocument();
    expect(await screen.findByText('Ghế Thường')).toBeInTheDocument();
    expect(screen.getByText('Ghế VIP')).toBeInTheDocument();
    expect(screen.getByText(/Ghế được giữ cho bạn trong 15 phút/)).toBeInTheDocument();

    // Nhập mã sai rồi mã đúng
    const input = screen.getByLabelText('Mã giảm giá');
    await app.user.type(input, 'sai');
    expect(input).toHaveValue('SAI');
    await app.user.click(screen.getByRole('button', { name: 'Áp dụng' }));
    expect(
      await screen.findByText('Mã giảm giá không tồn tại hoặc đã hết hạn.'),
    ).toBeInTheDocument();
    await app.user.clear(input);
    expect(screen.queryByText('Mã giảm giá không tồn tại hoặc đã hết hạn.')).toBeNull();
    await app.user.type(input, 'sale10{Enter}');
    expect(await screen.findByText('Đã áp dụng SALE10: giảm 10%')).toBeInTheDocument();
    expect(screen.getByText('Giảm giá (SALE10 -10%)')).toBeInTheDocument();
    await app.user.click(screen.getByRole('button', { name: 'Bỏ mã' }));
    expect(screen.queryByText('Giảm giá (SALE10 -10%)')).toBeNull();

    // Chọn mã từ hộp thoại
    await app.user.click(screen.getByRole('button', { name: 'Mã của tôi' }));
    const dialog = await screen.findByRole('dialog', { name: 'Mã giảm giá của bạn' });
    await app.user.click(await within(dialog).findByRole('button', { name: 'Dùng mã' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await app.user.click(screen.getByRole('button', { name: 'Mã của tôi' }));
    expect(
      await within(screen.getByRole('dialog')).findByRole('button', { name: 'Đang dùng' }),
    ).toBeDisabled();
    await app.user.click(within(screen.getByRole('dialog')).getByLabelText('Đóng'));

    await waitFor(() => expect(action(/Thanh toán với VNPay/)).toBeEnabled());
    await app.user.click(action(/Thanh toán với VNPay/));
    expect(await screen.findByText('Đang chuyển tới VNPay…')).toBeInTheDocument();
    expect(fakeApi.callsTo('POST', '/api/bookings/checkout')[0]!.body).toEqual({
      showtimeId: 10,
      seatIds: [201, 101],
      items: [{ foodId: 1, quantity: 1 }],
      discountCode: 'SALE10',
    });
    expect(sessionStorage.getItem('cinex.pendingOrder')).toContain('ORD9');
  });

  it('quay lại, ghế vừa bị đặt khi thanh toán → về bước chọn ghế', async () => {
    signIn('Customer');
    fakeApi.on(
      'POST',
      '/api/bookings/checkout',
      problem(409, 'Ghế A1 vừa có người đặt.', 'seat_taken'),
    );
    const app = await openBooking();
    await app.user.click(screen.getByLabelText('A1'));
    await app.user.click(action('Tiếp tục'));
    await app.user.click(screen.getAllByRole('button', { name: 'Quay lại' })[0]!);
    expect(screen.getByLabelText('A1')).toBeInTheDocument();
    await app.user.click(action('Tiếp tục'));
    await app.user.click(action('Tiếp tục'));
    await waitFor(() => expect(action(/Thanh toán với VNPay/)).toBeEnabled());
    const seatLoads = fakeApi.callsTo('GET', '/api/showtimes/10/seats').length;
    await app.user.click(action(/Thanh toán với VNPay/));
    expect(await screen.findByText('Ghế A1 vừa có người đặt.')).toBeInTheDocument();
    expect(await screen.findByLabelText('A1')).toBeInTheDocument();
    await waitFor(() =>
      expect(fakeApi.callsTo('GET', '/api/showtimes/10/seats').length).toBeGreaterThan(seatLoads),
    );
  });

  it('lỗi thanh toán khác chỉ báo lỗi; báo giá lỗi thì khoá nút thanh toán', async () => {
    signIn('Customer');
    fakeApi.on('POST', '/api/bookings/checkout', problem(400, 'Cổng thanh toán chưa sẵn sàng.'));
    const app = await openBooking();
    await app.user.click(screen.getByLabelText('A1'));
    await app.user.click(action('Tiếp tục'));
    await app.user.click(action('Tiếp tục'));
    await waitFor(() => expect(action(/Thanh toán với VNPay/)).toBeEnabled());
    await app.user.click(action(/Thanh toán với VNPay/));
    expect(await screen.findByText('Cổng thanh toán chưa sẵn sàng.')).toBeInTheDocument();
    expect(screen.getByText('Tóm tắt đơn hàng')).toBeInTheDocument();

    fakeApi.on('POST', '/api/bookings/quote', problem(400, 'Không tính được giá'));
    await app.user.click(screen.getAllByRole('button', { name: 'Quay lại' })[0]!);
    await app.user.click(screen.getByLabelText('Thêm Bắp rang'));
    await app.user.click(action('Tiếp tục'));
    expect(await screen.findByText('Không tính được giá')).toBeInTheDocument();
    expect(action(/Thanh toán với VNPay/)).toBeDisabled();
  });

  it('giới hạn số ghế mỗi lần đặt', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/showtimes/:id/seats', { ...seatMap, maxSeatsPerBooking: 1 });
    const app = await openBooking();
    await app.user.click(screen.getByLabelText('A1'));
    await app.user.click(screen.getByLabelText('A4'));
    expect(
      await screen.findByText('Mỗi lần đặt tối đa 1 ghế.', { selector: '[data-title]' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('A4')).toHaveAttribute('aria-pressed', 'false');
  });

  it('bắp nước: đang tải lỗi, danh sách trống', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/foods', problem(400, 'Lỗi bắp nước'));
    const app = await openBooking();
    await app.user.click(screen.getByLabelText('A1'));
    await app.user.click(action('Tiếp tục'));
    expect(await screen.findByText('Lỗi bắp nước')).toBeInTheDocument();
    fakeApi.on('GET', '/api/foods', []);
    await app.user.click(screen.getByRole('button', { name: /Thử lại/ }));
    expect(await screen.findByText('Hiện chưa có món nào.')).toBeInTheDocument();
  });

  it('hộp thoại mã: lỗi tải, không có mã, mã chọn bị từ chối', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/discounts/available', problem(400, 'Lỗi tải mã'));
    const app = await openBooking();
    await app.user.click(screen.getByLabelText('A1'));
    await app.user.click(action('Tiếp tục'));
    await app.user.click(action('Tiếp tục'));
    await app.user.click(await screen.findByRole('button', { name: 'Mã của tôi' }));
    expect(await screen.findByText('Lỗi tải mã')).toBeInTheDocument();
    fakeApi.on('GET', '/api/discounts/available', []);
    await app.user.click(screen.getByRole('button', { name: /Thử lại/ }));
    expect(await screen.findByText('Hiện chưa có mã giảm giá')).toBeInTheDocument();

    fakeApi.on('GET', '/api/discounts/available', [{ code: 'HET', percent: 5, endDate: null }]);
    await app.user.click(screen.getByLabelText('Đóng'));
    const { queryClient } = await import('@/services/queryClient');
    await queryClient.invalidateQueries({ queryKey: ['discounts'] });
    await app.user.click(screen.getByRole('button', { name: 'Mã của tôi' }));
    expect(await screen.findByText('Không giới hạn thời gian')).toBeInTheDocument();
    await app.user.click(screen.getByRole('button', { name: 'Dùng mã' }));
    expect(
      await screen.findByText('Mã giảm giá không tồn tại hoặc đã hết hạn.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('suất chiếu không hợp lệ / lỗi tải sơ đồ ghế', async () => {
    signIn('Customer');
    renderApp('/booking/abc');
    expect(await screen.findByText('Không tải được dữ liệu')).toBeInTheDocument();
  });

  it('lỗi tải sơ đồ ghế; nhả giữ chỗ lỗi vẫn tải được', async () => {
    signIn('Customer');
    fakeApi.on('DELETE', '/api/showtimes/:id/hold', problem(400, 'x'));
    fakeApi.on('GET', '/api/showtimes/:id/seats', problem(404, 'Suất chiếu không tồn tại.'));
    const app = renderApp('/booking/10');
    expect(await screen.findByText('Suất chiếu không tồn tại.')).toBeInTheDocument();
    fakeApi.on('GET', '/api/showtimes/:id/seats', {
      ...seatMap,
      showtime: { ...seatMap.showtime, movieId: null, roomName: null },
    });
    await app.user.click(screen.getByRole('button', { name: /Thử lại/ }));
    expect(await screen.findByRole('link', { name: /Về chi tiết phim/ })).toHaveAttribute(
      'href',
      '/movies',
    );
  });
});

describe('Kết quả thanh toán', () => {
  it('thành công: tải chi tiết vé, sao chép mã', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/bookings/payment-result', {
      success: true,
      message: 'Thanh toán thành công.',
      bookingId: 7,
      ticketCode: 'AB123456',
    });
    savePendingOrder(seatMap.showtime, {
      orderId: 'ORD1',
      paymentUrl: '',
      expiresAt: '',
      quote: quoteFor([101]),
    });
    const app = renderApp('/payment/result?vnp_TxnRef=ORD1&vnp_ResponseCode=00');
    await expectTitle('Đặt vé thành công!');
    expect(await screen.findByText('Bắp rang ×1')).toBeInTheDocument();
    expect(sessionStorage.getItem('cinex.pendingOrder')).toBeNull();
    expect(screen.getByRole('link', { name: 'Xem vé' })).toHaveAttribute('href', '/tickets/7');
    await app.user.click(screen.getByLabelText('Sao chép mã vé'));
    expect(await screen.findByText('Đã sao chép mã vé')).toBeInTheDocument();
    await expect(navigator.clipboard.readText()).resolves.toBe('AB123456');
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('x'));
    await app.user.click(screen.getByLabelText('Sao chép mã vé'));
    expect(await screen.findByText('Không sao chép được mã vé')).toBeInTheDocument();
  });

  it('thất bại: hiện lại vé chưa thanh toán từ đơn đã lưu', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/bookings/payment-result', {
      success: false,
      message: 'Giao dịch bị huỷ.',
      bookingId: null,
      ticketCode: null,
    });
    const quote = quoteFor([101, 201]);
    quote.items = [{ foodId: 1, name: 'Coca', quantity: 2, unitPrice: 1, amount: 2 }];
    savePendingOrder(seatMap.showtime, { orderId: 'ORD2', paymentUrl: '', expiresAt: '', quote });
    renderApp('/payment/result?vnp_TxnRef=ORD2');
    expect(await screen.findByText('Giao dịch bị huỷ.')).toBeInTheDocument();
    expect(screen.getByText('Chưa thanh toán')).toBeInTheDocument();
    expect(screen.getByText('Coca ×2')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Đặt lại' })).toHaveAttribute('href', '/booking/10');
  });

  it('không có tham số thanh toán; lỗi xác nhận', async () => {
    signIn('Customer');
    renderApp('/payment/result');
    expect(
      await screen.findByText('Không có thông tin thanh toán để xác nhận.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Đặt lại' })).toHaveAttribute('href', '/movies');
  });

  it('lỗi khi xác nhận với BE', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/bookings/payment-result', problem(400, 'Chữ ký không hợp lệ.'));
    renderApp('/payment/result?vnp_TxnRef=X');
    // Query có retry: 1 nên lỗi hiện sau một lần thử lại (~1 giây).
    expect(
      await screen.findByText('Chữ ký không hợp lệ.', {}, { timeout: 4000 }),
    ).toBeInTheDocument();
  });

  it('thành công nhưng không có mã đơn; dữ liệu mẫu khi dev', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/bookings/payment-result', {
      success: true,
      message: 'ok',
      bookingId: null,
      ticketCode: 'ZZ1',
    });
    renderApp('/payment/result?vnp_TxnRef=X');
    expect(await screen.findByText('ZZ1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Đặt thêm vé' })).toBeInTheDocument();
  });

  it('đang chờ BE xác nhận thanh toán', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/bookings/payment-result', () => new Promise(() => {}));
    renderApp('/payment/result?vnp_TxnRef=X');
    expect(
      await screen.findByText('Vui lòng không đóng trang trong giây lát.'),
    ).toBeInTheDocument();
  });

  it('không còn chế độ mock: thiếu tham số VNPay thì báo lỗi', async () => {
    signIn('Customer');
    renderApp('/payment/result?mock=success');
    expect(
      await screen.findByText('Không có thông tin thanh toán để xác nhận.'),
    ).toBeInTheDocument();
    expect(fakeApi.callsTo('GET', '/api/bookings/payment-result')).toHaveLength(0);
  });

  it('chi tiết vé đang tải sau khi thanh toán', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/bookings/payment-result', {
      success: true,
      message: '',
      bookingId: 7,
      ticketCode: null,
    });
    fakeApi.on('GET', '/api/bookings/:id', () => new Promise(() => {}));
    renderApp('/payment/result?vnp_TxnRef=X');
    await expectTitle('Đặt vé thành công!');
    expect(screen.queryByLabelText('Sao chép mã vé')).toBeNull();
    expect(bookingDetail().ticketCode).toBe('AB123456');
    expect(foods).toHaveLength(3);
  });
});
