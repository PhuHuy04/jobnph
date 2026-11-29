import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/render';
import { ImageUploader } from './image-uploader';

describe('ImageUploader (logo / ảnh bìa)', () => {
  it('đang có ảnh → "Xóa ảnh" hỏi xác nhận rồi mới gọi API xóa', async () => {
    const remove = vi.fn().mockResolvedValue({ logoUrl: null });
    const onDone = vi.fn();
    renderWithProviders(<ImageUploader label="Logo" url="/uploads/logo/a.png" upload={vi.fn()} remove={remove} onDone={onDone} />);

    expect(screen.getByRole('button', { name: 'Đổi ảnh' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Xóa logo' }));
    expect(remove).not.toHaveBeenCalled();

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Xóa logo?');
    await userEvent.click(screen.getByRole('button', { name: 'Xóa ảnh' }));
    await vi.waitFor(() => expect(remove).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('chưa có ảnh → chỉ có "Chọn ảnh", không có nút xóa', () => {
    renderWithProviders(<ImageUploader label="Ảnh bìa" url={null} upload={vi.fn()} remove={vi.fn()} onDone={vi.fn()} wide />);
    expect(screen.getByRole('button', { name: 'Chọn ảnh' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Xóa/ })).toBeNull();
  });
});
