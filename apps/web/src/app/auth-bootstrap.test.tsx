import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { StrictMode } from 'react';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/msw/server';
import { candidateUser } from '../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { AuthBootstrap } from './auth-bootstrap';

const Who = () => {
  const user = useAuthStore((s) => s.user);
  return <p>{user ? `Xin chào ${user.fullName}` : 'Khách'}</p>;
};

describe('AuthBootstrap — khôi phục phiên khi mở/tải lại trang', () => {
  it('cookie refresh còn hạn → đăng nhập lại im lặng', async () => {
    server.use(http.post('/api/v1/auth/session', () => HttpResponse.json({ accessToken: 'a', user: candidateUser })));
    render(<AuthBootstrap><Who /></AuthBootstrap>);
    expect(await screen.findByText('Xin chào Nguyễn Văn A')).toBeInTheDocument();
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('không có cookie / hết hạn → server trả null (không phải lỗi 401) → thành khách', async () => {
    server.use(http.post('/api/v1/auth/session', () => HttpResponse.json({ accessToken: null, user: null })));
    render(<AuthBootstrap><Who /></AuthBootstrap>);
    expect(await screen.findByText('Khách')).toBeInTheDocument();
    expect(useAuthStore.getState().status).toBe('guest');
  });

  it('máy chủ lỗi / mất mạng lúc mở trang → vẫn vào được web dưới dạng khách', async () => {
    server.use(http.post('/api/v1/auth/session', () => HttpResponse.error()));
    render(<AuthBootstrap><Who /></AuthBootstrap>);
    expect(await screen.findByText('Khách')).toBeInTheDocument();
  });

  it('StrictMode chạy effect 2 lần → POST /auth/session vẫn chỉ 1 lần', async () => {
    let calls = 0;
    server.use(http.post('/api/v1/auth/session', () => (calls++, HttpResponse.json({ accessToken: 'a', user: candidateUser }))));
    render(<StrictMode><AuthBootstrap><Who /></AuthBootstrap></StrictMode>);
    await screen.findByText('Xin chào Nguyễn Văn A');
    expect(calls).toBe(1);
  });

  it('trong lúc chờ server → hiện màn hình chờ, chưa render nội dung', () => {
    server.use(http.post('/api/v1/auth/session', () => new Promise(() => {})));
    render(<AuthBootstrap><Who /></AuthBootstrap>);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('Khách')).not.toBeInTheDocument();
  });
});
