import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { apiError, catalogHandlers } from '../../../test/msw/handlers';
import { renderWithProviders } from '../../../test/render';
import { jobCard, page } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { JobSearchPage } from './job-search-page';

describe('Trang tìm việc', () => {
  let lastQuery: URLSearchParams;
  beforeEach(() => {
    useAuthStore.getState().clear();
    server.use(
      ...catalogHandlers,
      http.get('/api/v1/jobs', ({ request }) => {
        lastQuery = new URL(request.url).searchParams;
        return HttpResponse.json(page([jobCard()], { total: 45, totalPages: 3 }));
      }),
    );
  });

  it('?q=ke toan → gọi API với q, hiện tin, lương "15 - 19 triệu", tỉnh và tổng số', async () => {
    renderWithProviders(<JobSearchPage />, { route: '/viec-lam?q=ke%20toan' });
    const card = await screen.findByRole('article', { name: 'Kế toán tổng hợp' });
    expect(lastQuery.get('q')).toBe('ke toan');
    expect(lastQuery.get('limit')).toBe('20');
    expect(within(card).getByText('15 - 19 triệu')).toBeInTheDocument();
    expect(within(card).getByText('Thành phố Hà Nội')).toBeInTheDocument();
    expect(screen.getByText(/45/)).toBeInTheDocument();
  });

  it('chọn cấp bậc → URL có level, bỏ page về 1', async () => {
    const { router } = renderWithProviders(<JobSearchPage />, { route: '/viec-lam?page=2' });
    await screen.findByRole('article', { name: 'Kế toán tổng hợp' });
    await userEvent.selectOptions(screen.getByLabelText('Cấp bậc'), 'SENIOR');
    await vi.waitFor(() => expect(router.state.location.search).toBe('?level=SENIOR'));
    await vi.waitFor(() => expect(lastQuery.get('level')).toBe('SENIOR'));
  });

  it('gõ từ khóa rồi bấm Tìm kiếm → URL có q', async () => {
    const { router } = renderWithProviders(<JobSearchPage />, { route: '/viec-lam' });
    await userEvent.type(screen.getByRole('searchbox', { name: 'Từ khóa' }), 'react');
    await userEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
    await vi.waitFor(() => expect(router.state.location.search).toBe('?q=react'));
  });

  it('chuyển trang → URL có page=2', async () => {
    const { router } = renderWithProviders(<JobSearchPage />, { route: '/viec-lam?q=a' });
    await screen.findByRole('article', { name: 'Kế toán tổng hợp' });
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await vi.waitFor(() => expect(router.state.location.search).toBe('?q=a&page=2'));
  });

  it('không có kết quả → "Không tìm thấy việc làm phù hợp"', async () => {
    server.use(http.get('/api/v1/jobs', () => HttpResponse.json(page([]))));
    renderWithProviders(<JobSearchPage />, { route: '/viec-lam?q=zzz' });
    expect(await screen.findByText('Không tìm thấy việc làm phù hợp')).toBeInTheDocument();
  });

  it('API lỗi 500 → ErrorState, bấm "Thử lại" thì gọi lại API', async () => {
    let calls = 0;
    server.use(http.get('/api/v1/jobs', () => (calls++, apiError(500, 'Lỗi máy chủ'))));
    renderWithProviders(<JobSearchPage />, { route: '/viec-lam' });
    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));
    await vi.waitFor(() => expect(calls).toBeGreaterThanOrEqual(2));
  });
});
