import type { StaffToday, TicketLookup } from '@/models/types';
import { apiClient } from './apiClient';
import { endpoints } from './endpoints';

export const staffApi = {
  async today(): Promise<StaffToday> {
    return (await apiClient.get<StaffToday>(endpoints.staff.today)).data;
  },
  async lookup(code: string): Promise<TicketLookup> {
    return (await apiClient.get<TicketLookup>(endpoints.staff.ticket(code))).data;
  },
  async checkIn(code: string): Promise<TicketLookup> {
    return (await apiClient.post<TicketLookup>(endpoints.staff.checkIn(code))).data;
  },
};
