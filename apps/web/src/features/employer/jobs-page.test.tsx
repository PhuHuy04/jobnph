import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { employerUser, page } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { EmployerJobsPage } from './jobs-page';

const row = {
  id: 5,
  slug: 'ke-toan-5',
  title: 'Kế toán tổng hợp',
  status: 'DRAFT',
  rejectReason: null,
  salaryMin: null,
  salaryMax: null,
  salaryNegotiable: true,
  dueDate: null,
  publishedAt: null,
  viewCount: 0,
  createdAt: '2026-11-01T00:00:00.000Z',
  modifiedAt: '2026-11-01T00:00:00.000Z',
  applicationCount: 0,
};

describe('Trang tin tuyển dụng của NTD — chống bấm 2 lần', () => {
  beforeEach(() => {
    useAuthStore.getState().setSession({ accessToken: 't', user: employerUser });
    server.use(
      http.get('/api/v1/companies/mine', () => HttpResponse.json({ id: 1, verifyStatus: 'VERIFIED' })),
      http.get('/api/v1/employer/jobs', () => HttpResponse.json(page([row]))),
    );
  });

  it('bấm "Nhân bản" 3 lần liên tiếp → chỉ tạo 1 bản sao; các nút thao tác khóa trong lúc chờ', async () => {
    let calls = 0;
    server.use(http.post('/api/v1/employer/jobs/:id/duplicate', async () => (calls++, await delay(150), HttpResponse.json({ id: 6 }))));
    renderWithProviders(<EmployerJobsPage />, { route: '/nha-tuyen-dung/tin-tuyen-dung', extraRoutes: [{ path: '/nha-tuyen-dung/tin-tuyen-dung/:id', element: <p>Trang sửa tin</p> }] });
    const dup = (await screen.findAllByRole('button', { name: 'Nhân bản Kế toán tổng hợp' }))[0];
    await userEvent.click(dup);
    expect(dup).toBeDisabled();
    expect(screen.getAllByRole('button', { name: 'Gửi duyệt Kế toán tổng hợp' })[0]).toBeDisabled();
    await userEvent.click(dup);
    await userEvent.click(dup);
    expect(await screen.findByText('Trang sửa tin')).toBeInTheDocument();
    await vi.waitFor(() => expect(calls).toBe(1));
  });
});
