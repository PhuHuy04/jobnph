import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ReasonDialog } from './reason-dialog';

describe('Hộp nhập lý do (từ chối / khóa)', () => {
  it('chưa đủ 10 ký tự sau khi trim → nút xác nhận bị khóa; đủ → gọi onConfirm với chuỗi đã trim', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(<ReasonDialog open onOpenChange={() => {}} title="Từ chối công ty" min={10} max={500} confirmLabel="Từ chối" onConfirm={onConfirm} />);
    const box = screen.getByLabelText(/Lý do/);
    await userEvent.type(box, '   ngắn    ');
    expect(screen.getByRole('button', { name: 'Từ chối' })).toBeDisabled();
    expect(screen.getByText('4/500')).toBeInTheDocument();
    await userEvent.clear(box);
    await userEvent.type(box, '  Thiếu giấy phép  ');
    await userEvent.click(screen.getByRole('button', { name: 'Từ chối' }));
    expect(onConfirm).toHaveBeenCalledWith('Thiếu giấy phép');
  });

  it('API báo lỗi → hiện message, không đóng hộp thoại', async () => {
    const onOpenChange = vi.fn();
    const onConfirm = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { isAxiosError: true, response: { status: 409, data: { message: 'Công ty không ở trạng thái chờ duyệt' } } }));
    render(<ReasonDialog open onOpenChange={onOpenChange} title="Từ chối" min={10} max={500} confirmLabel="Từ chối" onConfirm={onConfirm} />);
    await userEvent.type(screen.getByLabelText(/Lý do/), 'Thiếu giấy phép kinh doanh');
    await userEvent.click(screen.getByRole('button', { name: 'Từ chối' }));
    expect(await screen.findByText('Công ty không ở trạng thái chờ duyệt')).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
