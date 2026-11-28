import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { catalogHandlers } from '../../../test/msw/handlers';
import { renderWithProviders } from '../../../test/render';
import { employerUser, jobDetail } from '../../../test/fixtures';
import type { EmployerJobDetail } from '@/api/schemas/jobs';
import { useAuthStore } from '@/stores/auth-store';
import { JobFormPage } from './job-form-page';

const job = (over: Partial<EmployerJobDetail>): EmployerJobDetail => ({ ...jobDetail(), status: 'DRAFT', rejectReason: null, applicationCount: 0, ...over });

describe('Trang sửa tin', () => {
  let patched = 0;
  beforeEach(() => {
    patched = 0;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-28T03:00:00Z')); // 10:00 ngày 28/11 giờ VN
    useAuthStore.getState().setSession({ accessToken: 't', user: employerUser });
    server.use(
      ...catalogHandlers,
      http.get('/api/v1/companies/mine', () => HttpResponse.json({ verifyStatus: 'VERIFIED' })),
      http.patch('/api/v1/employer/jobs/:id', () => (patched++, HttpResponse.json({}))),
    );
  });
  afterEach(() => vi.useRealTimers());

  it('tin NHÁP có hạn nộp đã cũ (hôm nay) → báo lỗi ở ô hạn nộp, không gọi API (backend kiểm tra lại hạn cho tin nháp)', async () => {
    server.use(http.get('/api/v1/employer/jobs/:id', () => HttpResponse.json(job({ status: 'DRAFT', dueDate: '2026-11-28' }))));
    renderWithProviders(<JobFormPage />, { route: '/nha-tuyen-dung/tin-tuyen-dung/101', path: '/nha-tuyen-dung/tin-tuyen-dung/:id' });
    const qty = await screen.findByLabelText(/Số lượng tuyển/);
    await userEvent.clear(qty);
    await userEvent.type(qty, '3');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Hạn nộp phải từ ngày mai')).toBeInTheDocument();
    expect(patched).toBe(0);
  });

  it('tin ĐANG ĐĂNG giữ nguyên hạn nộp cũ → lưu được (backend chỉ kiểm tra khi đổi hạn)', async () => {
    server.use(http.get('/api/v1/employer/jobs/:id', () => HttpResponse.json(job({ status: 'PUBLISHED', dueDate: '2026-11-28' }))));
    renderWithProviders(<JobFormPage />, { route: '/nha-tuyen-dung/tin-tuyen-dung/101', path: '/nha-tuyen-dung/tin-tuyen-dung/:id' });
    const qty = await screen.findByLabelText(/Số lượng tuyển/);
    await userEvent.clear(qty);
    await userEvent.type(qty, '3');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await vi.waitFor(() => expect(patched).toBe(1));
  });
});
