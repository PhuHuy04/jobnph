import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { candidateUser, employerUser } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { NotificationBell } from './notification-bell';

const unread = (count: number) => server.use(http.get('/api/v1/notifications/unread-count', () => HttpResponse.json({ count })));

describe('Chuông thông báo', () => {
  it('12 chưa đọc → hiện "9+" và dẫn tới trang thông báo của ứng viên', async () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    unread(12);
    renderWithProviders(<NotificationBell />);
    expect(await screen.findByText('9+')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Thông báo/ })).toHaveAttribute('href', '/ung-vien/thong-bao');
  });

  it('0 chưa đọc → không có số; NTD dẫn tới /nha-tuyen-dung/thong-bao', async () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: employerUser });
    unread(0);
    renderWithProviders(<NotificationBell />);
    const link = await screen.findByRole('link', { name: /Thông báo/ });
    expect(link).toHaveAttribute('href', '/nha-tuyen-dung/thong-bao');
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
});
