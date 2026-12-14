import type {
  Category,
  CreateReviewRequest,
  HomeData,
  MovieCard,
  MovieDetail,
  MovieQuery,
  PagedResult,
  Review,
  ReviewList,
  ShowtimeDay,
} from '@/models/types';
import { apiClient, cleanParams } from './apiClient';
import { endpoints } from './endpoints';

export const moviesApi = {
  async home(): Promise<HomeData> {
    return (await apiClient.get<HomeData>(endpoints.movies.home)).data;
  },
  async list(query: MovieQuery): Promise<PagedResult<MovieCard>> {
    return (
      await apiClient.get<PagedResult<MovieCard>>(endpoints.movies.list, {
        params: cleanParams(query),
      })
    ).data;
  },
  async categories(): Promise<Category[]> {
    return (await apiClient.get<Category[]>(endpoints.movies.categories)).data;
  },
  async detail(id: number): Promise<MovieDetail> {
    return (await apiClient.get<MovieDetail>(endpoints.movies.detail(id))).data;
  },
  async showtimes(id: number): Promise<ShowtimeDay[]> {
    return (await apiClient.get<ShowtimeDay[]>(endpoints.movies.showtimes(id))).data;
  },
  async reviews(id: number): Promise<ReviewList> {
    return (await apiClient.get<ReviewList>(endpoints.movies.reviews(id))).data;
  },
  async createReview(id: number, body: CreateReviewRequest): Promise<Review> {
    return (await apiClient.post<Review>(endpoints.movies.reviews(id), body)).data;
  },
};
