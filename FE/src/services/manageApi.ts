import type {
  Cinema,
  CreateCinemaRequest,
  CreateRoomRequest,
  CreateShowtimeRequest,
  CreateShowtimesResult,
  Discount,
  DiscountUpsertRequest,
  Food,
  FoodUpsertRequest,
  LayoutSeat,
  MovieOption,
  Room,
  RoomLayout,
  SeatStatus,
  Showtime,
  UpdateShowtimeRequest,
  WeekSchedule,
} from '@/models/types';
import { apiClient, toFormData } from './apiClient';
import { endpoints } from './endpoints';

const m = endpoints.manage;

export const manageApi = {
  async cinemas(): Promise<Cinema[]> {
    return (await apiClient.get<Cinema[]>(m.cinemas)).data;
  },
  async createCinema(body: CreateCinemaRequest): Promise<Cinema> {
    return (await apiClient.post<Cinema>(m.cinemas, body)).data;
  },
  async deleteCinema(cinemaId: number): Promise<void> {
    await apiClient.delete(m.cinema(cinemaId));
  },
  async deleteRoom(roomId: number): Promise<void> {
    await apiClient.delete(m.room(roomId));
  },
  async cinemaRooms(cinemaId: number): Promise<Room[]> {
    return (await apiClient.get<Room[]>(m.cinemaRooms(cinemaId))).data;
  },
  async rooms(): Promise<Room[]> {
    return (await apiClient.get<Room[]>(m.rooms)).data;
  },
  async createRoom(body: CreateRoomRequest): Promise<RoomLayout> {
    return (await apiClient.post<RoomLayout>(m.rooms, body)).data;
  },
  async roomLayout(roomId: number): Promise<RoomLayout> {
    return (await apiClient.get<RoomLayout>(m.roomLayout(roomId))).data;
  },
  async setRoomStatus(roomId: number, isActive: boolean): Promise<Room> {
    return (await apiClient.put<Room>(m.roomStatus(roomId), { isActive })).data;
  },
  async addSeat(rowId: number): Promise<LayoutSeat> {
    return (await apiClient.post<LayoutSeat>(m.rowSeats(rowId))).data;
  },
  async setSeatStatus(seatId: number, status: SeatStatus): Promise<LayoutSeat> {
    return (await apiClient.put<LayoutSeat>(m.seatStatus(seatId), { status })).data;
  },

  async movieOptions(): Promise<MovieOption[]> {
    return (await apiClient.get<MovieOption[]>(m.movieOptions)).data;
  },
  async roomWeek(roomId: number, weekStart: string): Promise<WeekSchedule> {
    return (await apiClient.get<WeekSchedule>(m.roomShowtimes(roomId), { params: { weekStart } }))
      .data;
  },
  async createShowtimes(body: CreateShowtimeRequest): Promise<CreateShowtimesResult> {
    return (await apiClient.post<CreateShowtimesResult>(m.showtimes, body)).data;
  },
  async updateShowtime(id: number, body: UpdateShowtimeRequest): Promise<Showtime> {
    return (await apiClient.put<Showtime>(m.showtime(id), body)).data;
  },
  async deleteShowtime(id: number): Promise<void> {
    await apiClient.delete(m.showtime(id));
  },

  async foods(): Promise<Food[]> {
    return (await apiClient.get<Food[]>(m.foods)).data;
  },
  async createFood(body: FoodUpsertRequest, image: File | null): Promise<Food> {
    return (await apiClient.post<Food>(m.foods, toFormData(body, { field: 'image', value: image })))
      .data;
  },
  async updateFood(id: number, body: FoodUpsertRequest, image: File | null): Promise<Food> {
    return (
      await apiClient.put<Food>(m.food(id), toFormData(body, { field: 'image', value: image }))
    ).data;
  },
  async deleteFood(id: number): Promise<void> {
    await apiClient.delete(m.food(id));
  },

  async discounts(): Promise<Discount[]> {
    return (await apiClient.get<Discount[]>(m.discounts)).data;
  },
  async createDiscount(body: DiscountUpsertRequest): Promise<Discount> {
    return (await apiClient.post<Discount>(m.discounts, body)).data;
  },
  async updateDiscount(id: number, body: DiscountUpsertRequest): Promise<Discount> {
    return (await apiClient.put<Discount>(m.discount(id), body)).data;
  },
  async deleteDiscount(id: number): Promise<void> {
    await apiClient.delete(m.discount(id));
  },
};
