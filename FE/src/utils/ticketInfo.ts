import type { BookingDetail } from '@/models/types';

/** Thông tin suất chiếu in trên vé. */
export interface TicketInfo {
  movieTitle: string | null;
  poster: string | null;
  cinemaName: string | null;
  roomName: string | null;
  date: string | null;
  startTime: string | null;
  endTime: string | null;
}

/** Thông tin suất chiếu in trên vé, lấy từ chi tiết đơn. */
export function ticketInfoOf(detail: BookingDetail): TicketInfo {
  return {
    movieTitle: detail.movieTitle,
    poster: detail.poster,
    cinemaName: detail.cinemaName,
    roomName: detail.roomName,
    date: detail.showDate,
    startTime: detail.startTime,
    endTime: detail.endTime,
  };
}
