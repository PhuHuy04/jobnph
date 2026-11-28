import { api } from '../client';
import type { AdminUser } from '../schemas/admin';
import type { Paginated } from '../schemas/common';
import type { AdminCompanyRow } from '../schemas/companies';
import type { AdminJobRow, EmployerJobDetail } from '../schemas/jobs';
import type { AdminCompanyParams, AdminJobParams, AdminUserParams, CategoryBody } from './types';

export const getAdminCompanies = (params: AdminCompanyParams) =>
  api.get<Paginated<AdminCompanyRow>>('/admin/companies', { params }).then((r) => r.data);
export const verifyCompany = (id: number) => api.post(`/admin/companies/${id}/verify`).then((r) => r.data);
export const rejectCompany = (id: number, reason: string) =>
  api.post(`/admin/companies/${id}/reject`, { reason }).then((r) => r.data);

export const getAdminJobs = (params: AdminJobParams) =>
  api.get<Paginated<AdminJobRow>>('/admin/jobs', { params }).then((r) => r.data);
export const getAdminJob = (id: number) => api.get<EmployerJobDetail>(`/admin/jobs/${id}`).then((r) => r.data);
export const approveJob = (id: number) => api.post(`/admin/jobs/${id}/approve`).then((r) => r.data);
export const rejectJob = (id: number, reason: string) => api.post(`/admin/jobs/${id}/reject`, { reason }).then((r) => r.data);

export const getAdminUsers = (params: AdminUserParams) =>
  api.get<Paginated<AdminUser>>('/admin/users', { params }).then((r) => r.data);
export const lockUser = (id: number, reason: string) => api.post(`/admin/users/${id}/lock`, { reason }).then((r) => r.data);
export const unlockUser = (id: number) => api.post(`/admin/users/${id}/unlock`).then((r) => r.data);

export const createCategory = (body: CategoryBody) => api.post('/admin/categories', body).then((r) => r.data);
export const updateCategory = (id: number, body: Partial<CategoryBody>) =>
  api.patch(`/admin/categories/${id}`, body).then((r) => r.data);
export const deleteCategory = (id: number) => api.delete(`/admin/categories/${id}`).then(() => undefined);
export const createSkill = (name: string) => api.post('/admin/skills', { name }).then((r) => r.data);
export const updateSkill = (id: number, name: string) => api.patch(`/admin/skills/${id}`, { name }).then((r) => r.data);
export const deleteSkill = (id: number) => api.delete(`/admin/skills/${id}`).then(() => undefined);
