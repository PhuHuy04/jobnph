import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { employerUser } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { EmployerInterviewsPage } from './interviews-page';

const item = (id: number, scheduledAt: string, over: Record<string, unknown> = {}) => ({
  id, applicationId: id + 100, scheduledAt, durationMinutes: 60, mode: 'ONSITE', locationOrLink: 'Tầng 5', note: null, status: 'SCHEDULED', cancelReason: null,
  application: { id: id + 100, status: 'INTERVIEW' }, job: { id: 1, title: 'Kế toán tổng hợp' }, candidate: { fullName: `Ứng viên ${id}` }, ...over,
});

describe('Trang lịch phỏng vấn (NTD)', () => {
  beforeEach(() => useAuthStore.getState().setSession({ accessToken: 't', user: employerUser }));

  it('nhóm theo ngày giờ VN (23:30 UTC = sáng hôm sau ở VN), có link tới hồ sơ', async () => {
    server.use(
      http.get('/api/v1/employer/interviews', () =>
        HttpResponse.json({
          items: [item(1, '2026-12-01T02:00:00.000Z'), item(2, '2026-12-01T09:00:00.000Z', { mode: 'ONLINE' }), item(3, '2026-12-01T23:30:00.000Z', { status: 'CANCELLED' })],
          meta: { from: '2026-11-29', to: '2026-12-29' },
        }),
      ),
    );
    renderWithProviders(<EmployerInterviewsPage />);
    const day1 = await screen.findByRole('region', { name: /01\/12\/2026/ });
    const day2 = screen.getByRole('region', { name: /02\/12\/2026/ });
    expect(within(day1).getAllByRole('link').map((a) => a.textContent)).toEqual(['Ứng viên 1', 'Ứng viên 2']);
    expect(within(day1).getByText('09:00')).toBeInTheDocument();
    expect(within(day1).getByText('16:00')).toBeInTheDocument();
    expect(within(day2).getByText('06:30')).toBeInTheDocument();
    expect(within(day2).getByText('Đã hủy')).toBeInTheDocument();
    expect(within(day1).getByRole('link', { name: 'Ứng viên 1' })).toHaveAttribute('href', '/nha-tuyen-dung/ho-so/101');
  });

  it('không có lịch → trạng thái rỗng; lỗi → ErrorState', async () => {
    server.use(http.get('/api/v1/employer/interviews', () => HttpResponse.json({ items: [], meta: { from: '2026-11-29', to: '2026-12-29' } })));
    const { unmount } = renderWithProviders(<EmployerInterviewsPage />);
    expect(await screen.findByText('Chưa có lịch phỏng vấn trong 30 ngày tới')).toBeInTheDocument();
    unmount();
    server.use(http.get('/api/v1/employer/interviews', () => HttpResponse.json({ statusCode: 500, error: 'X', message: 'Lỗi máy chủ' }, { status: 500 })));
    renderWithProviders(<EmployerInterviewsPage />);
    expect(await screen.findByRole('button', { name: /Thử lại/ })).toBeInTheDocument();
  });
});
