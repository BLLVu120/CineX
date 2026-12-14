import type { CheckoutResponse, ShowtimeSummary } from '@/models/types';

/**
 * Đơn đang chờ thanh toán, lưu trong sessionStorage trước khi chuyển sang VNPay.
 * Khi thanh toán thất bại BE không trả thông tin đơn, trang kết quả đọc lại từ đây để hiện vé.
 */
export interface PendingOrder {
  orderId: string;
  showtime: ShowtimeSummary;
  seats: string[];
  items: { name: string | null; quantity: number }[];
  total: number;
}

const KEY = 'cinex.pendingOrder';

export function savePendingOrder(showtime: ShowtimeSummary, res: CheckoutResponse): void {
  const order: PendingOrder = {
    orderId: res.orderId,
    showtime,
    seats: res.quote.seats.map((s) => s.name ?? ''),
    items: res.quote.items.map((i) => ({ name: i.name, quantity: i.quantity })),
    total: res.quote.total,
  };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(order));
  } catch {
    // Trình duyệt chặn storage: trang kết quả chỉ không hiện được thông tin vé.
  }
}

/** Đơn đã lưu, nếu đúng mã đơn VNPay trả về. */
export function loadPendingOrder(orderId: string | null): PendingOrder | null {
  if (!orderId) return null;
  try {
    const order = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as PendingOrder | null;
    return order?.orderId === orderId ? order : null;
  } catch {
    return null;
  }
}

export function clearPendingOrder(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // bỏ qua
  }
}
