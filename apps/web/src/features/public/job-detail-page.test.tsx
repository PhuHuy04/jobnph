import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { apiError } from '../../../test/msw/handlers';
import { renderWithProviders } from '../../../test/render';
import { candidateUser, employerUser, jobDetail } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { JobDetailPage } from './job-detail-page';

const opts = { route: '/viec-lam/ke-toan-tong-hop-101', path: '/viec-lam/:slug' };

describe('Trang chi tiết tin', () => {
  beforeEach(() => {
    server.use(
      http.get('/api/v1/jobs/:slug', () => HttpResponse.json(jobDetail())),
      http.get('/api/v1/jobs/:slug/related', () => HttpResponse.json([])),
      http.get('/api/v1/saved-jobs/ids', () => HttpResponse.json([])),
    );
  });

  it('hiện tiêu đề, công ty, lương; mô tả không chứa <script>', async () => {
    useAuthStore.getState().clear();
    const { container } = renderWithProviders(<JobDetailPage />, opts);
    expect(await screen.findByRole('heading', { level: 1, name: 'Kế toán tổng hợp' })).toBeInTheDocument();
    expect(screen.getAllByText('15 - 19 triệu')[0]).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Công ty TNHH An Phát/ })[0]).toHaveAttribute('href', '/cong-ty/cong-ty-tnhh-an-phat');
    expect(container.querySelector('script')).toBeNull();
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();
  });

  it('khách bấm "Ứng tuyển ngay" → sang đăng nhập kèm redirect về tin này', async () => {
    useAuthStore.getState().clear();
    const { router } = renderWithProviders(<JobDetailPage />, opts);
    await userEvent.click((await screen.findAllByRole('button', { name: 'Ứng tuyển ngay' }))[0]);
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/dang-nhap'));
    expect(router.state.location.search).toBe('?redirect=%2Fviec-lam%2Fke-toan-tong-hop-101');
  });

  it('đến từ thẻ xem nhanh (?ung-tuyen=1): khách → đăng nhập, quay lại vẫn mở hộp ứng tuyển', async () => {
    useAuthStore.getState().clear();
    const { router } = renderWithProviders(<JobDetailPage />, { ...opts, route: `${opts.route}?ung-tuyen=1` });
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/dang-nhap'));
    expect(router.state.location.search).toBe('?redirect=%2Fviec-lam%2Fke-toan-tong-hop-101%3Fung-tuyen%3D1');
  });

  it('?ung-tuyen=1 + ứng viên chưa nộp → mở sẵn hộp thoại; đóng thì bỏ tham số khỏi URL', async () => {
    server.use(
      http.get('/api/v1/applications/mine/job-ids', () => HttpResponse.json([])),
      http.get('/api/v1/cvs', () => HttpResponse.json([])),
    );
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    const { router } = renderWithProviders(<JobDetailPage />, { ...opts, route: `${opts.route}?ung-tuyen=1` });
    const dialog = await screen.findByRole('dialog', { name: 'Ứng tuyển' });
    expect(dialog).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(router.state.location.search).toBe(''));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('ứng viên đã nộp tin này → nút "Đã ứng tuyển" bị vô hiệu', async () => {
    server.use(http.get('/api/v1/applications/mine/job-ids', () => HttpResponse.json([101])));
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    renderWithProviders(<JobDetailPage />, opts);
    expect((await screen.findAllByRole('button', { name: 'Đã ứng tuyển' }))[0]).toBeDisabled();
  });

  it('NTD xem tin → không có nút ứng tuyển', async () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: employerUser });
    renderWithProviders(<JobDetailPage />, opts);
    await screen.findByRole('heading', { level: 1, name: 'Kế toán tổng hợp' });
    expect(screen.queryByRole('button', { name: 'Ứng tuyển ngay' })).not.toBeInTheDocument();
  });

  it('tin không tồn tại / đã đóng (404) → trang báo không tồn tại', async () => {
    server.use(http.get('/api/v1/jobs/:slug', () => apiError(404, 'Không tìm thấy tin tuyển dụng')));
    useAuthStore.getState().clear();
    renderWithProviders(<JobDetailPage />, opts);
    expect(await screen.findByText('Tin tuyển dụng không tồn tại hoặc đã đóng')).toBeInTheDocument();
  });
});
