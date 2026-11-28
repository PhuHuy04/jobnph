import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { catalogHandlers } from '../../../test/msw/handlers';
import { renderWithProviders } from '../../../test/render';
import type { JobFormInput } from '@/lib/validation';
import { JobForm } from './job-form';

const initial: Partial<JobFormInput> = {
  categoryId: 20,
  title: 'Kế toán tổng hợp thuế',
  description: '<p>Mô tả công việc đủ dài để qua kiểm tra</p>',
  level: 'JUNIOR',
  experienceMin: 1,
  quantity: 2,
  salaryMin: 10_000_000,
  salaryMax: 15_000_000,
  salaryNegotiable: false,
  workType: 'FULL_TIME',
  dueDate: '2026-12-20',
  locations: [{ provinceId: 1, address: '1 Láng Hạ' }],
  skillIds: [],
};

describe('Form tin tuyển dụng', () => {
  beforeEach(() => {
    server.use(...catalogHandlers);
    // 17:30 UTC ngày 28/11 = 00:30 ngày 29/11 giờ Việt Nam
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-28T17:30:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('tick "Thỏa thuận" → khóa 2 ô lương; gửi salaryNegotiable: true và không có lương', async () => {
    const onSubmit = vi.fn();
    renderWithProviders(<JobForm mode="create" initial={initial} canSubmitForReview onSubmit={onSubmit} />);
    await userEvent.click(screen.getByLabelText('Thỏa thuận'));
    expect(screen.getByLabelText('Lương tối thiểu (VNĐ)')).toBeDisabled();
    expect(screen.getByLabelText('Lương tối đa (VNĐ)')).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalled());
    const [values, intent] = onSubmit.mock.calls[0];
    expect(intent).toBe('draft');
    expect(values).toMatchObject({ salaryNegotiable: true, salaryMin: undefined, salaryMax: undefined, title: 'Kế toán tổng hợp thuế' });
  });

  it('chọn hạn nộp 29/11 lúc 00:30 giờ VN (máy ở múi giờ khác) → "Hạn nộp phải từ ngày mai"', async () => {
    const onSubmit = vi.fn();
    renderWithProviders(<JobForm mode="create" initial={{ ...initial, dueDate: '2026-11-29' }} canSubmitForReview onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Lưu và gửi duyệt' }));
    expect(await screen.findByText('Hạn nộp phải từ ngày mai')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('công ty chưa xác minh → nút "Lưu và gửi duyệt" bị khóa, có giải thích', () => {
    renderWithProviders(<JobForm mode="create" initial={initial} canSubmitForReview={false} onSubmit={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Lưu và gửi duyệt' })).toBeDisabled();
    expect(screen.getByText(/Công ty cần được xác minh/)).toBeInTheDocument();
  });

  it('thêm nơi làm việc thứ 6 bị chặn (tối đa 5)', async () => {
    const five = Array.from({ length: 5 }, () => ({ provinceId: 1, address: '1 Láng Hạ' }));
    renderWithProviders(<JobForm mode="create" initial={{ ...initial, locations: five }} canSubmitForReview onSubmit={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Thêm nơi làm việc/ })).toBeDisabled();
  });

  it('sửa tin: ngành nghề đã có vẫn được chọn sẵn dù danh sách ngành tải SAU khi form hiện (lỗi bắt được khi chạy thật)', async () => {
    renderWithProviders(<JobForm mode="edit" initial={initial} canSubmitForReview onSubmit={vi.fn()} />);
    const select = screen.getByLabelText(/Ngành nghề/);
    await screen.findByRole('option', { name: 'Kế toán / Kiểm toán' });
    expect(select).toHaveValue('20');
  });
});
