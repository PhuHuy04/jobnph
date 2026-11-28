import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { candidateUser } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { ReviewDialog } from './review-dialog';

describe('Form viết đánh giá', () => {
  beforeEach(() => useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser }));

  it('không chọn sao / ưu điểm quá ngắn → báo lỗi, không gọi API', async () => {
    const spy = vi.fn();
    server.use(http.post('/api/v1/companies/7/reviews', () => (spy(), HttpResponse.json({}))));
    renderWithProviders(<ReviewDialog open onOpenChange={() => {}} companyId={7} />);
    await userEvent.type(screen.getByLabelText('Tiêu đề'), 'Môi trường tốt');
    await userEvent.type(screen.getByLabelText('Ưu điểm'), 'ngắn');
    await userEvent.click(screen.getByRole('button', { name: 'Gửi đánh giá' }));
    expect(await screen.findByText('Vui lòng chọn số sao')).toBeInTheDocument();
    expect(screen.getByText('Ưu điểm từ 10 đến 2000 ký tự')).toBeInTheDocument();
    expect(screen.getByText('Nhược điểm từ 10 đến 2000 ký tự')).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it('hợp lệ → POST /companies/:id/reviews; 409 → hiện thông báo của server', async () => {
    let body: unknown;
    server.use(
      http.post('/api/v1/companies/7/reviews', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ statusCode: 409, error: 'CONFLICT', message: 'Bạn đã đánh giá công ty này, hãy sửa đánh giá cũ' }, { status: 409 });
      }),
    );
    renderWithProviders(<ReviewDialog open onOpenChange={() => {}} companyId={7} />);
    await userEvent.click(screen.getByRole('radio', { name: '4 sao' }));
    await userEvent.type(screen.getByLabelText('Tiêu đề'), 'Môi trường tốt');
    await userEvent.type(screen.getByLabelText('Ưu điểm'), 'Đồng nghiệp thân thiện');
    await userEvent.type(screen.getByLabelText('Nhược điểm'), 'Lương tăng chậm quá');
    await userEvent.click(screen.getByRole('checkbox', { name: /Ẩn danh/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Gửi đánh giá' }));
    expect(await screen.findByText('Bạn đã đánh giá công ty này, hãy sửa đánh giá cũ')).toBeInTheDocument();
    expect(body).toEqual({ rating: 4, title: 'Môi trường tốt', pros: 'Đồng nghiệp thân thiện', cons: 'Lương tăng chậm quá', isAnonymous: true });
  });
});
