import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { candidateUser, employerUser } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { FollowButton } from './follow-button';

describe('Nút theo dõi công ty', () => {
  it('ứng viên chưa theo dõi → bấm: đổi ngay thành "Đang theo dõi" (optimistic) + PUT; bấm lại → DELETE', async () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    const calls: string[] = [];
    let ids: number[] = [];
    server.use(
      http.get('/api/v1/follows/mine/ids', () => HttpResponse.json(ids)),
      http.put('/api/v1/companies/:id/follow', async ({ params }) => (calls.push(`PUT ${params.id}`), (ids = [7]), await delay(50), new HttpResponse(null, { status: 204 }))),
      http.delete('/api/v1/companies/:id/follow', ({ params }) => (calls.push(`DELETE ${params.id}`), (ids = []), new HttpResponse(null, { status: 204 }))),
    );
    renderWithProviders(<FollowButton companyId={7} />);
    const btn = await screen.findByRole('button', { name: 'Theo dõi' });
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(btn);
    expect(screen.getByRole('button', { name: 'Đang theo dõi' })).toHaveAttribute('aria-pressed', 'true');
    await vi.waitFor(() => expect(calls).toEqual(['PUT 7']));
    // Chờ lệnh trước xong (nút hết "bận") rồi mới bấm tiếp.
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Đang theo dõi' })).not.toHaveAttribute('aria-busy'));
    await userEvent.click(screen.getByRole('button', { name: 'Đang theo dõi' }));
    await vi.waitFor(() => expect(calls).toEqual(['PUT 7', 'DELETE 7']));
    expect(await screen.findByRole('button', { name: 'Theo dõi' })).toBeInTheDocument();
  });

  it('bấm liên tục trong lúc đang gửi → chỉ 1 lệnh, không bật/tắt chồng chéo', async () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    const calls: string[] = [];
    let ids: number[] = [];
    server.use(
      http.get('/api/v1/follows/mine/ids', () => HttpResponse.json(ids)),
      http.put('/api/v1/companies/:id/follow', async () => (calls.push('PUT'), (ids = [7]), await delay(200), new HttpResponse(null, { status: 204 }))),
      http.delete('/api/v1/companies/:id/follow', () => (calls.push('DELETE'), new HttpResponse(null, { status: 204 }))),
    );
    renderWithProviders(<FollowButton companyId={7} />);
    const btn = await screen.findByRole('button', { name: 'Theo dõi' });
    await userEvent.click(btn);
    await userEvent.click(screen.getByRole('button', { name: 'Đang theo dõi' }));
    await userEvent.click(screen.getByRole('button', { name: 'Đang theo dõi' }));
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Đang theo dõi' })).not.toHaveAttribute('aria-busy'));
    expect(calls).toEqual(['PUT']);
  });

  it('API lỗi → trả lại trạng thái cũ và báo lỗi', async () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    server.use(
      http.get('/api/v1/follows/mine/ids', () => HttpResponse.json([])),
      http.put('/api/v1/companies/:id/follow', () => HttpResponse.json({ statusCode: 404, error: 'NOT_FOUND', message: 'Không tìm thấy công ty' }, { status: 404 })),
    );
    renderWithProviders(<FollowButton companyId={7} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Theo dõi' }));
    expect(await screen.findByRole('button', { name: 'Theo dõi' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('khách → bấm chuyển tới đăng nhập kèm redirect; NTD → không hiện nút', async () => {
    useAuthStore.getState().clear();
    const { router, unmount } = renderWithProviders(<FollowButton companyId={7} />, { route: '/cong-ty/abc', extraRoutes: [{ path: '/dang-nhap', element: <p>Trang đăng nhập</p> }] });
    await userEvent.click(screen.getByRole('button', { name: 'Theo dõi' }));
    expect(await screen.findByText('Trang đăng nhập')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?redirect=%2Fcong-ty%2Fabc');
    unmount();
    useAuthStore.getState().setSession({ accessToken: 't', user: employerUser });
    renderWithProviders(<FollowButton companyId={7} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
