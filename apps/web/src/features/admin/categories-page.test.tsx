import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { apiError, catalogHandlers } from '../../../test/msw/handlers';
import { renderWithProviders } from '../../../test/render';
import { adminUser } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { AdminCategoriesPage } from './categories-page';

describe('Quản lý ngành nghề (admin)', () => {
  beforeEach(() => {
    useAuthStore.getState().setSession({ accessToken: 't', user: adminUser });
    server.use(...catalogHandlers);
  });

  it('xóa ngành còn ngành con → API 409 → hiện đúng message', async () => {
    server.use(http.delete('/api/v1/admin/categories/:id', () => apiError(409, 'Ngành nghề còn ngành con, không thể xóa')));
    renderWithProviders(<AdminCategoriesPage />);
    const row = (await screen.findByText('Công nghệ thông tin')).closest('li')!;
    await userEvent.click(within(row).getAllByRole('button', { name: /Xóa/ })[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Xóa ngành' }));
    expect(await screen.findByText('Ngành nghề còn ngành con, không thể xóa')).toBeInTheDocument();
  });

  it('thêm ngành con → POST { name, parentId }', async () => {
    let body: unknown;
    server.use(http.post('/api/v1/admin/categories', async ({ request }) => ((body = await request.json()), HttpResponse.json({ id: 99 }, { status: 201 }))));
    renderWithProviders(<AdminCategoriesPage />);
    const row = (await screen.findByText('Kế toán / Kiểm toán')).closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: /Thêm ngành con/ }));
    await userEvent.type(screen.getByLabelText('Tên ngành'), 'Kế toán thuế');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await vi.waitFor(() => expect(body).toEqual({ name: 'Kế toán thuế', parentId: 20 }));
  });
});
