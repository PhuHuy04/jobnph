import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { catalogHandlers } from '../../../test/msw/handlers';
import { renderWithProviders } from '../../../test/render';
import { jobCard, page } from '../../../test/fixtures';
import { HomePage } from './home-page';

describe('Trang chủ', () => {
  it('hiện việc mới nhất, ngành nghề; tìm "react" + Hà Nội → /viec-lam?q=react&provinceId=1', async () => {
    server.use(
      ...catalogHandlers,
      http.get('/api/v1/jobs', () => HttpResponse.json(page([jobCard()]))),
      http.get('/api/v1/companies', () => HttpResponse.json(page([]))),
    );
    const { router } = renderWithProviders(<HomePage />);
    expect(await screen.findByRole('article', { name: 'Kế toán tổng hợp' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Công nghệ thông tin' })).toHaveAttribute('href', '/viec-lam?categoryId=10');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Từ khóa' }), 'react');
    await userEvent.selectOptions(screen.getByLabelText('Tỉnh/Thành phố'), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
    await vi.waitFor(() => expect(router.state.location.pathname + router.state.location.search).toBe('/viec-lam?q=react&provinceId=1'));
  });
});
