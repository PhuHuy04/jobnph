import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { candidateUser, notification, page } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { NotificationsPage } from './notifications-page';

describe('Trang thông báo', () => {
  it('bấm 1 thông báo chưa đọc → đánh dấu đã đọc và đi tới link do backend gắn', async () => {
    let readId: string | undefined;
    server.use(
      http.get('/api/v1/notifications', () => HttpResponse.json(page([notification()]))),
      http.post('/api/v1/notifications/:id/read', ({ params }) => ((readId = params.id as string), new HttpResponse(null, { status: 204 }))),
      http.get('/api/v1/notifications/unread-count', () => HttpResponse.json({ count: 0 })),
    );
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    const { router } = renderWithProviders(<NotificationsPage />, { route: '/ung-vien/thong-bao' });
    await userEvent.click(await screen.findByText('Hồ sơ của bạn đã vào danh sách phù hợp'));
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/ung-vien/viec-da-ung-tuyen/55'));
    expect(readId).toBe('900');
  });

  it('"Đánh dấu tất cả đã đọc" → POST read-all', async () => {
    let all = 0;
    server.use(
      http.get('/api/v1/notifications', () => HttpResponse.json(page([notification()]))),
      http.post('/api/v1/notifications/read-all', () => (all++, new HttpResponse(null, { status: 204 }))),
      http.get('/api/v1/notifications/unread-count', () => HttpResponse.json({ count: 0 })),
    );
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    renderWithProviders(<NotificationsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Đánh dấu tất cả đã đọc' }));
    await vi.waitFor(() => expect(all).toBe(1));
  });

  it('không có thông báo → trạng thái rỗng', async () => {
    server.use(http.get('/api/v1/notifications', () => HttpResponse.json(page([]))));
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    renderWithProviders(<NotificationsPage />);
    expect(await screen.findByText('Chưa có thông báo nào')).toBeInTheDocument();
  });
});
