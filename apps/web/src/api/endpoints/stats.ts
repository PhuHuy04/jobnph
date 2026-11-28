import { api } from '../client';
import type { AdminStats, EmployerStats, StatsDays } from '../schemas/stats';

export const getEmployerStats = (days: StatsDays) => api.get<EmployerStats>('/employer/stats', { params: { days } }).then((r) => r.data);
export const getAdminStats = (days: StatsDays) => api.get<AdminStats>('/admin/stats', { params: { days } }).then((r) => r.data);
