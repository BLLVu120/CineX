import type {
  AdminMovie,
  AdminUser,
  BookingDetail,
  BookingSummary,
  Category,
  Cinema,
  Dashboard,
  Discount,
  Food,
  HomeData,
  MovieCard,
  MovieDetail,
  MovieOption,
  PagedResult,
  Profile,
  Quote,
  ReviewList,
  Room,
  RoomLayout,
  SeatMap,
  ShowtimeDay,
  StaffToday,
  TicketLookup,
  WeekSchedule,
} from '@/models/types';
import type { Role } from '@/models/roles';
import { addDays, today, weekStartOf } from '@/utils/date';
import { fakeApi, problem } from './fakeApi';

export const TODAY = today();
export const TOMORROW = addDays(TODAY, 1);

export const paged = <T>(
  items: T[],
  page = 1,
  pageSize = 10,
  totalItems = items.length,
): PagedResult<T> => ({
  items,
  page,
  pageSize,
  totalItems,
  totalPages: Math.max(1, Math.ceil(totalItems / pageSize)),
});

export const users: Record<Role, { id: number; fullName: string; email: string; role: Role }> = {
  Customer: { id: 1, fullName: 'Nguyễn Khách', email: 'khach@test.local', role: 'Customer' },
  Staff: { id: 2, fullName: 'Trần Nhân Viên', email: 'staff@test.local', role: 'Staff' },
  Owner: { id: 3, fullName: 'Lê Chủ Rạp', email: 'owner@test.local', role: 'Owner' },
  Admin: { id: 4, fullName: 'Phạm Quản Trị', email: 'admin@test.local', role: 'Admin' },
};

export const categories: Category[] = [
  { id: 1, name: 'Hành động' },
  { id: 2, name: 'Hài' },
];

export const movieCard = (
  id: number,
  title: string,
  releaseDate = addDays(TODAY, -5),
): MovieCard => ({
  id,
  title,
  poster: `${id}.jpg`,
  category: 'Hành động',
  durationMinutes: 120,
  releaseDate,
  averageRating: 4.5,
  reviewCount: 2,
  ageRating: 'T13',
});

export const home: HomeData = {
  featured: [
    {
      id: 1,
      title: 'Phim Nổi Bật',
      poster: '1.jpg',
      category: 'Hành động',
      durationMinutes: 130,
      releaseDate: addDays(TODAY, -3),
      averageRating: 4.2,
      description: 'Mô tả phim nổi bật',
      director: 'Đạo diễn A',
      trailerEmbedUrl: 'https://www.youtube.com/embed/abc',
      ageRating: 'T16',
    },
    {
      id: 2,
      title: 'Phim Thứ Hai',
      poster: null,
      category: null,
      durationMinutes: null,
      releaseDate: null,
      averageRating: 0,
      description: null,
      director: null,
      trailerEmbedUrl: null,
      ageRating: null,
    },
  ],
  nowShowing: [movieCard(1, 'Phim Nổi Bật'), movieCard(2, 'Phim Thứ Hai')],
  comingSoon: [movieCard(3, 'Phim Sắp Chiếu', addDays(TODAY, 10))],
};

export const movieDetail: MovieDetail = {
  id: 1,
  title: 'Phim Nổi Bật',
  description: 'Mô tả chi tiết',
  poster: '1.jpg',
  categoryIds: [1],
  category: 'Hành động',
  releaseDate: addDays(TODAY, -3),
  durationMinutes: 130,
  director: 'Đạo diễn A',
  actors: 'Diễn viên B',
  trailerUrl: 'https://youtu.be/abc',
  trailerEmbedUrl: 'https://www.youtube.com/embed/abc',
  averageRating: 4.2,
  reviewCount: 1,
  isNowShowing: true,
  ageRating: 'T16',
  language: 'Tiếng Anh - Phụ đề',
};

export const showtimeDays: ShowtimeDay[] = [
  {
    date: TOMORROW,
    cinemas: [
      {
        cinemaId: 1,
        cinemaName: 'CineX Sài Gòn',
        location: '72 Lê Thánh Tôn',
        city: 'TP. HCM',
        showtimes: [
          { id: 10, startTime: '09:00', endTime: '11:25', roomName: 'Phòng 1', availableSeats: 50 },
          { id: 11, startTime: '19:00', endTime: '21:25', roomName: 'Phòng 2', availableSeats: 0 },
        ],
      },
    ],
  },
];

export const reviews: ReviewList = {
  items: [
    {
      id: 1,
      fullName: 'Người xem',
      rating: 4,
      comment: 'Phim hay',
      createdAt: `${TODAY}T10:00:00`,
    },
  ],
  averageRating: 4,
  count: 1,
  canReview: true,
  cannotReviewReason: null,
};

export const seatMap: SeatMap = {
  showtime: {
    id: 10,
    movieId: 1,
    movieTitle: 'Phim Nổi Bật',
    poster: '1.jpg',
    durationMinutes: 130,
    cinemaName: 'CineX Sài Gòn',
    cinemaLocation: '72 Lê Thánh Tôn',
    roomName: 'Phòng 1',
    date: TOMORROW,
    startTime: '09:00',
    endTime: '11:25',
  },
  rows: [
    {
      name: 'A',
      type: 'Regular',
      price: 120000,
      seats: [
        { id: 101, name: 'A1', state: 'available' },
        { id: 102, name: 'A2', state: 'booked' },
        { id: 103, name: 'A3', state: 'unavailable' },
        { id: 104, name: 'A4', state: 'available' },
      ],
    },
    { name: 'B', type: 'VIP', price: 150000, seats: [{ id: 201, name: 'B1', state: 'available' }] },
  ],
  maxSeatsPerBooking: 8,
};

export const foods: Food[] = [
  { id: 1, name: 'Bắp rang', price: 50000, image: 'popcorn.jpg', stock: 20, status: 'Active' },
  { id: 2, name: 'Coca', price: 30000, image: null, stock: 5, status: 'Active' },
  { id: 3, name: 'Nước suối', price: 20000, image: null, stock: 0, status: 'Inactive' },
];

export const quoteFor = (seatIds: number[], code?: string | null): Quote => {
  const seats = seatMap.rows
    .flatMap((r) => r.seats.map((s) => ({ ...s, type: r.type, price: r.price })))
    .filter((s) => seatIds.includes(s.id))
    .map((s) => ({ id: s.id, name: s.name, type: s.type, price: s.price }));
  const subtotal = seats.reduce((a, s) => a + s.price, 0);
  const percent = code ? 10 : 0;
  const discountAmount = Math.round((subtotal * percent) / 100);
  return {
    seats,
    items: [],
    seatsTotal: subtotal,
    foodTotal: 0,
    subtotal,
    discountCode: code ?? null,
    discountPercent: percent,
    discountAmount,
    total: subtotal - discountAmount,
  };
};

export const bookingDetail = (overrides: Partial<BookingDetail> = {}): BookingDetail => ({
  id: 7,
  ticketCode: 'AB123456',
  movieId: 1,
  movieTitle: 'Phim Nổi Bật',
  poster: '1.jpg',
  cinemaName: 'CineX Sài Gòn',
  cinemaLocation: '72 Lê Thánh Tôn',
  roomName: 'Phòng 1',
  showDate: TOMORROW,
  startTime: '09:00',
  endTime: '11:25',
  seats: [
    { name: 'A1', type: 'Regular', price: 120000 },
    { name: 'B1', type: 'VIP', price: 150000 },
  ],
  items: [{ name: 'Bắp rang', quantity: 1, amount: 50000 }],
  total: 288000,
  discountCode: 'SALE10',
  discountPercent: 10,
  status: 'Pending',
  bookedAt: `${TODAY}T08:00:00`,
  customerName: 'Nguyễn Khách',
  customerPhone: '0901234567',
  ...overrides,
});

export const bookingSummary = (
  id: number,
  status: BookingSummary['status'],
  showDate = TOMORROW,
): BookingSummary => ({
  id,
  ticketCode: `TC${id}`,
  movieId: 1,
  movieTitle: `Phim vé ${id}`,
  poster: null,
  cinemaName: 'CineX Sài Gòn',
  roomName: 'Phòng 1',
  showDate,
  startTime: '09:00',
  seats: ['A1', 'A2'],
  total: 240000,
  status,
  bookedAt: `${TODAY}T08:00:00`,
});

export const profile: Profile = {
  id: 1,
  fullName: 'Nguyễn Khách',
  email: 'khach@test.local',
  phoneNumber: '0901234567',
  dateOfBirth: '2000-01-01',
  role: 'Customer',
  status: 'Active',
};

export const dashboard: Dashboard = {
  totalCustomers: 120,
  totalStaffAccounts: 5,
  activeMovies: 8,
  upcomingShowtimes: 40,
  revenueThisMonth: 205274000,
  revenueLastMonth: 150000000,
  ticketsThisMonth: 900,
  bookingsThisMonth: 500,
  revenueByMonth: [
    { month: '2026-10', revenue: 100000000, tickets: 400 },
    { month: '2026-11', revenue: 150000000, tickets: 600 },
    { month: '2026-12', revenue: 205274000, tickets: 900 },
  ],
  topMovies: [
    { movieId: 1, title: 'Phim Nổi Bật', poster: '1.jpg', tickets: 500, revenue: 120000000 },
    { movieId: 2, title: 'Phim Thứ Hai', poster: null, tickets: 400, revenue: 85274000 },
  ],
  revenueByCinema: [
    { cinemaId: 1, cinemaName: 'CineX Sài Gòn', revenue: 150000000, tickets: 600 },
    { cinemaId: 2, cinemaName: 'CineX Hà Nội', revenue: 55274000, tickets: 300 },
  ],
};

export const adminUsers: AdminUser[] = [
  {
    id: 4,
    fullName: 'Phạm Quản Trị',
    email: 'admin@test.local',
    phoneNumber: null,
    role: 'Admin',
    status: 'Active',
  },
  {
    id: 1,
    fullName: 'Nguyễn Khách',
    email: 'khach@test.local',
    phoneNumber: '0901',
    role: 'Customer',
    status: 'Active',
  },
  {
    id: 5,
    fullName: 'Khoá Tài Khoản',
    email: 'locked@test.local',
    phoneNumber: null,
    role: 'Staff',
    status: 'Inactive',
  },
];

export const adminMovie = (id: number, title: string, status = 'Active'): AdminMovie => ({
  id,
  title,
  poster: `${id}.jpg`,
  categoryIds: [1],
  category: 'Hành động',
  releaseDate: addDays(TODAY, -id),
  durationMinutes: 120,
  director: 'Đạo diễn',
  actors: 'Diễn viên',
  trailerUrl: null,
  description: 'Mô tả',
  status,
  showtimeCount: id,
  ageRating: 'P',
  language: 'Tiếng Việt',
});

export const cinemas: Cinema[] = [
  {
    id: 1,
    name: 'CineX Sài Gòn',
    location: '72 Lê Thánh Tôn',
    city: 'TP. HCM',
    status: 'Active',
    roomCount: 2,
  },
  {
    id: 2,
    name: 'CineX Hà Nội',
    location: '54 Liễu Giai',
    city: 'Hà Nội',
    status: 'Active',
    roomCount: 0,
  },
];

export const rooms: Room[] = [
  {
    id: 1,
    name: 'Phòng 1',
    cinemaId: 1,
    cinemaName: 'CineX Sài Gòn',
    rowCount: 2,
    seatCount: 5,
    activeSeatCount: 4,
    vipSeatCount: 1,
    isActive: true,
  },
  {
    id: 2,
    name: 'Phòng 2',
    cinemaId: 1,
    cinemaName: 'CineX Sài Gòn',
    rowCount: 1,
    seatCount: 3,
    activeSeatCount: 3,
    vipSeatCount: 0,
    isActive: false,
  },
];

export const roomLayout: RoomLayout = {
  id: 1,
  name: 'Phòng 1',
  cinemaId: 1,
  cinemaName: 'CineX Sài Gòn',
  rows: [
    {
      id: 1,
      name: 'A',
      type: 'Regular',
      seats: [
        { id: 101, name: 'A1', status: 'Available' },
        { id: 102, name: 'A2', status: 'Inactive' },
      ],
    },
    { id: 2, name: 'B', type: 'VIP', seats: [{ id: 201, name: 'B1', status: 'Available' }] },
  ],
};

export const movieOptions: MovieOption[] = [
  { id: 1, title: 'Phim Nổi Bật', durationMinutes: 130, poster: '1.jpg' },
  { id: 2, title: 'Phim Thứ Hai', durationMinutes: 90, poster: null },
];

export const week = (roomId = 1): WeekSchedule => ({
  roomId,
  roomName: 'Phòng 1',
  cinemaName: 'CineX Sài Gòn',
  weekStart: weekStartOf(TODAY),
  showtimes: [
    {
      id: 10,
      movieId: 1,
      movieTitle: 'Phim Nổi Bật',
      poster: '1.jpg',
      roomId,
      roomName: 'Phòng 1',
      date: TOMORROW,
      startTime: '09:00',
      endTime: '11:25',
      bookedSeats: 3,
    },
    {
      id: 11,
      movieId: 2,
      movieTitle: 'Phim Thứ Hai',
      poster: null,
      roomId,
      roomName: 'Phòng 1',
      date: TOMORROW,
      startTime: '14:00',
      endTime: '15:45',
      bookedSeats: 0,
    },
  ],
});

export const discounts: Discount[] = [
  {
    id: 1,
    code: 'SALE10',
    percent: 10,
    startDate: addDays(TODAY, -1),
    endDate: addDays(TODAY, 5),
    state: 'active',
    usageCount: 3,
  },
  {
    id: 2,
    code: 'SOON20',
    percent: 20,
    startDate: addDays(TODAY, 2),
    endDate: addDays(TODAY, 9),
    state: 'upcoming',
    usageCount: 0,
  },
  {
    id: 3,
    code: 'OLD5',
    percent: 5,
    startDate: addDays(TODAY, -9),
    endDate: addDays(TODAY, -2),
    state: 'expired',
    usageCount: 0,
  },
];

export const staffToday: StaffToday = {
  showtimesToday: 3,
  ticketsToday: 12,
  checkedInToday: 4,
  upcoming: [
    {
      id: 10,
      movieTitle: 'Phim Nổi Bật',
      cinemaName: 'CineX Sài Gòn',
      roomName: 'Phòng 1',
      startTime: '23:00',
      endTime: '23:59',
      booked: 5,
      checkedIn: 2,
    },
  ],
};

export const ticketLookup = (overrides: Partial<TicketLookup> = {}): TicketLookup => ({
  booking: bookingDetail(),
  canCheckIn: true,
  reason: null,
  ...overrides,
});

/** Đăng ký phản hồi mặc định cho mọi endpoint đọc dữ liệu, để trang nào cũng render được. */
export function registerDefaultBackend(role?: Role): void {
  const me = role ? users[role] : null;
  fakeApi.on(
    'GET',
    '/api/auth/me',
    () => me ?? problem(401, 'Phiên đăng nhập không còn hợp lệ.', 'unauthorized'),
  );
  fakeApi.on('GET', '/api/health', { status: 'ok' });
  fakeApi.on('GET', '/api/movies/home', home);
  fakeApi.on('GET', '/api/movies', (req) => {
    const tab = req.params.tab;
    const items = tab === 'soon' ? home.comingSoon : home.nowShowing;
    return paged(items, Number(req.params.page ?? 1), 12, items.length);
  });
  fakeApi.on('GET', '/api/categories', categories);
  fakeApi.on('GET', '/api/movies/:id', movieDetail);
  fakeApi.on('GET', '/api/movies/:id/showtimes', showtimeDays);
  fakeApi.on('GET', '/api/movies/:id/reviews', reviews);
  fakeApi.on('GET', '/api/showtimes/:id/seats', seatMap);
  fakeApi.on('DELETE', '/api/showtimes/:id/hold', undefined);
  fakeApi.on(
    'GET',
    '/api/foods',
    foods.filter((f) => f.status === 'Active'),
  );
  fakeApi.on('GET', '/api/discounts/available', [
    { code: 'SALE10', percent: 10, endDate: addDays(TODAY, 5) },
  ]);
  fakeApi.on('GET', '/api/discounts/check', (req) =>
    String(req.params.code).toUpperCase() === 'SALE10'
      ? { code: 'SALE10', percent: 10, endDate: addDays(TODAY, 5) }
      : problem(404, 'Mã giảm giá không tồn tại hoặc đã hết hạn.', 'discount_invalid'),
  );
  fakeApi.on('POST', '/api/bookings/quote', (req) => {
    const body = req.body as { seatIds: number[]; discountCode?: string | null };
    return quoteFor(body.seatIds, body.discountCode);
  });
  fakeApi.on('GET', '/api/bookings/me', [
    bookingSummary(1, 'Pending'),
    bookingSummary(2, 'Confirmed', addDays(TODAY, -3)),
    bookingSummary(3, 'Expired', addDays(TODAY, -10)),
    bookingSummary(4, 'Canceled'),
  ]);
  fakeApi.on('GET', '/api/bookings/:id', bookingDetail());
  fakeApi.on('GET', '/api/users/me', profile);
  fakeApi.on('GET', '/api/reports/dashboard', dashboard);
  fakeApi.on('GET', '/api/admin/users', (req) =>
    paged(adminUsers, Number(req.params.page ?? 1), 10, adminUsers.length),
  );
  fakeApi.on('GET', '/api/admin/movies', (req) =>
    paged(
      [adminMovie(1, 'Phim A'), adminMovie(2, 'Phim B', 'Inactive')],
      Number(req.params.page ?? 1),
      10,
      2,
    ),
  );
  fakeApi.on('GET', '/api/admin/movies/:id', adminMovie(1, 'Phim A'));
  fakeApi.on('GET', '/api/manage/cinemas', cinemas);
  fakeApi.on('GET', '/api/manage/cinemas/:id/rooms', (_req, m) => (m[1] === '1' ? rooms : []));
  fakeApi.on('GET', '/api/manage/rooms', rooms);
  fakeApi.on('GET', '/api/manage/rooms/:id/layout', roomLayout);
  fakeApi.on('GET', '/api/manage/rooms/:id/showtimes', (_req, m) => week(Number(m[1])));
  fakeApi.on('GET', '/api/manage/movie-options', movieOptions);
  fakeApi.on('GET', '/api/manage/foods', foods);
  fakeApi.on('GET', '/api/manage/discounts', discounts);
  fakeApi.on('GET', '/api/staff/today', staffToday);
  fakeApi.on('GET', '/api/staff/tickets/:code', ticketLookup());
}
