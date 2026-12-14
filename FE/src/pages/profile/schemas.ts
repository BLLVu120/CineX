import { z } from 'zod';
import { emailRule, fullNameRule, passwordRule, phoneRule } from '@/pages/auth/schemas';
import { today } from '@/utils/date';

export const profileSchema = z.object({
  fullName: fullNameRule,
  email: emailRule,
  phoneNumber: phoneRule,
  dateOfBirth: z.string().refine((d) => !d || d < today(), 'Ngày sinh không hợp lệ'),
});
export type ProfileValues = z.infer<typeof profileSchema>;

export const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Nhập mật khẩu'),
    newPassword: passwordRule,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu nhập lại không khớp',
  });
export type PasswordValues = z.infer<typeof passwordSchema>;
