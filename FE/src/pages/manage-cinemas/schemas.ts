import { z } from 'zod';

export const cinemaSchema = z.object({
  name: z.string().trim().min(2, 'Bắt buộc').max(100, 'Tối đa 100 ký tự'),
  location: z.string().trim().min(1, 'Bắt buộc').max(255, 'Tối đa 255 ký tự'),
  city: z.string().trim().min(1, 'Bắt buộc').max(100, 'Tối đa 100 ký tự'),
});
export type CinemaFormValues = z.infer<typeof cinemaSchema>;
