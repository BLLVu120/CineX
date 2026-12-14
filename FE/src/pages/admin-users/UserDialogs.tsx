import { ROLE_LABELS } from '@/models/roles';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Select } from '@/components/ui/Select';
import { ALL_ROLES, ROLES, type Role } from '@/models/roles';
import { adminApi } from '@/services/adminApi';
import { queryKeys } from '@/services/queryKeys';
import { applyFieldErrors, errorMessage } from '@/services/apiError';
import { createUserSchema, type CreateUserValues } from './schemas';

export function CreateUserDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const form = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phoneNumber: '',
      password: '',
      role: ROLES.staff,
      isActive: true,
    },
  });
  const e = form.formState.errors;

  useEffect(() => {
    if (open) form.reset();
  }, [open, form]);

  const create = useMutation({
    mutationFn: (v: CreateUserValues) =>
      adminApi.createUser({ ...v, role: v.role as Role, phoneNumber: v.phoneNumber || null }),
    onSuccess: (res) => {
      toast.success(
        res.emailSent ? 'Đã tạo tài khoản.' : 'Đã tạo tài khoản (chưa gửi được email thông báo).',
      );
      qc.invalidateQueries({ queryKey: queryKeys.allAdminUsers });
      onClose();
    },
    onError: (err) => {
      if (
        !applyFieldErrors(err, form.setError, [
          'fullName',
          'email',
          'phoneNumber',
          'password',
          'role',
        ])
      )
        toast.error(errorMessage(err));
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Thêm người dùng"
      description="Thông tin đăng nhập sẽ được gửi qua email."
      locked={create.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={create.isPending}>
            Hủy
          </Button>
          <Button type="submit" form="create-user" loading={create.isPending}>
            Tạo mới
          </Button>
        </>
      }
    >
      <form
        id="create-user"
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={form.handleSubmit((v) => create.mutate(v))}
        noValidate
      >
        <FormField
          label="Họ và tên"
          htmlFor="cu-fullName"
          error={e.fullName?.message}
          required
          className="sm:col-span-2"
        >
          <Input id="cu-fullName" invalid={!!e.fullName} {...form.register('fullName')} />
        </FormField>
        <FormField label="Email" htmlFor="cu-email" error={e.email?.message} required>
          <Input id="cu-email" type="email" invalid={!!e.email} {...form.register('email')} />
        </FormField>
        <FormField label="Số điện thoại" htmlFor="cu-phone" error={e.phoneNumber?.message}>
          <Input
            id="cu-phone"
            type="tel"
            invalid={!!e.phoneNumber}
            {...form.register('phoneNumber')}
          />
        </FormField>
        <FormField label="Mật khẩu" htmlFor="cu-password" error={e.password?.message} required>
          <PasswordInput
            id="cu-password"
            autoComplete="new-password"
            invalid={!!e.password}
            {...form.register('password')}
          />
        </FormField>
        <FormField label="Vai trò" htmlFor="cu-role" error={e.role?.message} required>
          <Select id="cu-role" {...form.register('role')}>
            {ALL_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </FormField>
      </form>
    </Dialog>
  );
}
