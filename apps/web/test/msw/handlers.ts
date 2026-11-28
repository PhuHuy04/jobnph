import { http, HttpResponse } from 'msw';
import { categories, provinces } from '../fixtures';

/** Handler danh mục dùng chung (tỉnh, ngành) — trang nào có bộ lọc đều cần. */
export const catalogHandlers = [
  http.get('/api/v1/locations/provinces', () => HttpResponse.json(provinces)),
  http.get('/api/v1/locations/provinces/:id/wards', () => HttpResponse.json([{ id: 1001, name: 'Phường Ba Đình' }])),
  http.get('/api/v1/categories', () => HttpResponse.json(categories)),
  http.get('/api/v1/skills', () => HttpResponse.json([{ id: 1, name: 'Excel', slug: 'excel' }])),
];

export const apiError = (status: number, message: string, error = 'ERROR') =>
  HttpResponse.json({ statusCode: status, error, message }, { status });
