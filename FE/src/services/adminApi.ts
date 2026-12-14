import type {
  AdminMovie,
  AdminMovieQuery,
  AdminUser,
  AdminUserQuery,
  CreateUserRequest,
  CreateUserResult,
  MovieStatus,
  MovieUpsertRequest,
  PagedResult,
  UpdateUserRequest,
} from '@/models/types';
import { apiClient, cleanParams, toFormData } from './apiClient';
import { endpoints } from './endpoints';

export const adminApi = {
  async users(query: AdminUserQuery): Promise<PagedResult<AdminUser>> {
    return (
      await apiClient.get<PagedResult<AdminUser>>(endpoints.admin.users, {
        params: cleanParams(query),
      })
    ).data;
  },
  async createUser(body: CreateUserRequest): Promise<CreateUserResult> {
    return (await apiClient.post<CreateUserResult>(endpoints.admin.users, body)).data;
  },
  async updateUser(id: number, body: UpdateUserRequest): Promise<AdminUser> {
    return (await apiClient.put<AdminUser>(endpoints.admin.user(id), body)).data;
  },
  async deleteUser(id: number): Promise<void> {
    await apiClient.delete(endpoints.admin.user(id));
  },

  async movies(query: AdminMovieQuery): Promise<PagedResult<AdminMovie>> {
    return (
      await apiClient.get<PagedResult<AdminMovie>>(endpoints.admin.movies, {
        params: cleanParams(query),
      })
    ).data;
  },
  async movie(id: number): Promise<AdminMovie> {
    return (await apiClient.get<AdminMovie>(endpoints.admin.movie(id))).data;
  },
  async createMovie(body: MovieUpsertRequest, poster: File | null): Promise<AdminMovie> {
    const form = toFormData(body, { field: 'poster', value: poster });
    return (await apiClient.post<AdminMovie>(endpoints.admin.movies, form)).data;
  },
  async updateMovie(
    id: number,
    body: MovieUpsertRequest,
    poster: File | null,
  ): Promise<AdminMovie> {
    const form = toFormData(body, { field: 'poster', value: poster });
    return (await apiClient.put<AdminMovie>(endpoints.admin.movie(id), form)).data;
  },
  async setMovieStatus(id: number, status: MovieStatus): Promise<AdminMovie> {
    return (await apiClient.patch<AdminMovie>(endpoints.admin.movieStatus(id), { status })).data;
  },
};
