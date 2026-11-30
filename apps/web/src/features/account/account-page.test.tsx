import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { candidateUser, employerUser } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { AccountPage } from './account-page';

const openDialog = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Xóa tài khoản' }));
  return screen.getByRole('dialog');
};

describe('Trang Tài khoản & dữ liệu', () => {
  beforeEach(() => useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser }));

  it('hiện email, vai trò và hậu quả xóa đúng theo vai trò', () => {
    renderWithProviders(<AccountPage />);
    expect(screen.getByText(candidateUser.email)).toBeInTheDocument();
    expect(screen.getByText(/Hồ sơ ứng tuyển đang xử lý chuyển thành/)).toBeInTheDocument();
  });

  it('nhà tuyển dụng: nói rõ tin của công ty sẽ bị đóng', () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: employerUser });
    renderWithProviders(<AccountPage />);
    expect(screen.getByText(/các tin đang tuyển hoặc chờ duyệt của công ty bị đóng/)).toBeInTheDocument();
  });

  it('nút xóa chỉ bật khi có mật khẩu VÀ gõ đúng câu xác nhận', async () => {
    renderWithProviders(<AccountPage />);
    await openDialog();
    const confirmBtn = screen.getByRole('button', { name: 'Xóa vĩnh viễn' });
    expect(confirmBtn).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Mật khẩu hiện tại/), 'Matkhau123');
    expect(confirmBtn).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/để xác nhận/), 'xoa tai khoan');
    expect(confirmBtn).toBeEnabled();
  });

  it('sai mật khẩu → hiện lỗi của server, vẫn đăng nhập', async () => {
    server.use(
      http.delete('/api/v1/account', () =>
        HttpResponse.json({ statusCode: 401, error: 'UNAUTHORIZED', message: 'Mật khẩu không đúng' }, { status: 401 }),
      ),
    );
    renderWithProviders(<AccountPage />);
    await openDialog();
    await userEvent.type(screen.getByLabelText(/Mật khẩu hiện tại/), 'sai');
    await userEvent.type(screen.getByLabelText(/để xác nhận/), 'XOA TAI KHOAN');
    await userEvent.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }));
    expect(await screen.findByText('Mật khẩu không đúng')).toBeInTheDocument();
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('đúng → DELETE /account kèm mật khẩu, đăng xuất và hẹn về trang chủ', async () => {
    let body: unknown;
    server.use(
      http.delete('/api/v1/account', async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderWithProviders(<AccountPage />);
    await openDialog();
    await userEvent.type(screen.getByLabelText(/Mật khẩu hiện tại/), 'Matkhau123');
    await userEvent.type(screen.getByLabelText(/để xác nhận/), 'XOA TAI KHOAN');
    await userEvent.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }));
    await vi.waitFor(() => expect(useAuthStore.getState().status).toBe('guest'));
    expect(body).toEqual({ password: 'Matkhau123' });
    expect(useAuthStore.getState().leaveTo).toBe('/');
  });

  it('tải dữ liệu → gọi /account/export và tải file', async () => {
    const spy = vi.fn();
    server.use(http.get('/api/v1/account/export', () => (spy(), HttpResponse.json({ account: { email: candidateUser.email } }))));
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    renderWithProviders(<AccountPage />);
    await userEvent.click(screen.getByRole('button', { name: /Tải dữ liệu/ }));
    await vi.waitFor(() => expect(create).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledOnce();
  });
});
