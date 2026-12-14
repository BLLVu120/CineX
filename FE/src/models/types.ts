/** Kiểu dữ liệu khớp DTO của CineX.API (JSON camelCase; ngày "yyyy-MM-dd", giờ "HH:mm"). */
import type { Role } from './roles';

export type IsoDate = string;
export type IsoTime = string;
export type IsoDateTime = string;

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

// ---- Auth / users ---------------------------------------------------------------------------
export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  accessToken: string;
  expiresAt: IsoDateTime;
  user: AuthUser;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  password: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  dateOfBirth: IsoDate | null;
}

export interface Profile {
  id: number;
  fullName: string | null;
  email: string;
  phoneNumber: string | null;
  dateOfBirth: IsoDate | null;
  role: Role;
  status: string | null;
}

export interface UpdateProfileRequest {
  fullName: string;
  email: string;
  phoneNumber: string;
  dateOfBirth: IsoDate | null;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface AdminUser {
  id: number;
  fullName: string | null;
  email: string;
  phoneNumber: string | null;
  role: Role;
  status: string | null;
}

export interface AdminUserQuery {
  search?: string;
  role?: string;
  status?: string;
  /** Sắp xếp theo họ tên. */
  sort?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface CreateUserRequest {
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  password: string;
  role: Role;
  isActive: boolean;
}

export interface UpdateUserRequest {
  role: Role;
  isActive: boolean;
}

export interface CreateUserResult {
  user: AdminUser;
  emailSent: boolean;
}

// ---- Movies ---------------------------------------------------------------------------------
export interface Category {
  id: number;
  name: string;
}

export interface MovieCard {
  id: number;
  title: string;
  poster: string | null;
  category: string | null;
  durationMinutes: number | null;
  releaseDate: IsoDate | null;
  averageRating: number;
  reviewCount: number;
  ageRating: string | null;
}

export interface FeaturedMovie {
  id: number;
  title: string;
  poster: string | null;
  category: string | null;
  durationMinutes: number | null;
  releaseDate: IsoDate | null;
  averageRating: number;
  description: string | null;
  director: string | null;
  trailerEmbedUrl: string | null;
  ageRating: string | null;
}

export interface HomeData {
  featured: FeaturedMovie[];
  nowShowing: MovieCard[];
  comingSoon: MovieCard[];
}

export type MovieTab = 'now' | 'soon';

export interface MovieQuery {
  search?: string;
  categoryId?: number;
  tab?: MovieTab;
  page?: number;
  pageSize?: number;
}

export interface MovieDetail {
  id: number;
  title: string;
  description: string | null;
  poster: string | null;
  /** Các thể loại (thể loại chính đứng đầu); `category` là tên ghép sẵn để hiển thị. */
  categoryIds: number[];
  category: string | null;
  releaseDate: IsoDate | null;
  durationMinutes: number | null;
  director: string | null;
  actors: string | null;
  trailerUrl: string | null;
  trailerEmbedUrl: string | null;
  averageRating: number;
  reviewCount: number;
  isNowShowing: boolean;
  ageRating: string | null;
  language: string | null;
}

export interface Review {
  id: number;
  fullName: string | null;
  rating: number;
  comment: string | null;
  createdAt: IsoDateTime | null;
}

export interface ReviewList {
  items: Review[];
  averageRating: number;
  count: number;
  canReview: boolean;
  cannotReviewReason: string | null;
}

export interface CreateReviewRequest {
  rating: number;
  comment: string;
}

export interface ShowtimeSlot {
  id: number;
  startTime: IsoTime;
  endTime: IsoTime;
  roomName: string | null;
  availableSeats: number;
}

export interface CinemaShowtimes {
  cinemaId: number;
  cinemaName: string | null;
  location: string | null;
  city: string | null;
  showtimes: ShowtimeSlot[];
}

export interface ShowtimeDay {
  date: IsoDate;
  cinemas: CinemaShowtimes[];
}

export type MovieStatus = 'Active' | 'Inactive';

export interface AdminMovie {
  id: number;
  title: string;
  poster: string | null;
  /** Các thể loại (thể loại chính đứng đầu); `category` là tên ghép sẵn để hiển thị. */
  categoryIds: number[];
  category: string | null;
  releaseDate: IsoDate | null;
  durationMinutes: number | null;
  director: string | null;
  actors: string | null;
  trailerUrl: string | null;
  description: string | null;
  status: string | null;
  showtimeCount: number;
  ageRating: string | null;
  language: string | null;
}

export interface AdminMovieQuery {
  search?: string;
  categoryId?: number;
  status?: string;
  /** Cột sắp xếp: tên phim (mặc định) hoặc ngày khởi chiếu. */
  sortBy?: 'title' | 'release';
  sort?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface MovieUpsertRequest {
  title: string;
  description?: string | null;
  /** Ít nhất một, tối đa 5; thể loại đầu tiên là thể loại chính. */
  categoryIds: number[];
  releaseDate?: IsoDate | null;
  durationMinutes: number;
  trailerUrl?: string | null;
  actors?: string | null;
  director?: string | null;
  ageRating?: string | null;
  language?: string | null;
  status: MovieStatus;
}

// ---- Booking --------------------------------------------------------------------------------
export interface ShowtimeSummary {
  id: number;
  movieId: number | null;
  movieTitle: string | null;
  poster: string | null;
  durationMinutes: number | null;
  cinemaName: string | null;
  cinemaLocation: string | null;
  roomName: string | null;
  date: IsoDate;
  startTime: IsoTime;
  endTime: IsoTime;
}

export type SeatState = 'available' | 'booked' | 'unavailable';

export interface SeatMapSeat {
  id: number;
  name: string | null;
  state: SeatState;
}

export interface SeatMapRow {
  name: string | null;
  type: string | null;
  price: number;
  seats: SeatMapSeat[];
}

export interface SeatMap {
  showtime: ShowtimeSummary;
  rows: SeatMapRow[];
  maxSeatsPerBooking: number;
}

export interface Food {
  id: number;
  name: string | null;
  price: number;
  image: string | null;
  stock: number | null;
  status: string | null;
}

export interface CheckoutItem {
  foodId: number;
  quantity: number;
}

export interface CheckoutRequest {
  showtimeId: number;
  seatIds: number[];
  items: CheckoutItem[];
  discountCode?: string | null;
}

export interface Quote {
  seats: { id: number; name: string | null; type: string | null; price: number }[];
  items: {
    foodId: number;
    name: string | null;
    quantity: number;
    unitPrice: number;
    amount: number;
  }[];
  seatsTotal: number;
  foodTotal: number;
  subtotal: number;
  discountCode: string | null;
  discountPercent: number;
  discountAmount: number;
  total: number;
}

export interface CheckoutResponse {
  orderId: string;
  paymentUrl: string;
  expiresAt: IsoDateTime;
  quote: Quote;
}

export interface PaymentResult {
  success: boolean;
  message: string;
  bookingId: number | null;
  ticketCode: string | null;
}

export interface DiscountCheck {
  code: string;
  percent: number;
  endDate: IsoDate | null;
}

export type BookingStatus = 'Pending' | 'Confirmed' | 'Expired' | 'Canceled' | 'Cancelled';

export interface BookingSummary {
  id: number;
  ticketCode: string | null;
  movieId: number | null;
  movieTitle: string | null;
  poster: string | null;
  cinemaName: string | null;
  roomName: string | null;
  showDate: IsoDate | null;
  startTime: IsoTime | null;
  seats: (string | null)[];
  total: number | null;
  status: BookingStatus;
  bookedAt: IsoDateTime | null;
}

export interface BookingDetail {
  id: number;
  ticketCode: string | null;
  movieId: number | null;
  movieTitle: string | null;
  poster: string | null;
  cinemaName: string | null;
  cinemaLocation: string | null;
  roomName: string | null;
  showDate: IsoDate | null;
  startTime: IsoTime | null;
  endTime: IsoTime | null;
  seats: { name: string | null; type: string | null; price: number | null }[];
  items: { name: string | null; quantity: number | null; amount: number | null }[];
  total: number | null;
  discountCode: string | null;
  discountPercent: number | null;
  status: BookingStatus;
  bookedAt: IsoDateTime | null;
  customerName: string | null;
  customerPhone: string | null;
}

// ---- Facilities / showtimes -----------------------------------------------------------------
export interface Cinema {
  id: number;
  name: string | null;
  location: string | null;
  city: string | null;
  status: string | null;
  roomCount: number;
}

export interface CreateCinemaRequest {
  name: string;
  location: string;
  city: string;
}

export interface Room {
  id: number;
  name: string | null;
  cinemaId: number | null;
  cinemaName: string | null;
  rowCount: number;
  seatCount: number;
  activeSeatCount: number;
  vipSeatCount: number;
  /** Phòng tạm ngưng thì không xếp suất mới, khách không thấy suất của phòng. */
  isActive: boolean;
}

export type RowType = 'Regular' | 'VIP';

export interface RowSpec {
  name: string;
  type: RowType;
  seatCount: number;
}

export interface CreateRoomRequest {
  cinemaId: number;
  name: string;
  rows: RowSpec[];
  isActive: boolean;
}

export type SeatStatus = 'Available' | 'Inactive';

export interface LayoutSeat {
  id: number;
  name: string | null;
  status: string | null;
}

export interface LayoutRow {
  id: number;
  name: string | null;
  type: string | null;
  seats: LayoutSeat[];
}

export interface RoomLayout {
  id: number;
  name: string | null;
  cinemaId: number | null;
  cinemaName: string | null;
  rows: LayoutRow[];
}

export interface Showtime {
  id: number;
  movieId: number | null;
  movieTitle: string | null;
  poster: string | null;
  roomId: number | null;
  roomName: string | null;
  date: IsoDate;
  startTime: IsoTime;
  endTime: IsoTime;
  bookedSeats: number;
}

export interface WeekSchedule {
  roomId: number;
  roomName: string | null;
  cinemaName: string | null;
  weekStart: IsoDate;
  showtimes: Showtime[];
}

export interface MovieOption {
  id: number;
  title: string;
  durationMinutes: number;
  poster: string | null;
}

export interface CreateShowtimeRequest {
  roomId: number;
  movieId: number | null;
  date: IsoDate | null;
  startTime: IsoTime | null;
  autoFill: boolean;
}

export interface UpdateShowtimeRequest {
  movieId: number | null;
  date: IsoDate | null;
  startTime: IsoTime | null;
}

export interface CreateShowtimesResult {
  created: number;
  skipped: number;
  showtimes: Showtime[];
}

// ---- Catalog --------------------------------------------------------------------------------
export interface FoodUpsertRequest {
  name: string;
  price: number;
  stock: number;
  status: 'Active' | 'Inactive';
}

export type DiscountState = 'active' | 'upcoming' | 'expired';

export interface Discount {
  id: number;
  code: string | null;
  percent: number;
  startDate: IsoDate | null;
  endDate: IsoDate | null;
  state: DiscountState;
  usageCount: number;
}

export interface DiscountUpsertRequest {
  code: string;
  percent: number;
  startDate: IsoDate | null;
  endDate: IsoDate | null;
}

// ---- Staff / reports ------------------------------------------------------------------------
export interface TicketLookup {
  booking: BookingDetail;
  canCheckIn: boolean;
  reason: string | null;
}

export interface TodayShowtime {
  id: number;
  movieTitle: string | null;
  cinemaName: string | null;
  roomName: string | null;
  startTime: IsoTime;
  endTime: IsoTime;
  booked: number;
  checkedIn: number;
}

export interface StaffToday {
  showtimesToday: number;
  ticketsToday: number;
  checkedInToday: number;
  upcoming: TodayShowtime[];
}

export interface Dashboard {
  totalCustomers: number;
  totalStaffAccounts: number;
  activeMovies: number;
  upcomingShowtimes: number;
  revenueThisMonth: number;
  revenueLastMonth: number;
  ticketsThisMonth: number;
  bookingsThisMonth: number;
  revenueByMonth: { month: string; revenue: number; tickets: number }[];
  topMovies: {
    movieId: number | null;
    title: string | null;
    poster: string | null;
    tickets: number;
    revenue: number;
  }[];
  revenueByCinema: {
    cinemaId: number | null;
    cinemaName: string | null;
    revenue: number;
    tickets: number;
  }[];
}
