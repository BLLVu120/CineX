import { ROLE_LABELS } from '@/models/roles';
import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronDown, Plus, Search, Trash2, Users } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterField, FilterMenu } from '@/components/ui/FilterMenu';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { SortTh, Table, Td, Th, Tr } from '@/components/ui/Table';
import { nextSort, type SortDir } from '@/utils/sort';
import { Switch } from '@/components/ui/Switch';
import { cn } from '@/utils/cn';
import { useAuth } from '@/hooks/useAuth';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ALL_ROLES, type Role } from '@/models/roles';
import type { AdminUser, AdminUserQuery } from '@/models/types';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/apiError';
import { queryKeys } from '@/services/queryKeys';
import { CreateUserDialog } from './UserDialogs';

const STATUS_LABEL: Record<string, string> = {
  Active: 'Hoạt động',
  Inactive: 'Đã khóa',
};

/** Màu ô chọn vai trò: nền nhạt + viền mảnh cùng tông (giống ô trạng thái ở bảng phim). */
const roleStyle: Record<string, string> = {
  Admin: 'bg-primary-soft text-primary ring-primary/25',
  Owner: 'bg-gold-soft text-gold ring-gold/25',
  Staff: 'bg-info-soft text-info ring-info/25',
  Customer: 'bg-contrast/5 text-ink-soft ring-contrast/10',
};

export default function AdminUsersPage() {
  useDocumentTitle('Người dùng');
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminUser | null>(null);
  const [locking, setLocking] = useState<AdminUser | null>(null);
  const debounced = useDebouncedValue(search.trim());

  const [sort, setSort] = useState<SortDir>(null);
  const query: AdminUserQuery = {
    search: debounced || undefined,
    role: role || undefined,
    status: status || undefined,
    sort: sort ?? undefined,
    page,
    pageSize: 10,
  };
  const users = useQuery({
    queryKey: queryKeys.adminUsers(query),
    queryFn: () => adminApi.users(query),
    placeholderData: keepPreviousData,
  });

  // Đổi vai trò / khoá - mở khoá ngay trên bảng: gửi kèm giá trị còn lại để giữ nguyên.
  const update = useMutation({
    mutationFn: ({ user, role, isActive }: { user: AdminUser; role?: Role; isActive?: boolean }) =>
      adminApi.updateUser(user.id, {
        role: role ?? user.role,
        isActive: isActive ?? user.status !== 'Inactive',
      }),
    onSuccess: (_, v) => {
      toast.success(
        v.role ? 'Đã đổi vai trò.' : v.isActive ? 'Đã mở khoá tài khoản.' : 'Đã khoá tài khoản.',
      );
      setLocking(null);
      qc.invalidateQueries({ queryKey: queryKeys.allAdminUsers });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (id: number) => adminApi.deleteUser(id),
    onSuccess: () => {
      toast.success('Đã xóa người dùng.');
      setDeleting(null);
      qc.invalidateQueries({ queryKey: queryKeys.allAdminUsers });
    },
    onError: (e) => {
      toast.error(errorMessage(e));
      setDeleting(null);
    },
  });

  return (
    <>
      <PageHeader
        title="Người dùng"
        description="Quản lý tài khoản khách hàng, nhân viên, chủ rạp và quản trị viên."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" />
            Thêm người dùng
          </Button>
        }
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row">
          <div className="flex-1">
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo tên, email, số điện thoại…"
              leftIcon={<Search className="h-4 w-4" />}
              aria-label="Tìm kiếm"
            />
          </div>
          <FilterMenu
            activeCount={Number(!!role) + Number(!!status)}
            onReset={() => (setRole(''), setStatus(''), setPage(1))}
          >
            <FilterField label="Vai trò">
              <Select value={role} onChange={(e) => (setRole(e.target.value), setPage(1))}>
                <option value="">Mọi vai trò</option>
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </Select>
            </FilterField>
            <FilterField label="Trạng thái">
              <Select value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))}>
                <option value="">Mọi trạng thái</option>
                <option value="Active">Hoạt động</option>
                <option value="Inactive">Đã khóa</option>
              </Select>
            </FilterField>
          </FilterMenu>
        </div>

        {users.isError ? (
          <ErrorState error={users.error} onRetry={() => users.refetch()} />
        ) : users.isPending ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : users.data.items.length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" />} title="Không có người dùng phù hợp" />
        ) : (
          <Table>
            <thead>
              <tr>
                <SortTh dir={sort} onSort={() => (setSort(nextSort(sort)), setPage(1))}>
                  Người dùng
                </SortTh>
                <Th>Số điện thoại</Th>
                <Th>Vai trò</Th>
                <Th>Trạng thái</Th>
                <Th className="text-right">Thao tác</Th>
              </tr>
            </thead>
            <tbody className={users.isPlaceholderData ? 'opacity-60' : ''}>
              {users.data.items.map((row) => {
                const self = row.id === me?.id;
                return (
                  <Tr key={row.id}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <Avatar name={row.fullName || row.email} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">
                            {row.fullName || row.email}
                            {self && (
                              <Badge
                                tone="primary"
                                className="ml-2 h-5 px-2 pb-0 pt-px align-middle text-[11px]"
                              >
                                Bạn
                              </Badge>
                            )}
                          </p>
                          <p className="truncate text-xs text-muted">{row.email}</p>
                        </div>
                      </div>
                    </Td>
                    <Td>{row.phoneNumber ?? '—'}</Td>
                    <Td>
                      <div
                        className={cn(
                          'relative inline-flex h-6 items-center rounded-full ring-1 ring-inset transition',
                          !self && 'hover:brightness-125',
                          roleStyle[row.role] ?? roleStyle.Customer,
                        )}
                        title={self ? 'Không thể đổi vai trò của chính mình' : undefined}
                      >
                        {/* Chữ ẩn giữ độ rộng theo vai trò đang chọn; select phủ lên trên (select gốc luôn rộng theo lựa chọn dài nhất). */}
                        <span
                          aria-hidden
                          className="invisible whitespace-nowrap pl-2.5 pr-7 text-xs font-semibold"
                        >
                          {ROLE_LABELS[row.role] ?? row.role}
                        </span>
                        <select
                          value={row.role}
                          onChange={(e) =>
                            update.mutate({ user: row, role: e.target.value as Role })
                          }
                          disabled={self || update.isPending}
                          aria-label={`Vai trò của ${row.fullName || row.email}`}
                          className="absolute inset-0 h-6 w-full cursor-pointer appearance-none rounded-full bg-transparent pl-2.5 pr-7 pt-px text-xs font-semibold text-current focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-default [&>option]:bg-surface-raised [&>option]:text-ink"
                        >
                          {ALL_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          aria-hidden
                          className={cn(
                            'pointer-events-none absolute right-2 h-3.5 w-3.5',
                            self && 'opacity-40',
                          )}
                        />
                      </div>
                    </Td>
                    <Td>
                      <div
                        className="flex items-center gap-2.5"
                        title={self ? 'Không thể khoá tài khoản đang đăng nhập' : undefined}
                      >
                        <Switch
                          checked={row.status !== 'Inactive'}
                          onChange={(on) =>
                            on ? update.mutate({ user: row, isActive: true }) : setLocking(row)
                          }
                          disabled={self || update.isPending}
                          label={`${row.status === 'Inactive' ? 'Mở khoá' : 'Khoá'} ${row.fullName || row.email}`}
                        />
                        <span
                          className={cn(
                            'whitespace-nowrap text-xs font-semibold',
                            row.status === 'Inactive' ? 'text-danger' : 'text-success',
                          )}
                        >
                          {STATUS_LABEL[row.status ?? 'Active'] ?? row.status}
                        </span>
                      </div>
                    </Td>
                    <Td className="text-right">
                      <div className="inline-flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleting(row)}
                          disabled={self}
                          title={self ? 'Không thể xóa tài khoản đang đăng nhập' : undefined}
                          className="border-danger/40 text-danger hover:border-danger hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                          Xóa
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
        {users.data && users.data.items.length > 0 && (
          <div className="p-4">
            <Pagination
              page={users.data.page}
              totalPages={users.data.totalPages}
              totalItems={users.data.totalItems}
              pageSize={users.data.pageSize}
              onChange={setPage}
            />
          </div>
        )}
      </Card>

      <CreateUserDialog open={creating} onClose={() => setCreating(false)} />
      <ConfirmDialog
        open={!!deleting}
        title="Xóa người dùng?"
        message={`Tài khoản “${deleting?.fullName || deleting?.email || ''}” sẽ bị xóa vĩnh viễn. Tài khoản đã có lịch sử đặt vé không thể xóa, hãy khoá tài khoản thay vào đó.`}
        confirmLabel="Xóa"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
      <ConfirmDialog
        open={!!locking}
        title="Khoá tài khoản?"
        message={`Tài khoản “${locking?.fullName || locking?.email || ''}” sẽ không đăng nhập được cho đến khi được mở khoá.`}
        confirmLabel="Khoá"
        loading={update.isPending}
        onConfirm={() => locking && update.mutate({ user: locking, isActive: false })}
        onClose={() => setLocking(null)}
      />
    </>
  );
}
