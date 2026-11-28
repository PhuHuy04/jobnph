import { api } from '../client';
import type { Paginated } from '../schemas/common';
import type { FollowedCompany } from '../schemas/companies';

export const followCompany = (id: number) => api.put(`/companies/${id}/follow`).then(() => undefined);
export const unfollowCompany = (id: number) => api.delete(`/companies/${id}/follow`).then(() => undefined);
export const getFollowedIds = () => api.get<number[]>('/follows/mine/ids').then((r) => r.data);
export const getFollowedCompanies = (params: { page: number; limit: number }) =>
  api.get<Paginated<FollowedCompany>>('/follows/mine', { params }).then((r) => r.data);
