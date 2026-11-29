import { act, fireEvent, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { AnnouncementBar, ROTATE_MS } from './announcement-bar';

const items = [
  { tag: 'Mới', tone: 'accent' as const, text: 'Tin thứ nhất', to: '/a', cta: 'Xem' },
  { tag: 'Hot', tone: 'green' as const, text: '{jobs} việc làm từ {companies} công ty' },
];

describe('Thanh thông báo', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    server.use(
      http.get('/api/v1/jobs', () => HttpResponse.json({ ...page([]), meta: { ...page([]).meta, total: 2550 } })),
      http.get('/api/v1/companies', () => HttpResponse.json({ ...page([]), meta: { ...page([]).meta, total: 190 } })),
    );
  });
  afterEach(() => vi.useRealTimers());

  it('tự chuyển tin sau 5 giây, điền số liệu thật; di chuột vào thì dừng', async () => {
    renderWithProviders(<AnnouncementBar items={items} />);
    const bar = screen.getByRole('region', { name: 'Thông báo' });
    expect(bar).toHaveTextContent('Tin thứ nhất');

    await act(() => vi.advanceTimersByTimeAsync(ROTATE_MS));
    expect(await screen.findByText('2.550 việc làm từ 190 công ty')).toBeInTheDocument();

    fireEvent.mouseEnter(bar);
    await act(() => vi.advanceTimersByTimeAsync(ROTATE_MS * 3));
    expect(bar).toHaveTextContent('2.550 việc làm');

    fireEvent.mouseLeave(bar);
    await act(() => vi.advanceTimersByTimeAsync(ROTATE_MS));
    expect(bar).toHaveTextContent('Tin thứ nhất');
  });

  it('nút trước / sau chuyển tin ngay', async () => {
    renderWithProviders(<AnnouncementBar items={items} />);
    fireEvent.click(screen.getByRole('button', { name: 'Thông báo sau' }));
    expect(screen.getByRole('region', { name: 'Thông báo' })).toHaveTextContent('2/2');
    fireEvent.click(screen.getByRole('button', { name: 'Thông báo trước' }));
    expect(screen.getByRole('region', { name: 'Thông báo' })).toHaveTextContent('1/2');
  });
});
