import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { jobCard, page } from '../../../../test/fixtures';
import { catalogHandlers } from '../../../../test/msw/handlers';
import { server } from '../../../../test/msw/server';
import { renderWithProviders } from '../../../../test/render';
import { FeaturedJobs } from './featured-jobs';

describe('Việc làm nổi bật (trang chủ)', () => {
  it('lọc nhanh theo tỉnh / mức lương gửi đúng tham số; dùng phân trang chung (số trang)', async () => {
    const urls: URLSearchParams[] = [];
    server.use(
      ...catalogHandlers,
      http.get('/api/v1/jobs', ({ request }) => {
        urls.push(new URL(request.url).searchParams);
        return HttpResponse.json({ ...page([jobCard({ viewCount: 3000 })]), meta: { page: 1, limit: 12, total: 30, totalPages: 3 } });
      }),
    );
    renderWithProviders(<FeaturedJobs />);
    const list = await screen.findByRole('list', { name: 'Danh sách việc làm nổi bật' });
    expect(list).toHaveTextContent('Kế toán tổng hợp');
    expect(list).toHaveTextContent('Hot'); // nhiều lượt xem
    const pager = screen.getByRole('navigation', { name: 'Phân trang việc làm nổi bật' });
    expect(within(pager).getByRole('button', { name: '1' })).toHaveAttribute('aria-current', 'page');
    expect(within(pager).getByRole('button', { name: '3' })).toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: 'Hà Nội' }));
    await vi.waitFor(() => expect(urls.at(-1)!.get('provinceId')).toBe('1'));

    await userEvent.selectOptions(screen.getByLabelText('Lọc việc làm nổi bật theo'), 'salary');
    await userEvent.click(screen.getByRole('button', { name: 'Từ 20 triệu' }));
    await vi.waitFor(() => expect(urls.at(-1)!.get('salaryMin')).toBe('20000000'));
    expect(urls.at(-1)!.get('provinceId')).toBeNull();
    expect(screen.getByRole('link', { name: /Xem tất cả/ })).toHaveAttribute('href', '/viec-lam?salaryMin=20000000');

    await userEvent.click(within(pager).getByRole('button', { name: 'Trang sau' }));
    await vi.waitFor(() => expect(urls.at(-1)!.get('page')).toBe('2'));
  });
});
