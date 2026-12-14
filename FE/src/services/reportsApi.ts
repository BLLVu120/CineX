import type { Dashboard } from '@/models/types';
import { apiClient } from './apiClient';
import { endpoints } from './endpoints';

export const reportsApi = {
  async dashboard(months = 6): Promise<Dashboard> {
    return (await apiClient.get<Dashboard>(endpoints.reports.dashboard, { params: { months } }))
      .data;
  },
};
