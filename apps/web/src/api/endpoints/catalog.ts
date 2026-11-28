import { api } from '../client';
import type { Category, Province, Skill, Ward } from '../schemas/catalog';

export const getProvinces = () => api.get<Province[]>('/locations/provinces').then((r) => r.data);
export const getWards = (provinceId: number) =>
  api.get<Ward[]>(`/locations/provinces/${provinceId}/wards`).then((r) => r.data);
export const getCategories = () => api.get<Category[]>('/categories').then((r) => r.data);
export const getSkills = (q?: string) => api.get<Skill[]>('/skills', { params: { q: q || undefined } }).then((r) => r.data);
