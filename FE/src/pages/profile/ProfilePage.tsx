import { ROLE_LABELS, ROLES } from '@/models/roles';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  CalendarDays,
  Clapperboard,
  KeyRound,
  Mail,
  PenLine,
  Phone,
  Ticket,
  UserRound,
  Wallet,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { ErrorState } from '@/components/ui/ErrorState';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyFieldErrors, errorMessage } from '@/services/apiError';
import { bookingsApi } from '@/services/bookingsApi';
import { profileApi } from '@/services/profileApi';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/utils/cn';
import { formatDate, today } from '@/utils/date';
import { formatCurrency, formatNumber } from '@/utils/format';
import { passwordSchema, profileSchema, type PasswordValues, type ProfileValues } from './schemas';

/** Thẻ thông tin (chỉ xem): icon + nhãn nhỏ phía trên giá trị; trống thì ghi "Chưa cập nhật" in nghiêng. */
function InfoRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value?: string | null;
}) {
  return (
    <li className="flex min-w-0 items-center gap-4 rounded-2xl border border-border bg-surface-raised/60 p-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p
          className={cn('mt-0.5 truncate font-semibold', value ? 'text-ink' : 'italic text-muted')}
        >
          {value || 'Chưa cập nhật'}
        </p>
      </div>
    </li>
  );
}

/** Đầu thẻ: tiêu đề + nút/nhãn bên phải, cùng kiểu đầu thẻ "Chọn ghế", "Bắp nước" ở trang đặt vé. */
function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-5 sm:px-6">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {action}
    </div>
  );
}

export default function ProfilePage() {
  useDocumentTitle('Tài khoản của tôi');
  const { user, patchUser } = useAuth();
  // Số liệu đặt vé chỉ có nghĩa với khách hàng; tài khoản quản trị/nhân viên không hiện.
  const isCustomer = user?.role === ROLES.customer;
  const qc = useQueryClient();
  const profile = useQuery({ queryKey: queryKeys.profile, queryFn: profileApi.get });
  const bookings = useQuery({
    queryKey: queryKeys.myBookings,
    queryFn: bookingsApi.mine,
    enabled: isCustomer,
  });

  const info = useForm<ProfileValues>({ resolver: zodResolver(profileSchema) });
  const pwd = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const [editing, setEditing] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);

  const openPwd = () => {
    pwd.reset();
    setChangingPwd(true);
  };

  // Mở dialog: nạp lại form từ dữ liệu đang hiển thị.
  const openEdit = () => {
    if (!profile.data) return;
    info.reset({
      fullName: profile.data.fullName ?? '',
      email: profile.data.email ?? '',
      phoneNumber: profile.data.phoneNumber ?? '',
      dateOfBirth: profile.data.dateOfBirth ?? '',
    });
    setEditing(true);
  };

  const saveInfo = useMutation({
    mutationFn: (v: ProfileValues) =>
      profileApi.update({ ...v, dateOfBirth: v.dateOfBirth || null }),
    onSuccess: (data) => {
      qc.setQueryData(queryKeys.profile, data);
      patchUser({ fullName: data.fullName ?? '', email: data.email });
      setEditing(false);
      toast.success('Đã cập nhật thông tin.');
    },
    onError: (e) => {
      if (!applyFieldErrors(e, info.setError, ['fullName', 'email', 'phoneNumber', 'dateOfBirth']))
        toast.error(errorMessage(e));
    },
  });

  const changePwd = useMutation({
    mutationFn: (v: PasswordValues) =>
      profileApi.changePassword({ currentPassword: v.currentPassword, newPassword: v.newPassword }),
    onSuccess: () => {
      pwd.reset();
      setChangingPwd(false);
      toast.success('Đã đổi mật khẩu.');
    },
    onError: (e) => {
      if (!applyFieldErrors(e, pwd.setError, ['currentPassword', 'newPassword']))
        toast.error(errorMessage(e));
    },
  });

  if (profile.isError) {
    return (
      <div className="container-page pt-28">
        <ErrorState card error={profile.error} onRetry={() => profile.refetch()} />
      </div>
    );
  }

  const all = bookings.data ?? [];
  const paid = all.filter((b) => b.status !== 'Canceled' && b.status !== 'Cancelled');
  const stats = [
    {
      icon: <Ticket className="h-5 w-5" />,
      label: 'Vé đã đặt',
      value: `${formatNumber(paid.reduce((s, b) => s + b.seats.length, 0))} vé`,
    },
    {
      icon: <Clapperboard className="h-5 w-5" />,
      label: 'Sắp xem',
      value: `${all.filter((b) => b.status === 'Pending').length} suất chiếu`,
    },
    {
      icon: <Wallet className="h-5 w-5" />,
      label: 'Đã chi tiêu',
      value: formatCurrency(paid.reduce((s, b) => s + (b.total ?? 0), 0)),
    },
  ];
  const ie = info.formState.errors;
  const pe = pwd.formState.errors;

  return (
    <div className="container-page pt-24 sm:pt-28">
      {/* Header: thông tin tài khoản + nút chỉnh sửa / đổi mật khẩu */}
      <div className="relative overflow-hidden rounded-[28px] border border-border bg-gradient-to-br from-surface-raised to-surface p-5 sm:p-10">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-5">
            {profile.isPending ? (
              <>
                <Skeleton className="h-16 w-16 shrink-0 rounded-full sm:h-20 sm:w-20" />
                <div className="space-y-2">
                  <Skeleton className="h-7 w-48" />
                  <Skeleton className="h-4 w-56" />
                </div>
              </>
            ) : (
              <>
                <Avatar
                  name={profile.data.fullName || profile.data.email}
                  className="h-16 w-16 shrink-0 text-xl ring-4 ring-contrast/10 sm:h-20 sm:w-20 sm:text-2xl"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="truncate text-2xl font-extrabold sm:text-3xl">
                      {profile.data.fullName || profile.data.email}
                    </h1>
                    <Badge tone="primary" className="px-2.5 py-1">
                      {ROLE_LABELS[profile.data.role]}
                    </Badge>
                  </div>
                  <p className="mt-1.5 truncate text-muted">{profile.data.email}</p>
                </div>
              </>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap gap-3">
            <Button onClick={openEdit} disabled={!profile.data}>
              <PenLine className="h-4 w-4" />
              Chỉnh sửa
            </Button>
            <Button variant="outline" onClick={openPwd}>
              <KeyRound className="h-4 w-4" />
              Đổi mật khẩu
            </Button>
          </div>
        </div>
      </div>

      <div className={cn('mt-6 grid items-start gap-6', isCustomer && 'lg:grid-cols-2')}>
        <Card className="flex flex-col">
          <SectionHeading title="Thông tin cá nhân" />
          <ul className={cn('grid gap-3 p-5 sm:p-6', !isCustomer && 'sm:grid-cols-2')}>
            {profile.isPending ? (
              Array.from({ length: 4 }, (_, k) => (
                <li key={k}>
                  <Skeleton className="h-[78px] w-full rounded-2xl" />
                </li>
              ))
            ) : (
              <>
                <InfoRow
                  icon={<UserRound className="h-5 w-5" />}
                  label="Họ và tên"
                  value={profile.data.fullName}
                />
                <InfoRow
                  icon={<Mail className="h-5 w-5" />}
                  label="Email"
                  value={profile.data.email}
                />
                <InfoRow
                  icon={<Phone className="h-5 w-5" />}
                  label="Số điện thoại"
                  value={profile.data.phoneNumber}
                />
                <InfoRow
                  icon={<CalendarDays className="h-5 w-5" />}
                  label="Ngày sinh"
                  value={profile.data.dateOfBirth ? formatDate(profile.data.dateOfBirth) : null}
                />
              </>
            )}
          </ul>
        </Card>

        {isCustomer && (
          <Card>
            <SectionHeading title="Hoạt động đặt vé" />
            <ul className="grid gap-3 p-5 sm:p-6">
              {stats.map((st) =>
                bookings.isPending ? (
                  <li key={st.label}>
                    <Skeleton className="h-[78px] w-full rounded-2xl" />
                  </li>
                ) : (
                  <InfoRow key={st.label} icon={st.icon} label={st.label} value={st.value} />
                ),
              )}
            </ul>
          </Card>
        )}
      </div>

      <Dialog
        open={editing}
        onClose={() => setEditing(false)}
        title="Chỉnh sửa thông tin"
        description="Email dùng để đăng nhập và nhận vé điện tử."
        locked={saveInfo.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setEditing(false)}
              disabled={saveInfo.isPending}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="profile-form"
              loading={saveInfo.isPending}
              disabled={!info.formState.isDirty}
            >
              Lưu thay đổi
            </Button>
          </>
        }
      >
        <form id="profile-form" onSubmit={info.handleSubmit((v) => saveInfo.mutate(v))} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Họ và tên"
              htmlFor="fullName"
              error={ie.fullName?.message}
              required
              className="sm:col-span-2"
            >
              <Input id="fullName" invalid={!!ie.fullName} {...info.register('fullName')} />
            </FormField>
            <FormField
              label="Email"
              htmlFor="email"
              error={ie.email?.message}
              required
              className="sm:col-span-2"
            >
              <Input
                id="email"
                type="email"
                leftIcon={<Mail className="h-4 w-4" />}
                invalid={!!ie.email}
                {...info.register('email')}
              />
            </FormField>
            <FormField
              label="Số điện thoại"
              htmlFor="phoneNumber"
              error={ie.phoneNumber?.message}
              required
            >
              <Input
                id="phoneNumber"
                type="tel"
                leftIcon={<Phone className="h-4 w-4" />}
                invalid={!!ie.phoneNumber}
                {...info.register('phoneNumber')}
              />
            </FormField>
            <FormField label="Ngày sinh" htmlFor="dateOfBirth" error={ie.dateOfBirth?.message}>
              <Input
                id="dateOfBirth"
                type="date"
                max={today()}
                invalid={!!ie.dateOfBirth}
                {...info.register('dateOfBirth')}
              />
            </FormField>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={changingPwd}
        onClose={() => setChangingPwd(false)}
        title="Đổi mật khẩu"
        description="Nên dùng mật khẩu mạnh và không dùng lại ở nơi khác."
        locked={changePwd.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setChangingPwd(false)}
              disabled={changePwd.isPending}
            >
              Hủy
            </Button>
            <Button type="submit" form="password-form" loading={changePwd.isPending}>
              Đổi mật khẩu
            </Button>
          </>
        }
      >
        <form id="password-form" onSubmit={pwd.handleSubmit((v) => changePwd.mutate(v))} noValidate>
          <div className="grid gap-4">
            <FormField
              label="Mật khẩu hiện tại"
              htmlFor="currentPassword"
              error={pe.currentPassword?.message}
              required
            >
              <PasswordInput
                id="currentPassword"
                autoComplete="current-password"
                invalid={!!pe.currentPassword}
                {...pwd.register('currentPassword')}
              />
            </FormField>
            <FormField
              label="Mật khẩu mới"
              htmlFor="newPassword"
              error={pe.newPassword?.message}
              required
            >
              <PasswordInput
                id="newPassword"
                autoComplete="new-password"
                invalid={!!pe.newPassword}
                {...pwd.register('newPassword')}
              />
            </FormField>
            <FormField
              label="Nhập lại mật khẩu mới"
              htmlFor="confirmPassword"
              error={pe.confirmPassword?.message}
              required
            >
              <PasswordInput
                id="confirmPassword"
                autoComplete="new-password"
                invalid={!!pe.confirmPassword}
                {...pwd.register('confirmPassword')}
              />
            </FormField>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
