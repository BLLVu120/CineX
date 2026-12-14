import { z } from 'zod';

export const foodSchema = z
  .object({
    name: z.string().trim().min(2, 'Tên món dài 2-100 ký tự').max(100, 'Tên món dài 2-100 ký tự'),
    price: z.coerce
      .number<string>()
      .int('Giá từ 1.000đ đến 10.000.000đ')
      .min(1000, 'Giá từ 1.000đ đến 10.000.000đ')
      .max(10_000_000, 'Giá từ 1.000đ đến 10.000.000đ'),
    stock: z.coerce
      .number<string>()
      .int('Tồn kho từ 0 đến 100.000')
      .min(0, 'Tồn kho từ 0 đến 100.000')
      .max(100_000, 'Tồn kho từ 0 đến 100.000'),
    status: z.enum(['Active', 'Inactive']),
  })
  .refine((v) => v.status !== 'Active' || v.stock >= 1, {
    path: ['status'],
    message: 'Món đã hết hàng, hãy nhập tồn kho trước khi mở bán.',
  });
export type FoodFormValues = z.input<typeof foodSchema>;
export type FoodFormOutput = z.output<typeof foodSchema>;
