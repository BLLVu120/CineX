import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Mail, Phone } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyFieldErrors, errorMessage } from '@/services/apiError';
import { today } from '@/utils/date';
import { safeRedirect } from '@/utils/safePath';
import { registerSchema, type RegisterValues } from './schemas';

export default function RegisterPage() {
  useDocumentTitle('Đăng ký');
  const { register: signUp } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phoneNumber: '',
      dateOfBirth: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = handleSubmit(async (form) => {
    const { fullName, email, phoneNumber, dateOfBirth, password } = form;
    try {
      await signUp({
        fullName,
        email,
        phoneNumber,
        password,
        dateOfBirth: dateOfBirth || null,
      });
      toast.success('Tạo tài khoản thành công. Chào mừng bạn!');
      navigate(safeRedirect(params.get('redirect')) ?? '/', { replace: true });
    } catch (error) {
      const applied = applyFieldErrors(error, setError, [
        'fullName',
        'email',
        'phoneNumber',
        'dateOfBirth',
        'password',
      ]);
      if (!applied) toast.error(errorMessage(error));
    }
  });

  return (
    <div className="animate-rise-in">
      <h1 className="text-3xl font-extrabold">Tạo tài khoản</h1>
      <p className="mt-2 text-muted">Chỉ mất một phút để bắt đầu đặt vé.</p>

      <form onSubmit={onSubmit} className="mt-8 grid gap-4 sm:grid-cols-2" noValidate>
        <FormField label="Họ và tên" htmlFor="fullName" error={errors.fullName?.message} required>
          <Input
            id="fullName"
            autoComplete="name"
            autoFocus
            invalid={!!errors.fullName}
            {...register('fullName')}
          />
        </FormField>
        <FormField
          label="Ngày sinh"
          htmlFor="dateOfBirth"
          error={errors.dateOfBirth?.message}
          required
        >
          <Input
            id="dateOfBirth"
            type="date"
            max={today()}
            invalid={!!errors.dateOfBirth}
            {...register('dateOfBirth')}
          />
        </FormField>
        <FormField label="Email" htmlFor="email" error={errors.email?.message} required>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            leftIcon={<Mail className="h-4 w-4" />}
            invalid={!!errors.email}
            {...register('email')}
          />
        </FormField>
        <FormField
          label="Số điện thoại"
          htmlFor="phoneNumber"
          error={errors.phoneNumber?.message}
          required
        >
          <Input
            id="phoneNumber"
            type="tel"
            autoComplete="tel"
            leftIcon={<Phone className="h-4 w-4" />}
            invalid={!!errors.phoneNumber}
            {...register('phoneNumber')}
          />
        </FormField>
        <FormField label="Mật khẩu" htmlFor="password" error={errors.password?.message} required>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            invalid={!!errors.password}
            {...register('password')}
          />
        </FormField>
        <FormField
          label="Nhập lại mật khẩu"
          htmlFor="confirmPassword"
          error={errors.confirmPassword?.message}
          required
        >
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            invalid={!!errors.confirmPassword}
            {...register('confirmPassword')}
          />
        </FormField>
        <Button
          type="submit"
          size="lg"
          className="mt-2 w-full sm:col-span-2"
          loading={isSubmitting}
        >
          {isSubmitting ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        Đã có tài khoản?{' '}
        <Link
          to={`/login${params.toString() ? `?${params}` : ''}`}
          className="font-semibold text-primary hover:underline"
        >
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}
