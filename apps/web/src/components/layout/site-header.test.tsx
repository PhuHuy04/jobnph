import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { candidateUser } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { SiteHeader } from './site-header';

describe('Header', () => {
  it('khách → có "Đăng nhập" và "Đăng ký"', () => {
    useAuthStore.getState().clear();
    renderWithProviders(<SiteHeader />);
    expect(screen.getAllByRole('link', { name: 'Đăng nhập' })[0]).toHaveAttribute('href', '/dang-nhap');
    expect(screen.getAllByRole('link', { name: 'Đăng ký' })[0]).toHaveAttribute('href', '/dang-ky');
  });

  it('đã đăng nhập → hiện tên; Đăng xuất gọi API, xóa phiên và về trang chủ', async () => {
    let loggedOut = 0;
    server.use(
      http.get('/api/v1/notifications/unread-count', () => HttpResponse.json({ count: 0 })),
      http.post('/api/v1/auth/logout', () => (loggedOut++, new HttpResponse(null, { status: 204 }))),
    );
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    const { router } = renderWithProviders(<SiteHeader />, { route: '/ung-vien/cv' });
    expect(screen.getByText('Nguyễn Văn A')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tài khoản' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Đăng xuất/ }));
    await vi.waitFor(() => expect(useAuthStore.getState().status).toBe('guest'));
    expect(loggedOut).toBe(1);
    expect(router.state.location.pathname).toBe('/');
  });
});
