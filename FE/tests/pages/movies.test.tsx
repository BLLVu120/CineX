import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { HeroCarousel } from '@/components/home/HeroCarousel';
import { fakeApi, problem } from '../support/fakeApi';
import {
  home,
  movieCard,
  movieDetail,
  paged,
  reviews,
  showtimeDays,
  TOMORROW,
  registerDefaultBackend,
} from '../support/fixtures';
import { expectTitle, renderApp, signIn } from '../support/render';

describe('Trang chủ', () => {
  it('hiện phim nổi bật, đang chiếu, sắp chiếu, khán giả yêu thích', async () => {
    registerDefaultBackend();
    fakeApi.on('GET', '/api/movies/home', {
      ...home,
      nowShowing: [
        movieCard(1, 'Phim Nổi Bật'),
        { ...movieCard(4, 'Phim Bốn'), averageRating: 5 },
        { ...movieCard(5, 'Phim Năm'), averageRating: 4.5, reviewCount: 9 },
        { ...movieCard(6, 'Không ai chấm'), reviewCount: 0 },
      ],
    });
    const app = renderApp('/');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Phim Nổi Bật' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Khán giả yêu thích')).toBeInTheDocument();
    expect(screen.getByLabelText('Hạng 1').closest('a')).toHaveAttribute('href', '/movies/4');
    expect(screen.getByLabelText('Hạng 2').closest('a')).toHaveAttribute('href', '/movies/5');
    expect(screen.getByText('Phim Sắp Chiếu')).toBeInTheDocument();
    expect(screen.getByText('Sẵn sàng cho suất chiếu tiếp theo?')).toBeInTheDocument();

    // Hàng phim: nút cuộn
    const row = screen.getByText('Phim đang chiếu').closest('section')!;
    await app.user.click(within(row).getByLabelText('Xem phim tiếp theo'));
    await app.user.click(within(row).getByLabelText('Xem phim trước'));
    fireEvent.scroll(row.querySelector('[class*="overflow-x"]') ?? row);
    window.dispatchEvent(new Event('resize'));

    // Carousel: chuyển slide và trailer
    await app.user.click(screen.getByLabelText('Phim tiếp theo'));
    expect(screen.getByRole('heading', { level: 1, name: 'Phim Thứ Hai' })).toBeInTheDocument();
    await app.user.click(screen.getByLabelText('Phim trước'));
    await app.user.click(screen.getByRole('button', { name: 'Xem trailer' }));
    const dialog = screen.getByRole('dialog', { name: 'Trailer · Phim Nổi Bật' });
    expect(within(dialog).getByTitle('Trailer Phim Nổi Bật')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/abc?autoplay=1&rel=0',
    );
    await app.user.click(within(dialog).getByLabelText('Đóng'));
    expect(screen.queryByRole('dialog')).toBeNull();

    await app.user.click(screen.getAllByRole('link', { name: /Xem tất cả/ })[1]!);
    await expectTitle('Phim sắp chiếu');
  });

  it('đã đăng nhập không hiện lời mời đăng ký; ít phim được chấm thì ẩn hàng yêu thích', async () => {
    signIn('Customer');
    renderApp('/');
    await screen.findByRole('heading', { level: 1, name: 'Phim Nổi Bật' });
    expect(screen.queryByText('Khán giả yêu thích')).toBeNull();
    expect(screen.queryByText('Sẵn sàng cho suất chiếu tiếp theo?')).toBeNull();
  });

  it('không có phim nổi bật; lỗi tải có nút thử lại', async () => {
    registerDefaultBackend();
    let fail = true;
    fakeApi.on('GET', '/api/movies/home', () =>
      fail
        ? problem(400, 'Không tải được trang chủ')
        : { featured: [], nowShowing: [], comingSoon: [] },
    );
    const app = renderApp('/');
    expect(await screen.findByText('Không tải được trang chủ')).toBeInTheDocument();
    fail = false;
    await app.user.click(screen.getByRole('button', { name: /Thử lại/ }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(screen.queryByText('Phim đang chiếu')).toBeNull();
  });

  it('carousel tự chuyển slide, dừng khi rê chuột', () => {
    vi.useFakeTimers();
    render(
      <MemoryRouter>
        <HeroCarousel movies={home.featured} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Phim Nổi Bật');
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Phim Thứ Hai');
    expect(screen.getByText('Chưa xác định')).toBeInTheDocument();
    const carousel = screen.getByRole('heading', { level: 1 }).closest('section')!;
    fireEvent.mouseEnter(carousel);
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Phim Thứ Hai');
    fireEvent.mouseLeave(carousel);
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Phim Nổi Bật');
  });
});

describe('Danh sách phim', () => {
  it('lọc theo thể loại, tìm kiếm, phân trang', async () => {
    registerDefaultBackend();
    fakeApi.on('GET', '/api/movies', (req) =>
      paged([movieCard(1, `Trang ${req.params.page}`)], Number(req.params.page), 12, 30),
    );
    const app = renderApp('/movies');
    expect(await screen.findByText('Trang 1')).toBeInTheDocument();
    expect(screen.getByText('30')).toBeInTheDocument();

    await app.user.selectOptions(screen.getByLabelText('Thể loại'), '2');
    await waitFor(() => expect(app.router.state.location.search).toBe('?category=2'));
    await app.user.click(screen.getByRole('button', { name: '2' }));
    expect(await screen.findByText('Trang 2')).toBeInTheDocument();
    expect(app.router.state.location.search).toBe('?category=2&page=2');

    await app.user.type(screen.getByLabelText('Tìm kiếm'), 'abc');
    await waitFor(() => expect(app.router.state.location.search).toBe('?category=2&q=abc'));
    expect(fakeApi.callsTo('GET', '/api/movies').at(-1)!.params).toMatchObject({
      search: 'abc',
      categoryId: 2,
      tab: 'now',
    });
  });

  it('không có kết quả: xoá bộ lọc', async () => {
    registerDefaultBackend();
    fakeApi.on('GET', '/api/movies', (req) =>
      req.params.categoryId ? paged([]) : paged([movieCard(1, 'Có phim')]),
    );
    const app = renderApp('/movies?tab=soon&category=1');
    expect(await screen.findByText('Không tìm thấy phim phù hợp')).toBeInTheDocument();
    await app.user.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
    expect(await screen.findByText('Có phim')).toBeInTheDocument();
    expect(screen.getByText('Xem chi tiết')).toBeInTheDocument();
  });

  it('lỗi tải danh sách', async () => {
    registerDefaultBackend();
    fakeApi.on('GET', '/api/movies', problem(400, 'Lỗi danh sách'));
    renderApp('/movies');
    expect(await screen.findByText('Lỗi danh sách')).toBeInTheDocument();
  });
});

describe('Chi tiết phim', () => {
  it('thông tin, lịch chiếu, trailer, đánh giá (khách vãng lai)', async () => {
    registerDefaultBackend();
    const app = renderApp('/movies/1#showtimes');
    await expectTitle('Phim Nổi Bật');
    expect(screen.getByText('Diễn viên B')).toBeInTheDocument();
    expect(screen.getByText('Tiếng Anh - Phụ đề')).toBeInTheDocument();
    expect(screen.getByText('Đang chiếu', { selector: 'p' })).toBeInTheDocument();

    // Lịch chiếu: suất hết vé, suất còn ghế dẫn tới đăng nhập
    expect(await screen.findByText('Hết vé')).toBeInTheDocument();
    expect(screen.getByText('50 ghế trống')).toBeInTheDocument();
    expect(screen.getByText('Ngày mai')).toBeInTheDocument();
    expect(screen.getByText('50 ghế trống').closest('a')).toHaveAttribute(
      'href',
      '/login?redirect=%2Fbooking%2F10',
    );

    // Đánh giá
    expect(await screen.findByText('“Phim hay”')).toBeInTheDocument();
    expect(screen.getByText('1 đánh giá')).toBeInTheDocument();
    expect(screen.getByText(/để chia sẻ cảm nhận/).querySelector('a')).toHaveAttribute(
      'href',
      '/login?redirect=%2Fmovies%2F1',
    );

    await app.user.click(screen.getByRole('button', { name: 'Xem trailer' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('nhiều ngày chiếu, suất sắp hết; phim sắp chiếu không có thông tin phụ', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/movies/:id', {
      ...movieDetail,
      isNowShowing: false,
      reviewCount: 0,
      director: null,
      actors: null,
      category: null,
      language: null,
      description: null,
      releaseDate: null,
      trailerEmbedUrl: null,
      poster: null,
    });
    fakeApi.on('GET', '/api/movies/:id/showtimes', [
      ...showtimeDays,
      {
        date: '2030-01-02',
        cinemas: [
          {
            cinemaId: 2,
            cinemaName: 'Rạp B',
            location: null,
            city: 'Hà Nội',
            showtimes: [
              { id: 20, startTime: '10:00', endTime: '12:00', roomName: 'P', availableSeats: 7 },
            ],
          },
        ],
      },
    ]);
    fakeApi.on('GET', '/api/movies/:id/reviews', {
      ...reviews,
      items: [],
      count: 0,
      averageRating: 0,
    });
    const app = renderApp('/movies/1');
    expect(await screen.findByText('Sắp chiếu', { selector: 'p' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xem trailer' })).toBeNull();
    const tabs = await screen.findAllByRole('tab');
    expect(tabs).toHaveLength(2);
    expect(tabs[0]).toHaveTextContent(TOMORROW.slice(8, 10));
    await app.user.click(tabs[1]!);
    expect(screen.getByText('Còn 7 ghế')).toBeInTheDocument();
    expect(screen.getByText('Còn 7 ghế').closest('a')).toHaveAttribute('href', '/booking/20');
    expect(await screen.findByText('Chưa có đánh giá')).toBeInTheDocument();
  });

  it('không có suất chiếu; lỗi lịch chiếu và đánh giá', async () => {
    registerDefaultBackend();
    fakeApi.on('GET', '/api/movies/:id/showtimes', []);
    fakeApi.on('GET', '/api/movies/:id/reviews', problem(400, 'Lỗi đánh giá'));
    renderApp('/movies/1');
    expect(await screen.findByText('Chưa có suất chiếu')).toBeInTheDocument();
    expect(await screen.findByText('Lỗi đánh giá')).toBeInTheDocument();
  });

  it('lỗi lịch chiếu', async () => {
    registerDefaultBackend();
    fakeApi.on('GET', '/api/movies/:id/showtimes', problem(400, 'Lỗi lịch chiếu'));
    renderApp('/movies/1');
    expect(await screen.findByText('Lỗi lịch chiếu')).toBeInTheDocument();
  });

  it('phim không tồn tại → 404; id sai → 404; lỗi khác → thử lại', async () => {
    registerDefaultBackend();
    fakeApi.on('GET', '/api/movies/:id', problem(404, 'Không tìm thấy phim'));
    renderApp('/movies/99');
    await expectTitle('404');
  });

  it('id không hợp lệ → 404', async () => {
    registerDefaultBackend();
    renderApp('/movies/abc');
    expect(await screen.findByText('404')).toBeInTheDocument();
  });

  it('lỗi tải phim', async () => {
    registerDefaultBackend();
    fakeApi.on('GET', '/api/movies/:id', problem(400, 'Lỗi phim'));
    renderApp('/movies/1');
    expect(await screen.findByText('Lỗi phim')).toBeInTheDocument();
  });

  it('viết đánh giá: kiểm tra và gửi', async () => {
    signIn('Customer');
    fakeApi.on('POST', '/api/movies/:id/reviews', { id: 9 });
    const app = renderApp('/movies/1');
    const submit = await screen.findByRole('button', { name: 'Gửi đánh giá' });
    await app.user.click(submit);
    expect(screen.getByText('Chọn số sao')).toBeInTheDocument();
    await app.user.click(screen.getByRole('radio', { name: '4 sao' }));
    expect(screen.getByText('Hay')).toBeInTheDocument();
    await app.user.click(submit);
    expect(screen.getByText('Nội dung dài 2-1000 ký tự')).toBeInTheDocument();
    await app.user.type(screen.getByLabelText('Nội dung đánh giá'), 'Rất hay');
    await app.user.click(submit);
    expect(await screen.findByText('Cảm ơn bạn đã đánh giá!')).toBeInTheDocument();
    expect(fakeApi.callsTo('POST', '/api/movies/1/reviews')[0]!.body).toEqual({
      rating: 4,
      comment: 'Rất hay',
    });

    fakeApi.on('POST', '/api/movies/:id/reviews', problem(409, 'Bạn đã đánh giá phim này.'));
    await app.user.click(screen.getByRole('radio', { name: '5 sao' }));
    await app.user.type(screen.getByLabelText('Nội dung đánh giá'), 'Lần hai');
    await app.user.click(submit);
    expect(await screen.findByText('Bạn đã đánh giá phim này.')).toBeInTheDocument();
  });

  it('không được đánh giá thì hiện lý do', async () => {
    signIn('Customer');
    fakeApi.on('GET', '/api/movies/:id/reviews', {
      ...reviews,
      items: [{ ...reviews.items[0]!, fullName: null, comment: null }],
      canReview: false,
      cannotReviewReason: 'Bạn cần xem phim trước khi đánh giá.',
    });
    renderApp('/movies/1');
    expect(await screen.findByText('Bạn cần xem phim trước khi đánh giá.')).toBeInTheDocument();
    expect(screen.getByText('Khách hàng')).toBeInTheDocument();
  });
});
