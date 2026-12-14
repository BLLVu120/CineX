import { z } from 'zod';
import { ALL_ROLES } from '@/models/roles';
import { emailRule, fullNameRule, passwordRule } from '@/pages/auth/schemas';
export const createUserSchema = z.object({
  fullName: fullNameRule,
  email: emailRule,
  phoneNumber: z
    .string()
    .trim()
    .refine((v) => !v || /^0\d{9,10}$/.test(v), 'Số điện thoại bắt đầu bằng 0, gồm 10-11 chữ số'),
  password: passwordRule,
  role: z.enum(ALL_ROLES as [string, ...string[]]),
  isActive: z.boolean(),
});
export type CreateUserValues = z.infer<typeof createUserSchema>;
