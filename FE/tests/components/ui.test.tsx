import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AgeRatingBadge } from '@/components/AgeRatingBadge';
import { BookingStatusBadge } from '@/components/BookingStatusBadge';
import { Duration } from '@/components/Duration';
import { ImagePicker } from '@/components/ImagePicker';
import { MovieCard, MovieCardSkeleton } from '@/components/MovieCard';
import { MoviePoster } from '@/components/MoviePoster';
import { PageLoader } from '@/components/PageLoader';
import { RatingInput, RatingStars } from '@/components/RatingStars';
import { TicketCard } from '@/components/TicketCard';
import { Avatar } from '@/components/ui/Avatar';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterField, FilterMenu } from '@/components/ui/FilterMenu';
import { FormField } from '@/components/ui/FormField';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pagination } from '@/components/ui/Pagination';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { StatTile } from '@/components/ui/StatTile';
import { Switch } from '@/components/ui/Switch';
import { SortTh, Table, Td, Th, Tr } from '@/components/ui/Table';
import { Tabs } from '@/components/ui/Tabs';
import { Textarea } from '@/components/ui/Textarea';
import { ApiError } from '@/services/apiError';
import { bookingSummary, movieCard } from '../support/fixtures';

const inRouter = (ui: React.ReactNode, path = '/') =>
  render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>);

describe('Pagination', () => {
  it('ít trang: hiện đủ, nút trước bị khoá ở trang 1', async () => {
    const onChange = vi.fn();
    render(
      <Pagination page={1} totalPages={3} totalItems={25} pageSize={10} onChange={onChange} />,
    );
    expect(screen.getByText(/Hiển thị/)).toHaveTextContent('Hiển thị 1–10 trên 25 kết quả');
    expect(screen.getByLabelText('Trước')).toBeDisabled();
    await userEvent.click(screen.getByLabelText('Sau'));
    await userEvent.click(screen.getByRole('button', { name: '3' }));
    expect(onChange.mock.calls).toEqual([[2], [3]]);
    expect(screen.getByRole('button', { name: '1' })).toHaveAttribute('aria-current', 'page');
  });

  it('nhiều trang: chèn dấu …, trang cuối khoá nút sau', async () => {
    const onChange = vi.fn();
    render(<Pagination page={10} totalPages={10} totalItems={0} onChange={onChange} />);
    expect(screen.getByText('0 kết quả')).toBeInTheDocument();
    expect(screen.getAllByText('…')).toHaveLength(1);
    expect(screen.getByLabelText('Sau')).toBeDisabled();
    await userEvent.click(screen.getByLabelText('Trước'));
    expect(onChange).toHaveBeenCalledWith(9);
  });

  it('trang giữa có hai dấu …; tổng 0 trang vẫn hiện 1 trang', () => {
    const { rerender } = render(<Pagination page={5} totalPages={10} onChange={() => {}} />);
    expect(screen.getAllByText('…')).toHaveLength(2);
    rerender(<Pagination page={1} totalPages={0} totalItems={3} onChange={() => {}} />);
    expect(screen.getByText('3 kết quả')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1' })).toBeInTheDocument();
  });
});

describe('Table', () => {
  it('SortTh đổi icon/tiêu đề theo chiều', async () => {
    const onSort = vi.fn();
    const { rerender } = render(
      <Table>
        <thead>
          <Tr>
            <SortTh dir={null} onSort={onSort}>
              Tên
            </SortTh>
            <Th>Khác</Th>
          </Tr>
        </thead>
        <tbody>
          <Tr>
            <Td>a</Td>
          </Tr>
        </tbody>
      </Table>,
    );
    await userEvent.click(screen.getByTitle('Sắp xếp A-Z'));
    expect(onSort).toHaveBeenCalled();
    const header = () => screen.getByRole('columnheader', { name: /Tên/ });
    expect(header()).toHaveAttribute('aria-sort', 'none');
    for (const [dir, kind, title, sort] of [
      ['asc', 'text', 'Sắp xếp Z-A', 'ascending'],
      ['desc', 'text', 'Bỏ sắp xếp', 'descending'],
      [null, 'date', 'Sắp xếp cũ → mới', 'none'],
      ['asc', 'date', 'Sắp xếp mới → cũ', 'ascending'],
      ['desc', 'date', 'Bỏ sắp xếp', 'descending'],
    ] as const) {
      rerender(
        <table>
          <thead>
            <tr>
              <SortTh dir={dir} kind={kind} onSort={onSort}>
                Tên
              </SortTh>
            </tr>
          </thead>
        </table>,
      );
      expect(screen.getByTitle(title)).toBeInTheDocument();
      expect(header()).toHaveAttribute('aria-sort', sort);
    }
  });
});

describe('Dialog', () => {
  it('không cướp focus khi cha render lại với onClose mới', async () => {
    function Host() {
      const [text, setText] = useState('');
      return (
        <Dialog open onClose={() => setText('')} title="Nhập">
          <input aria-label="Ô nhập" value={text} onChange={(e) => setText(e.target.value)} />
        </Dialog>
      );
    }
    render(<Host />);
    const input = screen.getByLabelText('Ô nhập');
    await userEvent.click(input);
    await userEvent.keyboard('abc');
    expect(input).toHaveValue('abc');
    expect(input).toHaveFocus();
  });

  it('đóng bằng Esc, nền, nút X; khoá khi locked', async () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Dialog
        open
        onClose={onClose}
        title="Tiêu đề"
        description="Mô tả"
        footer={<span>chân</span>}
        size="lg"
      >
        nội dung
      </Dialog>,
    );
    expect(screen.getByRole('dialog', { name: 'Tiêu đề' })).toBeInTheDocument();
    expect(screen.getByText('Mô tả')).toBeInTheDocument();
    expect(screen.getByText('chân')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.keyDown(window, { key: 'a' });
    await userEvent.click(screen.getByLabelText('Đóng'));
    fireEvent.click(document.querySelector('[aria-hidden]')!);
    expect(onClose).toHaveBeenCalledTimes(3);

    rerender(
      <Dialog open onClose={onClose} title="Tiêu đề" locked>
        x
      </Dialog>,
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(document.querySelector('.backdrop-blur-sm')!);
    expect(screen.getByLabelText('Đóng')).toBeDisabled();
    expect(onClose).toHaveBeenCalledTimes(3);

    rerender(
      <Dialog open={false} onClose={onClose}>
        x
      </Dialog>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('ConfirmDialog gọi xác nhận/huỷ, tone primary', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    const { rerender } = render(
      <ConfirmDialog
        open
        title="Xoá?"
        message="Chắc chưa"
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(onConfirm).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
    rerender(
      <ConfirmDialog
        open
        title="Lưu?"
        message="m"
        tone="primary"
        confirmLabel="Lưu"
        loading
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    );
    expect(screen.getByRole('button', { name: 'Lưu' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeDisabled();
  });
});

describe('FilterMenu', () => {
  it('mở/đóng, đếm bộ lọc, xoá bộ lọc', async () => {
    const onReset = vi.fn();
    const { rerender } = render(
      <div>
        <span>ngoài</span>
        <FilterMenu activeCount={2} onReset={onReset}>
          <FilterField label="Vai trò">
            <input aria-label="ô" />
          </FilterField>
        </FilterMenu>
      </div>,
    );
    const toggle = screen.getByRole('button', { name: /Bộ lọc/ });
    expect(toggle).toHaveTextContent('2');
    await userEvent.click(toggle);
    expect(screen.getByRole('dialog', { name: 'Bộ lọc' })).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('ô'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }));
    expect(onReset).toHaveBeenCalled();
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(toggle);
    fireEvent.mouseDown(screen.getByText('ngoài'));
    expect(screen.queryByRole('dialog')).toBeNull();

    rerender(
      <FilterMenu activeCount={0} onReset={onReset}>
        x
      </FilterMenu>,
    );
    await userEvent.click(screen.getByRole('button', { name: /Bộ lọc/ }));
    expect(screen.getByRole('button', { name: 'Xoá bộ lọc' })).toBeDisabled();
  });
});

describe('Form controls', () => {
  it('Switch, Tabs, Textarea, PasswordInput, FormField', async () => {
    function Harness() {
      const [on, setOn] = useState(false);
      const [tab, setTab] = useState<'a' | 'b'>('a');
      return (
        <>
          <Switch checked={on} onChange={setOn} label="Bật" />
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: 'a', label: 'A', count: 3 },
              { value: 'b', label: 'B' },
            ]}
          />
          <FormField label="Ghi chú" htmlFor="t" required hint="gợi ý">
            <Textarea id="t" invalid />
          </FormField>
          <FormField label="Mật khẩu" error="Sai">
            <PasswordInput aria-label="mk" />
          </FormField>
        </>
      );
    }
    render(<Harness />);
    const sw = screen.getByRole('switch', { name: 'Bật' });
    await userEvent.click(sw);
    expect(sw).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('tab', { name: 'B' }));
    expect(screen.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /A/ })).toHaveTextContent('3');
    expect(screen.getByLabelText(/Ghi chú/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('gợi ý')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Sai');
    const pw = screen.getByLabelText('mk');
    expect(pw).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByLabelText('Hiện mật khẩu'));
    expect(pw).toHaveAttribute('type', 'text');
    await userEvent.click(screen.getByLabelText('Ẩn mật khẩu'));
    expect(pw).toHaveAttribute('type', 'password');
  });
});

describe('Trạng thái hiển thị', () => {
  it('EmptyState, ErrorState, StatTile, Card, Avatar', async () => {
    const onRetry = vi.fn();
    render(
      <>
        <EmptyState title="Trống" description="Chưa có gì" action={<button>Thêm</button>} card />
        <ErrorState
          error={new ApiError({ status: 500, kind: 'http', message: 'Lỗi máy chủ' })}
          onRetry={onRetry}
          card
        />
        <StatTile
          label="Doanh thu"
          value="10"
          icon={<i />}
          hint="so với"
          change={12.5}
          tone="gold"
        />
        <StatTile label="Vé" value="5" icon={<i />} change={-3} />
        <StatTile label="Khác" value="1" icon={<i />} change={null} />
        <Card>
          <CardHeader title="Thẻ" description="mô tả thẻ" icon={<i />} action={<span>act</span>} />
        </Card>
        <Avatar name="Nguyễn An" />
        <Avatar name={null} />
      </>,
    );
    expect(screen.getByText('Trống')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Lỗi máy chủ');
    await userEvent.click(screen.getByRole('button', { name: /Thử lại/ }));
    expect(onRetry).toHaveBeenCalled();
    expect(screen.getByText('+12.5%')).toBeInTheDocument();
    expect(screen.getByText('-3%')).toBeInTheDocument();
    expect(screen.getByText('mô tả thẻ')).toBeInTheDocument();
    expect(screen.getByText('NA')).toBeInTheDocument();
    expect(screen.getByText('?')).toBeInTheDocument();
  });

  it('PageHeader có icon theo menu', () => {
    inRouter(
      <PageHeader
        title="Rạp"
        eyebrow="Vận hành"
        description="mô tả"
        actions={<button>Thêm</button>}
      />,
      '/manage/cinemas',
    );
    expect(screen.getByRole('heading', { name: 'Rạp' })).toBeInTheDocument();
    expect(screen.getByText('Vận hành')).toBeInTheDocument();
  });
});

describe('Component phim/vé', () => {
  it('AgeRatingBadge, BookingStatusBadge, Duration', () => {
    render(
      <>
        <AgeRatingBadge rating="T18" size="md" />
        <AgeRatingBadge rating="X" />
        <BookingStatusBadge status="Cancelled" />
        <BookingStatusBadge status="Lạ" />
        <span>
          <Duration minutes={135} />
        </span>
        <span>
          <Duration minutes={90} short />
        </span>
        <Duration minutes={null} />
      </>,
    );
    expect(screen.getByTitle(/T18 - /)).toHaveTextContent('T18');
    expect(screen.queryByText('X')).toBeNull();
    expect(screen.getByText('Đã hủy')).toBeInTheDocument();
    expect(screen.getByText('Lạ')).toBeInTheDocument();
    expect(screen.getByText('2 giờ 15 phút')).toBeInTheDocument();
    expect(screen.getByText('90′')).toBeInTheDocument();
    expect(screen.getByText('Chưa xác định')).toBeInTheDocument();
  });

  it('MoviePoster thay ảnh lỗi bằng khung chữ', () => {
    render(<MoviePoster src="a.jpg" alt="Phim A" eager />);
    const img = screen.getByRole('img', { name: 'Phim A' });
    expect(img).toHaveAttribute('loading', 'eager');
    fireEvent.error(img);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('Phim A')).toBeInTheDocument();
  });

  it('MovieCard: đang chiếu có điểm, sắp chiếu có ngày, có hạng', () => {
    const now = movieCard(1, 'Phim A');
    const soon = { ...movieCard(2, 'Phim B', '2027-01-15'), reviewCount: 0 };
    inRouter(
      <>
        <MovieCard movie={now} rank={1} />
        <MovieCard movie={soon} comingSoon />
        <MovieCardSkeleton />
      </>,
    );
    expect(screen.getByText('4.5')).toBeInTheDocument();
    expect(screen.getByLabelText('Hạng 1')).toBeInTheDocument();
    expect(screen.getByText('15/01/2027')).toBeInTheDocument();
    expect(screen.getByText('Xem chi tiết')).toBeInTheDocument();
    expect(screen.getAllByRole('link')[0]).toHaveAttribute('href', '/movies/1');
  });

  it('RatingStars và RatingInput', async () => {
    const onChange = vi.fn();
    render(
      <>
        <RatingStars value={3.5} size="md" />
        <RatingInput value={2} onChange={onChange} />
      </>,
    );
    expect(screen.getByLabelText('3.5 / 5')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '2 sao' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('radio', { name: '5 sao' }));
    expect(onChange).toHaveBeenCalledWith(5);
  });

  it('TicketCard', () => {
    const b = { ...bookingSummary(9, 'Confirmed'), roomName: null, startTime: null };
    inRouter(
      <>
        <TicketCard booking={bookingSummary(8, 'Pending')} />
        <TicketCard booking={b} dim />
        <TicketCard booking={{ ...b, id: 10, showDate: null }} />
      </>,
    );
    expect(screen.getByRole('heading', { name: 'Phim vé 8' })).toBeInTheDocument();
    expect(screen.getAllByRole('link')[1]).toHaveAttribute('href', '/tickets/9');
    expect(screen.getAllByText('240.000đ')).toHaveLength(3);
  });

  it('PageLoader', () => {
    render(<PageLoader fullScreen />);
    expect(screen.getByRole('status', { name: 'Đang tải' })).toBeInTheDocument();
  });
});

describe('ImagePicker', () => {
  it('kiểm tra loại và dung lượng, xem trước ảnh', async () => {
    const onChange = vi.fn();
    const onError = vi.fn();
    const { container, rerender } = render(
      <ImagePicker
        value={null}
        onChange={onChange}
        onError={onError}
        current="a.jpg"
        error="Cần ảnh"
      />,
    );
    expect(screen.getByText('Cần ảnh')).toBeInTheDocument();
    expect(container.querySelector('img')).toHaveAttribute('src', '/img/a.jpg');
    const input = container.querySelector('input[type=file]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [] } });
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'a.txt', { type: 'text/plain' })] },
    });
    const big = new File(['x'], 'b.png', { type: 'image/png' });
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 });
    fireEvent.change(input, { target: { files: [big] } });
    expect(onError.mock.calls).toEqual([
      ['Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.'],
      ['Ảnh tối đa 5MB.'],
    ]);
    const ok = new File(['x'], 'c.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [ok] } });
    expect(onChange).toHaveBeenCalledWith(ok);

    rerender(<ImagePicker value={ok} onChange={onChange} aspect="square" />);
    expect(container.querySelector('img')).toHaveAttribute('src', 'blob:preview');
    rerender(<ImagePicker value={null} onChange={onChange} />);
    expect(screen.getByText('Chọn ảnh')).toBeInTheDocument();
  });
});
