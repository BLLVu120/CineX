import { describe, expect, it, vi } from 'vitest';
import { cn } from '@/utils/cn';
import {
  addDays,
  formatDate,
  formatDateTime,
  formatDayMonth,
  formatMonth,
  formatTime,
  minutesOf,
  parseIsoDate,
  relativeLabel,
  toIsoDate,
  today,
  weekdayLongOf,
  weekdayShortOf,
  weekStartOf,
} from '@/utils/date';
import {
  formatCompact,
  formatCurrency,
  formatDuration,
  formatNumber,
  formatRating,
  initials,
  percentChange,
} from '@/utils/format';
import { isTokenExpired } from '@/utils/jwt';
import { imageUrl } from '@/utils/media';
import { clearPendingOrder, loadPendingOrder, savePendingOrder } from '@/utils/pendingOrder';
import { safeRedirect } from '@/utils/safePath';
import { compareText, nextSort, sortDirOf, toggleSort } from '@/utils/sort';
import { ticketInfoOf } from '@/utils/ticketInfo';
import { bookingDetail, quoteFor, seatMap } from '../support/fixtures';
import { makeToken } from '../support/render';

describe('cn', () => {
  it('gộp class và để class sau thắng', () => {
    expect(cn('p-2', false, 'p-4', ['text-ink'])).toBe('p-4 text-ink');
  });
});

describe('date', () => {
  it('chuyển qua lại yyyy-MM-dd', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(parseIsoDate('2026-12-13').getDate()).toBe(13);
    expect(parseIsoDate('2026').getMonth()).toBe(0);
  });

  it('cộng ngày qua tháng/năm', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('today, ngày đầu tuần và thứ', () => {
    expect(today()).toBe(toIsoDate(new Date()));
    expect(weekStartOf('2026-12-13')).toBe('2026-12-07');
    expect(weekStartOf('2026-12-07')).toBe('2026-12-07');
    expect(weekdayShortOf('2026-12-13')).toBe('CN');
    expect(weekdayLongOf('2026-12-14')).toBe('Thứ hai');
  });

  it('định dạng', () => {
    expect(formatDate('2026-12-13')).toBe('13/12/2026');
    expect(formatDate('2026-12-13T10:00:00')).toBe('13/12/2026');
    expect(formatDate(null)).toBe('—');
    expect(formatDayMonth('2026-12-03')).toBe('03/12');
    expect(formatDateTime('2026-12-13T08:05:00')).toBe('13/12/2026 08:05');
    expect(formatDateTime('abc')).toBe('—');
    expect(formatDateTime(undefined)).toBe('—');
    expect(formatTime('18:30:00')).toBe('18:30');
    expect(formatTime(null)).toBe('—');
    expect(formatMonth('2026-03')).toBe('T3/2026');
    expect(minutesOf('02:15')).toBe(135);
    expect(minutesOf('7')).toBe(420);
  });

  it('nhãn tương đối', () => {
    expect(relativeLabel(today())).toBe('Hôm nay');
    expect(relativeLabel(addDays(today(), 1))).toBe('Ngày mai');
    expect(relativeLabel(addDays(today(), 2))).toBeNull();
  });
});

describe('format', () => {
  it('tiền và số', () => {
    expect(formatCurrency(120000)).toBe('120.000đ');
    expect(formatCurrency(null)).toBe('0đ');
    expect(formatNumber(1234567)).toBe('1.234.567');
    expect(formatNumber(undefined)).toBe('0');
    expect(formatCompact(205274000)).toMatch(/205,3/);
    expect(formatCompact(null)).toBe('0');
  });

  it('thời lượng', () => {
    expect(formatDuration(135)).toBe('2 giờ 15 phút');
    expect(formatDuration(120)).toBe('2 giờ');
    expect(formatDuration(45)).toBe('45 phút');
    expect(formatDuration(null)).toBe('—');
  });

  it('điểm, phần trăm, chữ viết tắt', () => {
    expect(formatRating(4.26)).toBe('4.3');
    expect(formatRating(null)).toBe('0.0');
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(1, 3)).toBe(-66.7);
    expect(percentChange(5, 0)).toBeNull();
    expect(initials('Nguyễn Văn An')).toBe('NA');
    expect(initials('  an ')).toBe('A');
    expect(initials('')).toBe('?');
    expect(initials(null)).toBe('?');
  });
});

describe('jwt', () => {
  it('nhận biết token hết hạn', () => {
    expect(isTokenExpired(makeToken(3600))).toBe(false);
    expect(isTokenExpired(makeToken(10))).toBe(true);
    expect(isTokenExpired('rác')).toBe(true);
    const noExp = `${btoa('{"alg":"none"}')}.${btoa('{}')}.x`;
    expect(isTokenExpired(noExp)).toBe(true);
  });
});

describe('media', () => {
  it('ghép đường dẫn ảnh', () => {
    expect(imageUrl(null)).toBeUndefined();
    expect(imageUrl('')).toBeUndefined();
    expect(imageUrl('https://cdn.x/a.jpg')).toBe('https://cdn.x/a.jpg');
    expect(imageUrl('a.jpg')).toBe('/img/a.jpg');
    expect(imageUrl('/img/a.jpg')).toBe('/img/a.jpg');
    expect(imageUrl('img/a.jpg')).toBe('/img/a.jpg');
  });
});

describe('pendingOrder', () => {
  const res = { orderId: 'ORD1', paymentUrl: 'x', expiresAt: 'x', quote: quoteFor([101, 201]) };
  res.quote.items = [{ foodId: 1, name: 'Bắp', quantity: 2, unitPrice: 1, amount: 2 }];
  res.quote.seats.push({ id: 9, name: null, type: null, price: 0 });

  it('lưu và đọc lại đúng mã đơn', () => {
    savePendingOrder(seatMap.showtime, res);
    const order = loadPendingOrder('ORD1')!;
    expect(order.seats).toEqual(['A1', 'B1', '']);
    expect(order.items).toEqual([{ name: 'Bắp', quantity: 2 }]);
    expect(loadPendingOrder('KHAC')).toBeNull();
    expect(loadPendingOrder(null)).toBeNull();
    clearPendingOrder();
    expect(loadPendingOrder('ORD1')).toBeNull();
  });

  it('chịu được storage hỏng hoặc bị chặn', () => {
    sessionStorage.setItem('cinex.pendingOrder', '{hỏng');
    expect(loadPendingOrder('ORD1')).toBeNull();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => savePendingOrder(seatMap.showtime, res)).not.toThrow();
    expect(() => clearPendingOrder()).not.toThrow();
  });
});

describe('safeRedirect', () => {
  it.each([
    ['/tickets', '/tickets'],
    [null, null],
    ['https://evil.com', null],
    ['//evil.com', null],
    ['/\\evil.com', null],
    ['/login?x=1', null],
    ['/register', null],
  ])('%s → %s', (input, expected) => {
    expect(safeRedirect(input)).toBe(expected);
  });
});

describe('sort', () => {
  it('chu kỳ sắp xếp', () => {
    expect(nextSort(null)).toBe('asc');
    expect(nextSort('asc')).toBe('desc');
    expect(nextSort('desc')).toBeNull();
    expect(toggleSort(null, 'a')).toEqual({ key: 'a', dir: 'asc' });
    expect(toggleSort({ key: 'b', dir: 'desc' }, 'a')).toEqual({ key: 'a', dir: 'asc' });
    expect(toggleSort({ key: 'a', dir: 'asc' }, 'a')).toEqual({ key: 'a', dir: 'desc' });
    expect(toggleSort({ key: 'a', dir: 'desc' }, 'a')).toBeNull();
    expect(sortDirOf({ key: 'a', dir: 'desc' }, 'a')).toBe('desc');
    expect(sortDirOf({ key: 'a', dir: 'desc' }, 'b')).toBeNull();
  });

  it('so sánh tiếng Việt, số tự nhiên', () => {
    const names = ['Phòng 10', 'phòng 2', null, 'Ánh'];
    expect([...names].sort((a, b) => compareText(a, b, 'asc'))).toEqual([
      null,
      'Ánh',
      'phòng 2',
      'Phòng 10',
    ]);
    expect(compareText('a', 'b', 'desc')).toBeGreaterThan(0);
  });
});

describe('ticketInfoOf', () => {
  it('lấy thông tin suất chiếu từ đơn', () => {
    const d = bookingDetail();
    expect(ticketInfoOf(d)).toEqual({
      movieTitle: d.movieTitle,
      poster: d.poster,
      cinemaName: d.cinemaName,
      roomName: d.roomName,
      date: d.showDate,
      startTime: d.startTime,
      endTime: d.endTime,
    });
  });
});
