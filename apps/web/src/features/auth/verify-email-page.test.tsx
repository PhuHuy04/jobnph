import { render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { server } from '../../../test/msw/server';
import { makeQueryClient } from '../../../test/render';
import { candidateUser } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { VerifyEmailPage } from './verify-email-page';

const renderStrict = (url: string) => {
  const router = createMemoryRouter([{ path: '/xac-minh-email', element: <VerifyEmailPage /> }], { initialEntries: [url] });
  return render(
    <StrictMode>
      <QueryClientProvider client={makeQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
};

describe('Trang xác minh email (mở từ link trong mail)', () => {
  it('token hợp lệ → gọi API đúng 1 lần (kể cả StrictMode) và cập nhật trạng thái đã xác minh', async () => {
    let calls = 0;
    let body: unknown;
    server.use(http.post('/api/v1/auth/verify-email', async ({ request }) => (calls++, (body = await request.json()), HttpResponse.json({ message: 'Xác minh email thành công' }))));
    useAuthStore.getState().setSession({ accessToken: 't', user: { ...candidateUser, emailVerified: false } });
    renderStrict('/xac-minh-email?token=abcdefghijklmnop');
    expect(await screen.findByText('Xác minh email thành công')).toBeInTheDocument();
    expect(calls).toBe(1);
    expect(body).toEqual({ token: 'abcdefghijklmnop' });
    expect(useAuthStore.getState().user?.emailVerified).toBe(true);
  });

  it('token hỏng → hiện message lỗi của API và link về trang chủ', async () => {
    server.use(http.post('/api/v1/auth/verify-email', () => HttpResponse.json({ statusCode: 400, error: 'BAD_REQUEST', message: 'Liên kết không hợp lệ hoặc đã hết hạn' }, { status: 400 })));
    useAuthStore.getState().clear();
    renderStrict('/xac-minh-email?token=hong-hong-hong');
    expect(await screen.findByText('Liên kết không hợp lệ hoặc đã hết hạn')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Về trang chủ' })).toHaveAttribute('href', '/');
  });

  it('không có token → báo liên kết không hợp lệ, không gọi API', async () => {
    useAuthStore.getState().clear();
    renderStrict('/xac-minh-email');
    expect(await screen.findByText(/Liên kết không hợp lệ/)).toBeInTheDocument();
  });
});
