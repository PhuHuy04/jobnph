import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { adminUser } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { AdminDashboardPage } from './dashboard-page';

const days = (n: number, count = 1) => Array.from({ length: n }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, count }));

describe('Dashboard admin', () => {
  beforeEach(() => useAuthStore.getState().setSession({ accessToken: 't', user: adminUser }));

  it('"Chờ duyệt: 7 công ty, 12 tin" có link tới trang duyệt; tổng số; top ngành đúng thứ tự', async () => {
    server.use(http.get('/api/v1/admin/stats', () => HttpResponse.json({
      days: 30,
      totals: { users: 5201, candidates: 5000, employers: 200, companies: 200, verifiedCompanies: 190, publishedJobs: 2000, applications: 12021 },
      pending: { companies: 7, jobs: 12 },
      newUsersPerDay: days(30), newJobsPerDay: days(30, 2), applicationsPerDay: days(30, 3),
      topCategories: [{ id: 1, name: 'Công nghệ thông tin', jobCount: 500 }, { id: 2, name: 'Kế toán', jobCount: 300 }],
    })));
    renderWithProviders(<AdminDashboardPage />);
    const pending = await screen.findByRole('region', { name: 'Chờ duyệt' });
    expect(within(pending).getByRole('link', { name: '7 công ty' })).toHaveAttribute('href', '/admin/cong-ty');
    expect(within(pending).getByRole('link', { name: '12 tin' })).toHaveAttribute('href', '/admin/tin-tuyen-dung');
    expect(within(screen.getByRole('group', { name: 'Người dùng' })).getByText('5.201')).toBeInTheDocument();
    const rows = within(screen.getByRole('table', { name: 'Top ngành nghề' })).getAllByRole('row').slice(1);
    expect(rows.map((r) => r.textContent)).toEqual(['Công nghệ thông tin500', 'Kế toán300']);
    for (const t of ['Người dùng mới theo ngày', 'Tin mới theo ngày', 'Hồ sơ ứng tuyển theo ngày']) expect(screen.getByRole('heading', { name: t })).toBeInTheDocument();
  });
});
