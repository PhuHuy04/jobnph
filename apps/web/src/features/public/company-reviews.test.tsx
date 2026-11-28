import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { candidateUser, employerUser } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { CompanyReviews } from './company-reviews';

const review = (id: number, over: Record<string, unknown> = {}) => ({
  id, rating: 5, title: `Đánh giá số ${id}`, pros: 'Đồng nghiệp thân thiện', cons: 'Lương tăng chậm', authorName: 'Nguyễn Văn A', createdAt: '2026-11-20T10:00:00.000Z', modifiedAt: null, ...over,
});
const pageOf = (items: unknown[], summary = { avg: 4.3, count: 120, distribution: { 1: 6, 2: 6, 3: 12, 4: 36, 5: 60 } }) => ({
  items, meta: { page: 1, limit: 10, total: summary.count, totalPages: 12 }, summary,
});
const company = { id: 7, slug: 'cong-ty-an-phat', name: 'Công ty An Phát' };

describe('Khu đánh giá công ty', () => {
  it('tóm tắt 4.3/5 với 120 đánh giá, thanh 5 sao đúng tỉ lệ; ẩn danh hiện "Ẩn danh"; đổi sắp xếp → gọi lại API', async () => {
    useAuthStore.getState().clear();
    const sorts: (string | null)[] = [];
    server.use(
      http.get('/api/v1/companies/:slug/reviews', ({ request }) => {
        sorts.push(new URL(request.url).searchParams.get('sort'));
        return HttpResponse.json(pageOf([review(1), review(2, { authorName: 'Ẩn danh', rating: 3 })]));
      }),
    );
    renderWithProviders(<CompanyReviews company={company} />);
    expect(await screen.findByText('4.3')).toBeInTheDocument();
    expect(screen.getByText('120 đánh giá')).toBeInTheDocument();
    const five = screen.getByRole('meter', { name: '5 sao' });
    expect(five).toHaveAttribute('aria-valuenow', '60');
    expect(five).toHaveAttribute('aria-valuemax', '120');
    expect(screen.getByText('Ẩn danh')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Sắp xếp'), 'lowest');
    await vi.waitFor(() => expect(sorts.at(-1)).toBe('lowest'));
  });

  it('khách thấy link "Đăng nhập để đánh giá"; NTD không có nút; chưa có đánh giá → trạng thái rỗng', async () => {
    useAuthStore.getState().clear();
    server.use(http.get('/api/v1/companies/:slug/reviews', () => HttpResponse.json(pageOf([], { avg: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } }))));
    const { unmount } = renderWithProviders(<CompanyReviews company={company} />, { route: '/cong-ty/cong-ty-an-phat' });
    expect(await screen.findByText('Chưa có đánh giá nào')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Đăng nhập để đánh giá' })).toHaveAttribute('href', '/dang-nhap?redirect=%2Fcong-ty%2Fcong-ty-an-phat');
    unmount();
    useAuthStore.getState().setSession({ accessToken: 't', user: employerUser });
    renderWithProviders(<CompanyReviews company={company} />);
    expect(await screen.findByText('Chưa có đánh giá nào')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /đánh giá/i })).not.toBeInTheDocument();
  });

  it('ứng viên đã có đánh giá → nút "Sửa đánh giá của bạn" mở form điền sẵn; lưu → PATCH /reviews/:id', async () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    let patched: unknown;
    server.use(
      http.get('/api/v1/companies/:slug/reviews', () => HttpResponse.json(pageOf([review(1)]))),
      http.get('/api/v1/reviews/mine', () =>
        HttpResponse.json({ review: { id: 33, companyId: 7, rating: 4, title: 'Môi trường tốt', pros: 'Đồng nghiệp thân thiện', cons: 'Lương tăng chậm', isAnonymous: true, isHidden: false, hiddenReason: null, createdAt: '2026-11-20T10:00:00.000Z', modifiedAt: null } }),
      ),
      http.patch('/api/v1/reviews/33', async ({ request }) => ((patched = await request.json()), HttpResponse.json({}))),
    );
    renderWithProviders(<CompanyReviews company={company} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa đánh giá của bạn' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Tiêu đề')).toHaveValue('Môi trường tốt');
    expect(within(dialog).getByRole('radio', { name: '4 sao' })).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: /Ẩn danh/ })).toBeChecked();
    await userEvent.click(within(dialog).getByRole('radio', { name: '5 sao' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu đánh giá' }));
    await vi.waitFor(() => expect(patched).toEqual({ rating: 5, title: 'Môi trường tốt', pros: 'Đồng nghiệp thân thiện', cons: 'Lương tăng chậm', isAnonymous: true }));
  });

  it('đánh giá của mình đang bị ẩn → báo cho tác giả biết lý do', async () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    server.use(
      http.get('/api/v1/companies/:slug/reviews', () => HttpResponse.json(pageOf([]))),
      http.get('/api/v1/reviews/mine', () =>
        HttpResponse.json({ review: { id: 33, companyId: 7, rating: 1, title: 'Tệ', pros: 'xxxxxxxxxx', cons: 'xxxxxxxxxx', isAnonymous: false, isHidden: true, hiddenReason: 'Ngôn từ xúc phạm', createdAt: '2026-11-20T10:00:00.000Z', modifiedAt: null } }),
      ),
    );
    renderWithProviders(<CompanyReviews company={company} />);
    expect(await screen.findByText(/Đánh giá của bạn đang bị ẩn: Ngôn từ xúc phạm/)).toBeInTheDocument();
  });
});
