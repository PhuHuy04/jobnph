import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { employerUser } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { RegisterPage } from './register-page';

describe('Trang đăng ký', () => {
  it('đăng ký NTD → gọi register rồi tự đăng nhập, về trang NTD', async () => {
    const calls: string[] = [];
    let regBody: unknown;
    server.use(
      http.post('/api/v1/auth/register', async ({ request }) => {
        calls.push('register');
        regBody = await request.json();
        return HttpResponse.json({ id: 2, email: 'ntd@test.vn', role: 'EMPLOYER' }, { status: 201 });
      }),
      http.post('/api/v1/auth/login', () => (calls.push('login'), HttpResponse.json({ accessToken: 't', user: { ...employerUser, emailVerified: false } }))),
    );
    useAuthStore.getState().clear();
    const { router } = renderWithProviders(<RegisterPage />);
    await userEvent.click(screen.getByRole('radio', { name: /Nhà tuyển dụng/ }));
    await userEvent.type(screen.getByLabelText(/Họ và tên/), 'Trần Thị B');
    await userEvent.type(screen.getByLabelText(/^Email/), 'ntd@test.vn');
    await userEvent.type(screen.getByLabelText(/^Mật khẩu/), 'abc12345');
    await userEvent.type(screen.getByLabelText(/Nhập lại mật khẩu/), 'abc12345');
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/nha-tuyen-dung/tin-tuyen-dung'));
    expect(calls).toEqual(['register', 'login']);
    expect(regBody).toEqual({ email: 'ntd@test.vn', password: 'abc12345', role: 'EMPLOYER', fullName: 'Trần Thị B' });
  });

  it('?vai-tro=nha-tuyen-dung → chọn sẵn Nhà tuyển dụng', () => {
    useAuthStore.getState().clear();
    renderWithProviders(<RegisterPage />, { route: '/dang-ky?vai-tro=nha-tuyen-dung' });
    expect(screen.getByRole('radio', { name: /Nhà tuyển dụng/ })).toBeChecked();
  });

  it('email đã tồn tại (409) → hiện message của API', async () => {
    server.use(http.post('/api/v1/auth/register', () => HttpResponse.json({ statusCode: 409, error: 'CONFLICT', message: 'Email đã được sử dụng' }, { status: 409 })));
    useAuthStore.getState().clear();
    renderWithProviders(<RegisterPage />);
    await userEvent.type(screen.getByLabelText(/Họ và tên/), 'Nguyễn A');
    await userEvent.type(screen.getByLabelText(/^Email/), 'a@test.vn');
    await userEvent.type(screen.getByLabelText(/^Mật khẩu/), 'abc12345');
    await userEvent.type(screen.getByLabelText(/Nhập lại mật khẩu/), 'abc12345');
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await screen.findByText('Email đã được sử dụng')).toBeInTheDocument();
  });
});
