import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { candidateUser, employerUser } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { LoginPage } from './login-page';

const fill = async (email: string, password: string) => {
  await userEvent.type(screen.getByLabelText(/Email/), email);
  await userEvent.type(screen.getByLabelText(/Mật khẩu/), password);
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
};

describe('Trang đăng nhập', () => {
  beforeEach(() => useAuthStore.getState().clear());

  it('bỏ trống email → "Email không hợp lệ", không gọi API', async () => {
    renderWithProviders(<LoginPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByText('Email không hợp lệ')).toBeInTheDocument();
  });

  it('sai mật khẩu (401) → hiện đúng message của API', async () => {
    server.use(http.post('/api/v1/auth/login', () => HttpResponse.json({ statusCode: 401, error: 'UNAUTHORIZED', message: 'Email hoặc mật khẩu không đúng' }, { status: 401 })));
    renderWithProviders(<LoginPage />);
    await fill('a@b.vn', 'sai12345');
    expect(await screen.findByText('Email hoặc mật khẩu không đúng')).toBeInTheDocument();
  });

  it('bị tạm chặn (429) → hiện message của API', async () => {
    server.use(http.post('/api/v1/auth/login', () => HttpResponse.json({ statusCode: 429, error: 'TOO_MANY_REQUESTS', message: 'Bạn đã nhập sai quá nhiều lần, thử lại sau 15 phút' }, { status: 429 })));
    renderWithProviders(<LoginPage />);
    await fill('a@b.vn', 'sai12345');
    expect(await screen.findByText(/thử lại sau 15 phút/)).toBeInTheDocument();
  });

  it('thành công với ?redirect=/viec-lam/abc → lưu phiên và về đúng trang đó', async () => {
    let body: unknown;
    server.use(http.post('/api/v1/auth/login', async ({ request }) => ((body = await request.json()), HttpResponse.json({ accessToken: 'tok', user: candidateUser }))));
    const { router } = renderWithProviders(<LoginPage />, { route: '/dang-nhap?redirect=%2Fviec-lam%2Fabc' });
    await fill('UV@Test.vn', 'abc12345');
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/viec-lam/abc'));
    expect(body).toEqual({ email: 'uv@test.vn', password: 'abc12345' });
    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', accessToken: 'tok' });
  });

  it('redirect trỏ ra ngoài (//evil.com) → bỏ qua, về trang của vai trò', async () => {
    server.use(http.post('/api/v1/auth/login', () => HttpResponse.json({ accessToken: 'tok', user: employerUser })));
    const { router } = renderWithProviders(<LoginPage />, { route: '/dang-nhap?redirect=%2F%2Fevil.com' });
    await fill('ntd@test.vn', 'abc12345');
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/nha-tuyen-dung/tin-tuyen-dung'));
  });
});
