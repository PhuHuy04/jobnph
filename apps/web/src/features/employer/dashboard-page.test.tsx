import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { employerUser } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { EmployerDashboardPage } from './dashboard-page';

const days = (n: number, count = 0) => Array.from({ length: n }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, count }));
const stats = (over: Record<string, unknown> = {}) => ({
  days: 30, openJobs: 4, totalViews: 1520,
  applicationsByStatus: { APPLIED: 10, VIEWED: 5, SHORTLISTED: 3, INTERVIEW: 2, OFFERED: 0, HIRED: 1, REJECTED: 4, WITHDRAWN: 0 },
  applicationsPerDay: days(30, 1), topJobs: [{ id: 3, title: 'Kế toán tổng hợp', applicationCount: 12, viewCount: 300 }], ...over,
});

describe('Dashboard NTD', () => {
  beforeEach(() => useAuthStore.getState().setSession({ accessToken: 't', user: employerUser }));

  it('4 thẻ số đúng dữ liệu; chọn 7 ngày → API days=7 và URL ?days=7', async () => {
    const asked: (string | null)[] = [];
    server.use(http.get('/api/v1/employer/stats', ({ request }) => {
      const d = new URL(request.url).searchParams.get('days');
      asked.push(d);
      return HttpResponse.json(stats(d === '7' ? { applicationsPerDay: days(7, 2) } : {}));
    }));
    const { router } = renderWithProviders(<EmployerDashboardPage />, { route: '/nha-tuyen-dung' });
    const card = (name: string) => screen.findByRole('group', { name });
    expect(within(await card('Tin đang mở')).getByText('4')).toBeInTheDocument();
    expect(within(await card('Lượt xem tin')).getByText('1.520')).toBeInTheDocument();
    expect(within(await card('Tổng hồ sơ')).getByText('25')).toBeInTheDocument();
    expect(within(await card('Hồ sơ mới trong 30 ngày')).getByText('30')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '7 ngày' }));
    expect(await card('Hồ sơ mới trong 7 ngày')).toHaveTextContent('14');
    expect(router.state.location.search).toBe('?days=7');
    await vi.waitFor(() => expect(asked).toContain('7'));
    expect(screen.getByRole('link', { name: 'Kế toán tổng hợp' })).toHaveAttribute('href', '/nha-tuyen-dung/tin-tuyen-dung/3/ung-vien');
    // bảng số liệu dự phòng cho trình đọc màn hình
    expect(screen.getByRole('table', { name: 'Hồ sơ theo trạng thái' })).toHaveTextContent('Đã nộp');
  });

  it('không có hồ sơ → biểu đồ báo "Chưa có hồ sơ trong khoảng này"; API lỗi → ErrorState', async () => {
    server.use(http.get('/api/v1/employer/stats', () => HttpResponse.json(stats({ applicationsPerDay: days(30, 0), topJobs: [] }))));
    const { unmount } = renderWithProviders(<EmployerDashboardPage />);
    expect(await screen.findByText('Chưa có hồ sơ trong khoảng này')).toBeInTheDocument();
    unmount();
    server.use(http.get('/api/v1/employer/stats', () => HttpResponse.json({ statusCode: 500, error: 'X', message: 'Lỗi' }, { status: 500 })));
    renderWithProviders(<EmployerDashboardPage />);
    expect(await screen.findByRole('button', { name: /Thử lại/ })).toBeInTheDocument();
  });
});
