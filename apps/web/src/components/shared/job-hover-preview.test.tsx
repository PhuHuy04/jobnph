import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { jobCard, jobDetail } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { JobTile } from './job-tile';

describe('Xem nhanh khi di chuột lên tin', () => {
  it('di chuột lên tiêu đề → thẻ xem nhanh có mô tả + nút Ứng tuyển / Xem chi tiết', async () => {
    let detailCalls = 0;
    server.use(
      http.get('/api/v1/saved-jobs/ids', () => HttpResponse.json([])),
      http.get('/api/v1/jobs/:slug', () => (detailCalls++, HttpResponse.json(jobDetail({ description: '<p>Lập báo cáo thuế hằng tháng</p>' })))),
    );
    renderWithProviders(<JobTile job={jobCard({ dueDate: null })} />);
    expect(detailCalls).toBe(0); // chưa di chuột thì chưa tải chi tiết

    await userEvent.hover(screen.getByRole('link', { name: 'Kế toán tổng hợp' }));
    const card = await screen.findByLabelText('Xem nhanh: Kế toán tổng hợp', {}, { timeout: 3000 });
    expect(await screen.findByText('Lập báo cáo thuế hằng tháng')).toBeInTheDocument();
    expect(card).toHaveTextContent('15 - 19 triệu');
    expect(screen.getByRole('link', { name: 'Ứng tuyển' })).toHaveAttribute('href', '/viec-lam/ke-toan-tong-hop-101?ung-tuyen=1');
    expect(screen.getByRole('link', { name: 'Xem chi tiết' })).toHaveAttribute('href', '/viec-lam/ke-toan-tong-hop-101');
    expect(detailCalls).toBe(1);
  });
});

describe('Nhãn HOT / GẤP không lẫn vào tiêu đề tin', () => {
  it('tiêu đề <h3> chỉ chứa tên tin, nhãn nằm cạnh', () => {
    server.use(http.get('/api/v1/saved-jobs/ids', () => HttpResponse.json([])));
    renderWithProviders(<JobTile job={jobCard({ viewCount: 5000 })} />);
    expect(screen.getByText('Hot')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(/^Kế toán tổng hợp$/);
  });
});
