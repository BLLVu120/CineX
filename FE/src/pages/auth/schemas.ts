import { z } from 'zod';
import { today } from '@/utils/date';

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Nhập email').email('Email không hợp lệ'),
  password: z.string().min(1, 'Nhập mật khẩu'),
  remember: z.boolean(),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const passwordRule = z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự').max(100);
export const emailRule = z.string().trim().email('Email không hợp lệ').max(100);
export const phoneRule = z
  .string()
  .trim()
  .regex(/^0\d{9,10}$/, 'Số điện thoại bắt đầu bằng 0, gồm 10-11 chữ số');
export const fullNameRule = z.string().trim().min(2, 'Nhập họ và tên').max(100);

export const registerSchema = z
  .object({
    fullName: fullNameRule,
    email: emailRule,
    phoneNumber: phoneRule,
    dateOfBirth: z
      .string()
      .min(1, 'Chọn ngày sinh')
      .refine((d) => d < today(), 'Ngày sinh không hợp lệ'),
    password: passwordRule,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu nhập lại không khớp',
  });
export type RegisterValues = z.infer<typeof registerSchema>;
