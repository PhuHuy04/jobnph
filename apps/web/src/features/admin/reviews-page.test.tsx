import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUser, page } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { AdminReviewsPage } from './reviews-page';

const row = (id: number, over: Record<string, unknown> = {}) => ({
  id, rating: 1, title: `Bài số ${id}`, pros: 'Không có gì tốt cả', cons: 'Rất tệ, đừng vào', isAnonymous: true, isHidden: false, hiddenReason: null,
  createdAt: '2026-11-20T10:00:00.000Z', company: { id: 7, name: 'Công ty An Phát', slug: 'an-phat' }, author: { id: 9, fullName: 'Lê C', email: 'c@test.vn' }, ...over,
});

describe('Admin — kiểm duyệt đánh giá', () => {
  beforeEach(() => useAuthStore.getState().setSession({ accessToken: 't', user: adminUser }));

  it('ẩn đánh giá: lý do < 5 ký tự không gửi được; hợp lệ → POST hide { reason }', async () => {
    let hidden: unknown;
    server.use(
      http.get('/api/v1/admin/reviews', () => HttpResponse.json(page([row(1)]))),
      http.post('/api/v1/admin/reviews/:id/hide', async ({ request, params }) => ((hidden = { id: params.id, ...(await request.json() as object) }), HttpResponse.json({}))),
    );
    renderWithProviders(<AdminReviewsPage />);
    expect(await screen.findByText('Bài số 1')).toBeInTheDocument();
    expect(screen.getByText(/c@test.vn/)).toBeInTheDocument(); // admin thấy tác giả thật kể cả ẩn danh
    await userEvent.click(screen.getByRole('button', { name: 'Ẩn' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox'), 'abc');
    expect(within(dialog).getByRole('button', { name: 'Ẩn đánh giá' })).toBeDisabled();
    await userEvent.type(within(dialog).getByRole('textbox'), ' xúc phạm');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ẩn đánh giá' }));
    await vi.waitFor(() => expect(hidden).toEqual({ id: '1', reason: 'abc xúc phạm' }));
  });

  it('tab "Đã ẩn" → gọi hidden=true, hiện lý do và nút "Bỏ ẩn"', async () => {
    const hiddenParams: (string | null)[] = [];
    let unhid = '';
    server.use(
      http.get('/api/v1/admin/reviews', ({ request }) => {
        const h = new URL(request.url).searchParams.get('hidden');
        hiddenParams.push(h);
        return HttpResponse.json(page(h === 'true' ? [row(2, { isHidden: true, hiddenReason: 'Spam quảng cáo' })] : [row(1)]));
      }),
      http.post('/api/v1/admin/reviews/:id/unhide', ({ params }) => ((unhid = String(params.id)), HttpResponse.json({}))),
    );
    renderWithProviders(<AdminReviewsPage />);
    await screen.findByText('Bài số 1');
    await userEvent.click(screen.getByRole('button', { name: 'Đã ẩn' }));
    expect(await screen.findByText('Lý do ẩn: Spam quảng cáo')).toBeInTheDocument();
    expect(hiddenParams).toEqual(['false', 'true']);
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ ẩn' }));
    await vi.waitFor(() => expect(unhid).toBe('2'));
  });
});
