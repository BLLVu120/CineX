import type { AuthResponse, AuthUser, LoginRequest, RegisterRequest } from '@/models/types';
import { apiClient } from './apiClient';
import { endpoints } from './endpoints';

export const authApi = {
  async login(body: LoginRequest): Promise<AuthResponse> {
    return (await apiClient.post<AuthResponse>(endpoints.auth.login, body, { skipAuth: true }))
      .data;
  },
  async register(body: RegisterRequest): Promise<AuthResponse> {
    return (await apiClient.post<AuthResponse>(endpoints.auth.register, body, { skipAuth: true }))
      .data;
  },
  async me(): Promise<AuthUser> {
    return (await apiClient.get<AuthUser>(endpoints.auth.me)).data;
  },
};
