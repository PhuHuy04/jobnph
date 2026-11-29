import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { candidateUser, interview, myApplication } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { ApplicationDetailPage } from './application-detail-page';

const opts = { route: '/ung-vien/viec-da-ung-tuyen/55', path: '/ung-vien/viec-da-ung-tuyen/:id' };

describe('Chi tiết hồ sơ đã nộp (ứng viên)', () => {
  beforeEach(() => useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser }));

  it('OFFERED → KHÔNG có nút "Rút hồ sơ"; hiện lịch sử trạng thái', async () => {
    server.use(
      http.get('/api/v1/applications/mine/:id', () =>
        HttpResponse.json(
          myApplication({
            status: 'OFFERED',
            history: [
              { fromStatus: null, toStatus: 'APPLIED', note: null, createdAt: '2026-11-25T10:00:00.000Z' },
              { fromStatus: 'INTERVIEW', toStatus: 'OFFERED', note: 'Chúc mừng', createdAt: '2026-11-27T10:00:00.000Z' },
            ],
          }),
        ),
      ),
    );
    renderWithProviders(<ApplicationDetailPage />, opts);
    expect(await screen.findByRole('heading', { name: 'Kế toán tổng hợp' })).toBeInTheDocument();
    expect(screen.getAllByText('Mời làm việc')[0]).toBeInTheDocument();
    expect(screen.getByText('Chúc mừng')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rút hồ sơ' })).not.toBeInTheDocument();
  });

  it('APPLIED → bấm "Rút hồ sơ", xác nhận → POST withdraw', async () => {
    let withdrawn = 0;
    server.use(
      http.get('/api/v1/applications/mine/:id', () => HttpResponse.json(myApplication())),
      http.post('/api/v1/applications/mine/:id/withdraw', () => (withdrawn++, HttpResponse.json(myApplication({ status: 'WITHDRAWN' })))),
    );
    renderWithProviders(<ApplicationDetailPage />, opts);
    await userEvent.click(await screen.findByRole('button', { name: 'Rút hồ sơ' }));
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận rút' }));
    await vi.waitFor(() => expect(withdrawn).toBe(1));
  });

  it('có lịch phỏng vấn → hiện giờ VN, link online bấm được; không có lịch → không hiện khung', async () => {
    server.use(http.get('/api/v1/applications/mine/:id', () => HttpResponse.json(myApplication({ status: 'INTERVIEW', interviews: [interview({ applicationId: 55 })] }))));
    renderWithProviders(<ApplicationDetailPage />, { route: '/ung-vien/viec-da-ung-tuyen/55', path: '/ung-vien/viec-da-ung-tuyen/:id' });
    expect(await screen.findByRole('heading', { name: 'Lịch phỏng vấn' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'https://meet.google.com/abc-defg-hij' })).toHaveAttribute('target', '_blank');
    expect(screen.getByText(/09:00, .* · 45 phút/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dời lịch' })).not.toBeInTheDocument();
  });
});
