import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';

type Options = {
  /** URL ban đầu, vd '/viec-lam?q=ke+toan' */
  route?: string;
  /** Pattern của route chứa `ui`, vd '/viec-lam/:slug' */
  path?: string;
  /** Route phụ để kiểm tra điều hướng (vd trang đích sau khi đăng nhập) */
  extraRoutes?: RouteObject[];
};

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
}

/** Render 1 component trong đủ Provider như app thật: TanStack Query + React Router (bộ nhớ). */
export function renderWithProviders(ui: ReactElement, { route = '/', path = '*', extraRoutes = [] }: Options = {}) {
  const queryClient = makeQueryClient();
  const router = createMemoryRouter([{ path, element: ui }, ...extraRoutes], { initialEntries: [route] });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...utils, router, queryClient };
}

/** Render cả cây route (dùng khi test layout/route guard). */
export function renderRoutes(routes: RouteObject[], route = '/') {
  const queryClient = makeQueryClient();
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...utils, router, queryClient };
}
