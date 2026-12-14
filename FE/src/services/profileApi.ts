import type { ChangePasswordRequest, Profile, UpdateProfileRequest } from '@/models/types';
import { apiClient } from './apiClient';
import { endpoints } from './endpoints';

export const profileApi = {
  async get(): Promise<Profile> {
    return (await apiClient.get<Profile>(endpoints.profile.me)).data;
  },
  async update(body: UpdateProfileRequest): Promise<Profile> {
    return (await apiClient.put<Profile>(endpoints.profile.me, body)).data;
  },
  async changePassword(body: ChangePasswordRequest): Promise<void> {
    await apiClient.put(endpoints.profile.password, body);
  },
};
