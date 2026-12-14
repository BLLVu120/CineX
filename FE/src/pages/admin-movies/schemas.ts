import { z } from 'zod';
import { AGE_RATINGS } from '@/models/ageRatings';
/** Số thể loại tối đa của một phim (khớp MaxLength ở MovieUpsertRequest của BE). */
export const MAX_CATEGORIES = 5;

export const movieSchema = z.object({
  title: z.string().trim().min(1, 'Nhập tên phim').max(255),
  description: z.string().max(4000),
  categoryIds: z
    .array(z.number())
    .min(1, 'Chọn ít nhất một thể loại')
    .max(MAX_CATEGORIES, `Chọn tối đa ${MAX_CATEGORIES} thể loại`),
  releaseDate: z.string().min(1, 'Chọn ngày khởi chiếu'),
  durationMinutes: z.coerce
    .number<string>()
    .int('Thời lượng từ 1 đến 600 phút')
    .min(1, 'Thời lượng từ 1 đến 600 phút')
    .max(600, 'Thời lượng từ 1 đến 600 phút'),
  trailerUrl: z
    .string()
    .trim()
    .max(255)
    .refine((s) => !s || /^https?:\/\//i.test(s), 'Link trailer không hợp lệ'),
  director: z.string().max(255),
  actors: z.string().max(255),
  ageRating: z.union([z.enum(AGE_RATINGS), z.literal('')]),
  language: z.string().trim().max(100),
  status: z.enum(['Active', 'Inactive']),
});
export type MovieFormValues = z.input<typeof movieSchema>;
export type MovieFormOutput = z.output<typeof movieSchema>;
