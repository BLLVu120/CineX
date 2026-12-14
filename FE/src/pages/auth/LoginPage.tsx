import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyFieldErrors, errorMessage } from '@/services/apiError';
import { roleHome } from '@/routes/roleHome';
import { safeRedirect } from '@/utils/safePath';
import { loginSchema, type LoginValues } from './schemas';

export default function LoginPage() {
  useDocumentTitle('Đăng nhập');
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', remember: true },
  });

  const onSubmit = handleSubmit(async ({ remember, ...body }) => {
    try {
      const user = await login(body, remember);
      toast.success(`Xin chào, ${user.fullName || user.email}!`);
      navigate(safeRedirect(params.get('redirect')) ?? roleHome(user.role), { replace: true });
    } catch (error) {
      if (!applyFieldErrors(error, setError, ['email', 'password']))
        toast.error(errorMessage(error));
    }
  });

  return (
    <div className="animate-rise-in">
      <h1 className="text-3xl font-extrabold">Chào mừng trở lại</h1>
      <p className="mt-2 text-muted">Đăng nhập để đặt vé và xem lại vé của bạn.</p>

      <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
        <FormField label="Email" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            autoFocus
            placeholder="vd: khachhang@cinex.local"
            leftIcon={<Mail className="h-4 w-4" />}
            invalid={!!errors.email}
            {...register('email')}
          />
        </FormField>
        <FormField label="Mật khẩu" htmlFor="password" error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Nhập mật khẩu"
            invalid={!!errors.password}
            {...register('password')}
          />
        </FormField>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-soft">
          <input
            type="checkbox"
            className="h-4 w-4 rounded accent-primary"
            {...register('remember')}
          />
          Ghi nhớ đăng nhập
        </label>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          {isSubmitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        Chưa có tài khoản?{' '}
        <Link
          to={`/register${params.toString() ? `?${params}` : ''}`}
          className="font-semibold text-primary hover:underline"
        >
          Đăng ký ngay
        </Link>
      </p>
    </div>
  );
}
