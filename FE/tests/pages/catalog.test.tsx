import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Discount, Food } from '@/models/types';
import { fakeApi, problem } from '../support/fakeApi';
import { discounts, foods } from '../support/fixtures';
import { renderApp, signIn } from '../support/render';

const bodyRows = () => screen.getAllByRole('row').slice(1);
const rowOf = (text: string) => screen.getByText(text).closest('tr')!;
const formValue = (form: FormData) => Object.fromEntries(form.entries());

describe('Bắp nước', () => {
  it('danh sách, tìm kiếm, lọc, sắp xếp, phân trang', async () => {
    signIn('Owner');
    const many: Food[] = Array.from({ length: 12 }, (_, i) => ({
      id: i + 10,
      name: `Món ${String.fromCharCode(76 - i)}`,
      price: 10000,
      image: null,
      stock: 50,
      status: 'Active',
    }));
    fakeApi.on('GET', '/api/manage/foods', [...foods, ...many]);
    const app = renderApp('/manage/foods');
    expect(await screen.findByText('Bắp rang')).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(10);
    expect(screen.getByText(/Hiển thị/)).toHaveTextContent('1–10 trên 15');
    expect(within(rowOf('Coca')).getByText('5')).toBeInTheDocument();
    expect(within(rowOf('Nước suối')).getByText('Hết hàng')).toBeInTheDocument();
    expect(within(rowOf('Nước suối')).getByRole('switch')).toBeDisabled();

    await app.user.click(screen.getByRole('button', { name: '2' }));
    expect(bodyRows()).toHaveLength(5);

    await app.user.click(screen.getByTitle('Sắp xếp A-Z'));
    expect(within(bodyRows()[0]!).getByText('Bắp rang')).toBeInTheDocument();
    await app.user.click(screen.getByTitle('Sắp xếp Z-A'));
    expect(within(bodyRows()[0]!).getByText('Nước suối')).toBeInTheDocument();
    expect(within(bodyRows()[1]!).getByText('Món L')).toBeInTheDocument();

    await app.user.type(screen.getByLabelText('Tìm kiếm'), 'coca');
    expect(bodyRows()).toHaveLength(1);
    await app.user.clear(screen.getByLabelText('Tìm kiếm'));
    await app.user.click(screen.getByRole('button', { name: /Bộ lọc/ }));
    await app.user.selectOptions(
      within(screen.getByRole('dialog', { name: 'Bộ lọc' })).getByRole('combobox'),
      'Inactive',
    );
    expect(bodyRows()).toHaveLength(1);
    await app.user.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }));
    expect(bodyRows()).toHaveLength(10);
    await app.user.type(screen.getByLabelText('Tìm kiếm'), 'không có');
    expect(screen.getByText('Không có món phù hợp')).toBeInTheDocument();
  });

  it('trống; lỗi tải', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/foods', []);
    renderApp('/manage/foods');
    expect(await screen.findByText('Chưa có món nào')).toBeInTheDocument();
  });

  it('lỗi tải bắp nước', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/foods', problem(400, 'Lỗi món'));
    renderApp('/manage/foods');
    expect(await screen.findByText('Lỗi món')).toBeInTheDocument();
  });

  it('mở / ngưng bán ngay trên bảng', async () => {
    signIn('Owner');
    fakeApi.on('PUT', '/api/manage/foods/:id', (req) => formValue(req.body as FormData));
    const app = renderApp('/manage/foods');
    const toggle = await screen.findByRole('switch', { name: 'Ngưng bán Bắp rang' });
    fakeApi.on('GET', '/api/manage/foods', [
      { ...foods[1]!, status: 'Inactive', name: null, stock: null },
    ]);
    await app.user.click(toggle);
    expect(await screen.findByText('Đã ngưng bán món.')).toBeInTheDocument();
    expect(formValue(fakeApi.callsTo('PUT', '/api/manage/foods/1')[0]!.body as FormData)).toEqual({
      name: 'Bắp rang',
      price: '50000',
      stock: '20',
      status: 'Inactive',
    });
    fakeApi.on('PUT', '/api/manage/foods/:id', problem(400, 'Không cập nhật được'));
    await waitFor(() => expect(screen.getAllByRole('switch')).toHaveLength(1));
    expect(screen.getByRole('switch', { name: 'Mở bán món' })).toBeDisabled();
    fakeApi.on('GET', '/api/manage/foods', [{ ...foods[1]!, status: 'Inactive' }]);
    const { queryClient } = await import('@/services/queryClient');
    await queryClient.invalidateQueries({ queryKey: ['manage', 'foods'] });
    await app.user.click(await screen.findByRole('switch', { name: 'Mở bán Coca' }));
    expect(await screen.findByText('Không cập nhật được')).toBeInTheDocument();
  });

  it('thêm món: kiểm tra form, ảnh, lỗi trường, tạo mới', async () => {
    signIn('Admin');
    const app = renderApp('/manage/foods');
    await app.user.click(await screen.findByRole('button', { name: 'Thêm món' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm món' });
    expect(within(dialog).getByLabelText(/Tồn kho/)).toHaveValue(100);
    await app.user.clear(within(dialog).getByLabelText(/Tồn kho/));
    await app.user.type(within(dialog).getByLabelText(/Tồn kho/), '0');
    await app.user.click(within(dialog).getByRole('button', { name: 'Tạo mới' }));
    expect(await within(dialog).findByText('Tên món dài 2-100 ký tự')).toBeInTheDocument();
    expect(within(dialog).getByText('Giá từ 1.000đ đến 10.000.000đ')).toBeInTheDocument();

    await app.user.type(within(dialog).getByLabelText(/Tên món/), 'Combo');
    await app.user.type(within(dialog).getByLabelText(/Giá/), '80000');
    await app.user.click(within(dialog).getByRole('button', { name: 'Tạo mới' }));
    expect(
      await within(dialog).findByText('Món đã hết hàng, hãy nhập tồn kho trước khi mở bán.'),
    ).toBeInTheDocument();
    await app.user.click(within(dialog).getByRole('switch', { name: 'Mở bán món' }));

    const fileInput = dialog.querySelector('input[type=file]') as HTMLInputElement;
    fireEvent.change(fileInput, {
      target: { files: [new File(['x'], 'a.txt', { type: 'text/plain' })] },
    });
    expect(within(dialog).getByText('Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.')).toBeInTheDocument();
    fireEvent.change(fileInput, {
      target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] },
    });

    fakeApi.on(
      'POST',
      '/api/manage/foods',
      problem(409, 'x', 'dup', { name: ['Tên món đã tồn tại'] }),
    );
    await app.user.click(within(dialog).getByRole('button', { name: 'Tạo mới' }));
    expect(await within(dialog).findByText('Tên món đã tồn tại')).toBeInTheDocument();
    fakeApi.on('POST', '/api/manage/foods', problem(500, 'Lỗi tạo món'));
    await app.user.click(within(dialog).getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Lỗi tạo món')).toBeInTheDocument();
    fakeApi.on('POST', '/api/manage/foods', { id: 99 });
    await app.user.click(within(dialog).getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Đã thêm món.')).toBeInTheDocument();
    const sent = fakeApi.callsTo('POST', '/api/manage/foods').at(-1)!.body as FormData;
    expect(formValue(sent)).toMatchObject({
      name: 'Combo',
      price: '80000',
      stock: '0',
      status: 'Inactive',
    });
    expect(sent.get('image')).toBeInstanceOf(File);
  });

  it('sửa món và huỷ', async () => {
    signIn('Owner');
    fakeApi.on('PUT', '/api/manage/foods/:id', { id: 1 });
    const app = renderApp('/manage/foods');
    await app.user.click(
      within(await screen.findByText('Bắp rang').then((e) => e.closest('tr')!)).getByRole(
        'button',
        { name: 'Sửa' },
      ),
    );
    const dialog = screen.getByRole('dialog', { name: 'Sửa món' });
    expect(within(dialog).getByLabelText(/Tên món/)).toHaveValue('Bắp rang');
    await app.user.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('Đã cập nhật món.')).toBeInTheDocument();

    await app.user.click(within(rowOf('Nước suối')).getByRole('button', { name: 'Sửa' }));
    expect(within(screen.getByRole('dialog')).getByRole('switch')).toHaveAttribute(
      'aria-checked',
      'false',
    );
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('xoá món: thành công và lỗi', async () => {
    signIn('Owner');
    fakeApi.on('DELETE', '/api/manage/foods/:id', problem(409, 'Món đã từng được bán.'));
    const app = renderApp('/manage/foods');
    await app.user.click(
      within(await screen.findByText('Coca').then((e) => e.closest('tr')!)).getByRole('button', {
        name: 'Xóa',
      }),
    );
    expect(screen.getByText(/“Coca” sẽ bị xóa/)).toBeInTheDocument();
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    expect(await screen.findByText('Món đã từng được bán.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fakeApi.on('DELETE', '/api/manage/foods/:id', undefined);
    await app.user.click(within(rowOf('Coca')).getByRole('button', { name: 'Xóa' }));
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    expect(await screen.findByText('Đã xóa món.')).toBeInTheDocument();
    await app.user.click(within(rowOf('Coca')).getByRole('button', { name: 'Xóa' }));
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('Mã giảm giá', () => {
  it('danh sách, trạng thái, tìm kiếm, lọc, sắp xếp', async () => {
    signIn('Owner');
    const many: Discount[] = Array.from({ length: 9 }, (_, i) => ({
      ...discounts[0]!,
      id: 100 + i,
      code: `X${i}`,
    }));
    fakeApi.on('GET', '/api/manage/discounts', [...discounts, ...many]);
    const app = renderApp('/manage/discounts');
    expect(await screen.findByText('SALE10')).toBeInTheDocument();
    expect(within(rowOf('SOON20')).getByText('Sắp áp dụng')).toBeInTheDocument();
    expect(within(rowOf('OLD5')).getByText('Hết hạn')).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(10);
    await app.user.click(screen.getByRole('button', { name: '2' }));
    expect(bodyRows()).toHaveLength(2);

    await app.user.click(screen.getByTitle('Sắp xếp A-Z'));
    expect(within(bodyRows()[0]!).getByText('OLD5')).toBeInTheDocument();
    await app.user.click(screen.getByTitle('Sắp xếp cũ → mới'));
    expect(within(bodyRows()[0]!).getByText('OLD5')).toBeInTheDocument();
    await app.user.click(screen.getByTitle('Sắp xếp mới → cũ'));
    expect(within(bodyRows()[0]!).getByText('SOON20')).toBeInTheDocument();

    await app.user.type(screen.getByLabelText('Tìm kiếm'), 'soon');
    expect(bodyRows()).toHaveLength(1);
    await app.user.clear(screen.getByLabelText('Tìm kiếm'));
    await app.user.click(screen.getByRole('button', { name: /Bộ lọc/ }));
    await app.user.selectOptions(
      within(screen.getByRole('dialog', { name: 'Bộ lọc' })).getByRole('combobox'),
      'expired',
    );
    expect(bodyRows()).toHaveLength(1);
    await app.user.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }));
    await app.user.type(screen.getByLabelText('Tìm kiếm'), 'zzz');
    expect(screen.getByText('Không có mã phù hợp')).toBeInTheDocument();
  });

  it('trống; lỗi tải', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/discounts', []);
    renderApp('/manage/discounts');
    expect(await screen.findByText('Chưa có mã giảm giá')).toBeInTheDocument();
  });

  it('lỗi tải mã', async () => {
    signIn('Owner');
    fakeApi.on('GET', '/api/manage/discounts', problem(400, 'Lỗi mã'));
    renderApp('/manage/discounts');
    expect(await screen.findByText('Lỗi mã')).toBeInTheDocument();
  });

  it('tạo mã: kiểm tra, lỗi trường, thành công', async () => {
    signIn('Owner');
    const app = renderApp('/manage/discounts');
    await app.user.click(await screen.findByRole('button', { name: 'Tạo mã' }));
    const dialog = screen.getByRole('dialog', { name: 'Tạo mã giảm giá' });
    await app.user.click(within(dialog).getByRole('button', { name: 'Tạo mới' }));
    expect(
      await within(dialog).findByText('Mã gồm 3-30 chữ, số, "-" hoặc "_"'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Chọn ngày bắt đầu và kết thúc')).toBeInTheDocument();

    await app.user.type(within(dialog).getByLabelText(/Mã/), 'tet2027');
    fireEvent.change(within(dialog).getByLabelText(/Từ ngày/), { target: { value: '2027-02-01' } });
    fireEvent.change(within(dialog).getByLabelText(/Đến ngày/), {
      target: { value: '2027-01-01' },
    });
    await app.user.click(within(dialog).getByRole('button', { name: 'Tạo mới' }));
    expect(
      await within(dialog).findByText('Ngày kết thúc phải sau ngày bắt đầu'),
    ).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Đến ngày/), {
      target: { value: '2027-02-10' },
    });

    fakeApi.on(
      'POST',
      '/api/manage/discounts',
      problem(409, 'x', 'dup', { code: ['Mã đã tồn tại'] }),
    );
    await app.user.click(within(dialog).getByRole('button', { name: 'Tạo mới' }));
    expect(await within(dialog).findByText('Mã đã tồn tại')).toBeInTheDocument();
    fakeApi.on('POST', '/api/manage/discounts', problem(500, 'Lỗi tạo mã'));
    await app.user.click(within(dialog).getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Lỗi tạo mã')).toBeInTheDocument();
    fakeApi.on('POST', '/api/manage/discounts', { id: 9 });
    await app.user.click(within(dialog).getByRole('button', { name: 'Tạo mới' }));
    expect(await screen.findByText('Đã tạo mã.')).toBeInTheDocument();
    expect(fakeApi.callsTo('POST', '/api/manage/discounts').at(-1)!.body).toEqual({
      code: 'TET2027',
      percent: 10,
      startDate: '2027-02-01',
      endDate: '2027-02-10',
    });
  });

  it('sửa, huỷ, xoá mã', async () => {
    signIn('Admin');
    fakeApi.on('PUT', '/api/manage/discounts/:id', { id: 1 });
    fakeApi.on('DELETE', '/api/manage/discounts/:id', problem(409, 'Mã đã được sử dụng.'));
    const app = renderApp('/manage/discounts');
    await app.user.click(
      within(await screen.findByText('SALE10').then((e) => e.closest('tr')!)).getByRole('button', {
        name: 'Sửa',
      }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Sửa mã giảm giá' });
    expect(within(dialog).getByLabelText(/Mã/)).toHaveValue('SALE10');
    await app.user.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('Đã cập nhật mã.')).toBeInTheDocument();
    expect(fakeApi.callsTo('PUT', '/api/manage/discounts/1')).toHaveLength(1);

    await app.user.click(within(rowOf('OLD5')).getByRole('button', { name: 'Sửa' }));
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));

    await app.user.click(within(rowOf('OLD5')).getByRole('button', { name: 'Xóa' }));
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    expect(await screen.findByText('Mã đã được sử dụng.')).toBeInTheDocument();
    fakeApi.on('DELETE', '/api/manage/discounts/:id', undefined);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await app.user.click(within(rowOf('OLD5')).getByRole('button', { name: 'Xóa' }));
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    expect(await screen.findByText('Đã xóa mã.')).toBeInTheDocument();
    await app.user.click(within(rowOf('OLD5')).getByRole('button', { name: 'Xóa' }));
    await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
