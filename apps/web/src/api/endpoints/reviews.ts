import { api } from '../client';
import type { Paginated } from '../schemas/common';
import type { AdminReviewRow, MyReview, MyReviewResponse, PublicReviewsPage } from '../schemas/reviews';

export type ReviewSort = 'newest' | 'highest' | 'lowest';
export type ReviewBody = { rating: number; title: string; pros: string; cons: string; isAnonymous: boolean };

export const getCompanyReviews = (slug: string, params: { page: number; limit: number; sort: ReviewSort }) =>
  api.get<PublicReviewsPage>(`/companies/${encodeURIComponent(slug)}/reviews`, { params }).then((r) => r.data);
export const getMyReview = (companyId: number) =>
  api.get<MyReviewResponse>('/reviews/mine', { params: { companyId } }).then((r) => r.data.review);
export const createReview = (companyId: number, body: ReviewBody) =>
  api.post<MyReview>(`/companies/${companyId}/reviews`, body).then((r) => r.data);
export const updateReview = (id: number, body: Partial<ReviewBody>) => api.patch<MyReview>(`/reviews/${id}`, body).then((r) => r.data);
export const deleteReview = (id: number) => api.delete(`/reviews/${id}`).then(() => undefined);

// Admin
export type AdminReviewParams = { hidden: 'true' | 'false'; q?: string; page: number; limit: number };
export const getAdminReviews = (params: AdminReviewParams) =>
  api.get<Paginated<AdminReviewRow>>('/admin/reviews', { params }).then((r) => r.data);
export const hideReview = (id: number, reason: string) => api.post(`/admin/reviews/${id}/hide`, { reason }).then((r) => r.data);
export const unhideReview = (id: number) => api.post(`/admin/reviews/${id}/unhide`).then((r) => r.data);
