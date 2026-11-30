import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderRoutes } from '../../test/render';
import { RouteError } from './route-error';

const routesThrowing = (error: unknown) => [
  {
    path: '/',
    errorElement: <RouteError />,
    loader: () => {
      throw error;
    },
    element: <p>OK</p>,
  },
];

describe('RouteError', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  it('mất mạng + trang chưa tải về → nói rõ là mất mạng, không tự tải lại', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderRoutes(routesThrowing(new TypeError('Failed to fetch dynamically imported module: /assets/x.js')), '/');
    expect(await screen.findByRole('heading', { name: 'Mất kết nối mạng' })).toBeInTheDocument();
    expect(screen.getByText(/chưa được tải về máy/)).toBeInTheDocument();
  });

  it('có mạng mà thiếu file (tab bản cũ) → báo có phiên bản mới', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    sessionStorage.setItem('jobnph:chunk-reload-at', String(Date.now())); // vừa tự tải lại → không tải tiếp
    renderRoutes(routesThrowing(new TypeError('Importing a module script failed.')), '/');
    expect(await screen.findByRole('heading', { name: 'Đã có phiên bản mới' })).toBeInTheDocument();
  });

  it('lỗi khác → thông báo chung', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderRoutes(routesThrowing(new Error('boom')), '/');
    expect(await screen.findByRole('heading', { name: 'Ôi, có lỗi rồi' })).toBeInTheDocument();
  });
});
