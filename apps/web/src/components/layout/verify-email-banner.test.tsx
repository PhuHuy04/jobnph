import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { candidateUser } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { VerifyEmailBanner } from './verify-email-banner';

describe('Banner nhắc xác minh email', () => {
  it('chưa xác minh → có banner; bấm "Gửi lại email xác minh" gọi API và báo đã gửi', async () => {
    let called = 0;
    server.use(http.post('/api/v1/auth/resend-verification', () => (called++, new HttpResponse(null, { status: 204 }))));
    useAuthStore.getState().setSession({ accessToken: 't', user: { ...candidateUser, emailVerified: false } });
    renderWithProviders(<VerifyEmailBanner />);
    await userEvent.click(screen.getByRole('button', { name: 'Gửi lại email xác minh' }));
    expect(await screen.findByText(/Đã gửi lại email xác minh/)).toBeInTheDocument();
    expect(called).toBe(1);
  });

  it('API trả 429 → hiện message của API', async () => {
    server.use(http.post('/api/v1/auth/resend-verification', () => HttpResponse.json({ statusCode: 429, error: 'TOO_MANY_REQUESTS', message: 'Vui lòng đợi 1 phút' }, { status: 429 })));
    useAuthStore.getState().setSession({ accessToken: 't', user: { ...candidateUser, emailVerified: false } });
    renderWithProviders(<VerifyEmailBanner />);
    await userEvent.click(screen.getByRole('button', { name: 'Gửi lại email xác minh' }));
    expect(await screen.findByText('Vui lòng đợi 1 phút')).toBeInTheDocument();
  });

  it('đã xác minh → không có banner', () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    const { container } = renderWithProviders(<VerifyEmailBanner />);
    expect(container).toBeEmptyDOMElement();
  });
});
