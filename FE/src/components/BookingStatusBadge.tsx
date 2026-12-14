import type { BookingStatus } from '@/models/types';
import { cn } from '@/utils/cn';
import { Badge, type BadgeTone } from './ui/Badge';

const STATUS: Record<string, string> = {
  Pending: 'Chưa sử dụng',
  Confirmed: 'Đã soát vé',
  Expired: 'Đã hết hạn',
  Canceled: 'Đã hủy',
  Cancelled: 'Đã hủy',
};

const tones: Record<string, BadgeTone> = {
  Pending: 'success',
  Confirmed: 'info',
  Expired: 'neutral',
  Canceled: 'danger',
  Cancelled: 'danger',
};

export function BookingStatusBadge({
  status,
  className,
}: {
  status: BookingStatus | string;
  className?: string;
}) {
  return (
    <Badge tone={tones[status] ?? 'neutral'} className={cn('px-2.5 py-1', className)}>
      {STATUS[status] ?? status}
    </Badge>
  );
}
