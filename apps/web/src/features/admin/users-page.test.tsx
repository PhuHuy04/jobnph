import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { adminUser, page } from '../../../test/fixtures';
import type { AdminUser } from '@/api/schemas/admin';
import { useAuthStore } from '@/stores/auth-store';
import { AdminUsersPage } from './users-page';

const u = (over: Partial<AdminUser>): AdminUser => ({
  id: 1, email: 'a@test.vn', fullName: 'A', role: 'CANDIDATE', status: 'ACTIVE', lockedReason: null,
  emailVerified: true, lastLoginAt: null, createdAt: '2026-11-28T10:00:00.000Z', ...over,
});

describe('Quản lý người dùng (admin)', () => {
  let rows: AdminUser[];
  let lastQuery: URLSearchParams;
  beforeEach(() => {
    useAuthStore.getState().setSession({ accessToken: 't', user: adminUser });
    rows = [u({ id: 10, email: 'uv5@test.vn', fullName: 'Ứng viên Năm' }), u({ id: 3, email: 'admin@test.vn', fullName: 'Quản trị', role: 'ADMIN' })];
    server.use(
      http.get('/api/v1/admin/users', ({ request }) => ((lastQuery = new URL(request.url).searchParams), HttpResponse.json(page(rows)))),
    );
  });

  it('khóa người dùng → POST lock kèm lý do → dòng đổi sang "Đã khóa"', async () => {
    let body: unknown;
    server.use(
      http.post('/api/v1/admin/users/:id/lock', async ({ request, params }) => {
        body = await request.json();
        rows = rows.map((r) => (r.id === Number(params.id) ? { ...r, status: 'LOCKED', lockedReason: 'Spam tin' } : r));
        return HttpResponse.json(rows[0]);
      }),
    );
    renderWithProviders(<AdminUsersPage />);
    const row = (await screen.findByText('uv5@test.vn')).closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Khóa' }));
    await userEvent.type(screen.getByLabelText(/Lý do/), 'Spam tin');
    await userEvent.click(screen.getByRole('button', { name: 'Khóa tài khoản' }));
    await vi.waitFor(() => expect(body).toEqual({ reason: 'Spam tin' }));
    expect(await within(row).findByText('Đã khóa')).toBeInTheDocument();
  });

  it('dòng ADMIN không có nút "Khóa"', async () => {
    renderWithProviders(<AdminUsersPage />);
    const row = (await screen.findByText('admin@test.vn')).closest('tr')!;
    expect(within(row).queryByRole('button', { name: 'Khóa' })).not.toBeInTheDocument();
  });

  it('lọc theo vai trò → gọi API với role', async () => {
    renderWithProviders(<AdminUsersPage />);
    await screen.findByText('uv5@test.vn');
    await userEvent.selectOptions(screen.getByLabelText('Vai trò'), 'EMPLOYER');
    await vi.waitFor(() => expect(lastQuery.get('role')).toBe('EMPLOYER'));
  });
});
