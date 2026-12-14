import type {
  BookingDetail,
  BookingSummary,
  CheckoutRequest,
  CheckoutResponse,
  DiscountCheck,
  Food,
  PaymentResult,
  Quote,
  SeatMap,
} from '@/models/types';
import { apiClient } from './apiClient';
import { endpoints } from './endpoints';

export const bookingsApi = {
  async seatMap(showtimeId: number): Promise<SeatMap> {
    return (await apiClient.get<SeatMap>(endpoints.booking.seatMap(showtimeId))).data;
  },
  /** Nhả ghế mình đang giữ ở suất chiếu (đơn chưa thanh toán bị bỏ dở). */
  async releaseHold(showtimeId: number): Promise<void> {
    await apiClient.delete(endpoints.booking.hold(showtimeId));
  },
  async foods(): Promise<Food[]> {
    return (await apiClient.get<Food[]>(endpoints.booking.foods)).data;
  },
  /** Các mã khách dùng được hôm nay (giảm nhiều nhất đứng đầu). */
  async availableDiscounts(): Promise<DiscountCheck[]> {
    return (await apiClient.get<DiscountCheck[]>(endpoints.booking.availableDiscounts)).data;
  },
  async checkDiscount(code: string): Promise<DiscountCheck> {
    return (
      await apiClient.get<DiscountCheck>(endpoints.booking.checkDiscount, { params: { code } })
    ).data;
  },
  async quote(body: CheckoutRequest): Promise<Quote> {
    return (await apiClient.post<Quote>(endpoints.booking.quote, body)).data;
  },
  async checkout(body: CheckoutRequest): Promise<CheckoutResponse> {
    return (await apiClient.post<CheckoutResponse>(endpoints.booking.checkout, body)).data;
  },
  /** Chuyển nguyên query `vnp_*` mà VNPay gắn vào ReturnUrl cho BE kiểm tra chữ ký. */
  async paymentResult(search: string): Promise<PaymentResult> {
    const query = search.startsWith('?') ? search : `?${search}`;
    return (await apiClient.get<PaymentResult>(`${endpoints.booking.paymentResult}${query}`)).data;
  },
  async mine(): Promise<BookingSummary[]> {
    return (await apiClient.get<BookingSummary[]>(endpoints.booking.mine)).data;
  },
  async detail(id: number): Promise<BookingDetail> {
    return (await apiClient.get<BookingDetail>(endpoints.booking.detail(id))).data;
  },
};
