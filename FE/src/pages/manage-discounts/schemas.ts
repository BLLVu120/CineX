import { z } from 'zod';

export const discountSchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]{3,30}$/, 'Mã gồm 3-30 chữ, số, "-" hoặc "_"'),
    percent: z.coerce
      .number<string>()
      .int('Phần trăm từ 1 đến 100')
      .min(1, 'Phần trăm từ 1 đến 100')
      .max(100, 'Phần trăm từ 1 đến 100'),
    startDate: z.string().min(1, 'Chọn ngày bắt đầu và kết thúc'),
    endDate: z.string().min(1, 'Chọn ngày bắt đầu và kết thúc'),
  })
  .refine((v) => v.endDate >= v.startDate, {
    path: ['endDate'],
    message: 'Ngày kết thúc phải sau ngày bắt đầu',
  });
export type DiscountFormValues = z.input<typeof discountSchema>;
export type DiscountFormOutput = z.output<typeof discountSchema>;
