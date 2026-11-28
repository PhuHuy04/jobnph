import { api } from '../client';
import type { Paginated } from '../schemas/common';
import type { CompanyCard, CompanyDetail } from '../schemas/companies';
import type { CompanySearchParams } from './types';

export const getCompanies = (params: CompanySearchParams) =>
  api.get<Paginated<CompanyCard>>('/companies', { params }).then((r) => r.data);
export const getCompany = (slug: string) =>
  api.get<CompanyDetail>(`/companies/${encodeURIComponent(slug)}`).then((r) => r.data);
