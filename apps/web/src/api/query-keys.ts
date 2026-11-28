/**
 * Khóa cache của TanStack Query — gom 1 chỗ để invalidate đúng và không gõ sai.
 * Quy ước: mảng từ chung → riêng, vd ['employer','applicants',jobId,{status}].
 * invalidateQueries({ queryKey: qk.me.all }) xóa mọi cache bắt đầu bằng ['me'].
 */
export const qk = {
  catalog: {
    provinces: ['catalog', 'provinces'] as const,
    wards: (provinceId: number) => ['catalog', 'wards', provinceId] as const,
    categories: ['catalog', 'categories'] as const,
    skills: (q: string) => ['catalog', 'skills', q] as const,
  },
  jobs: {
    all: ['jobs'] as const,
    search: (params: object) => ['jobs', 'search', params] as const,
    detail: (slug: string) => ['jobs', 'detail', slug] as const,
    related: (slug: string) => ['jobs', 'related', slug] as const,
  },
  companies: {
    list: (params: object) => ['companies', 'list', params] as const,
    detail: (slug: string) => ['companies', 'detail', slug] as const,
    reviews: (slug: string, params: object) => ['companies', 'reviews', slug, params] as const,
  },
  me: {
    all: ['me'] as const,
    profile: ['me', 'profile'] as const,
    cvs: ['me', 'cvs'] as const,
    cv: (id: number) => ['me', 'cv', id] as const,
    applications: (params: object) => ['me', 'applications', params] as const,
    application: (id: number) => ['me', 'application', id] as const,
    appliedIds: ['me', 'applied-ids'] as const,
    savedIds: ['me', 'saved-ids'] as const,
    saved: (params: object) => ['me', 'saved', params] as const,
    interviews: ['me', 'interviews'] as const,
    review: (companyId: number) => ['me', 'review', companyId] as const,
    followIds: ['me', 'follow-ids'] as const,
    follows: (params: object) => ['me', 'follows', params] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    list: (params: object) => ['notifications', 'list', params] as const,
    unread: ['notifications', 'unread'] as const,
  },
  employer: {
    all: ['employer'] as const,
    company: ['employer', 'company'] as const,
    jobs: (params: object) => ['employer', 'jobs', params] as const,
    job: (id: number) => ['employer', 'job', id] as const,
    applicants: (jobId: number, params: object) => ['employer', 'applicants', jobId, params] as const,
    application: (id: number) => ['employer', 'application', id] as const,
    interviews: (params: object) => ['employer', 'interviews', params] as const,
    stats: (days: number) => ['employer', 'stats', days] as const,
  },
  admin: {
    all: ['admin'] as const,
    companies: (params: object) => ['admin', 'companies', params] as const,
    jobs: (params: object) => ['admin', 'jobs', params] as const,
    job: (id: number) => ['admin', 'job', id] as const,
    users: (params: object) => ['admin', 'users', params] as const,
    reviews: (params: object) => ['admin', 'reviews', params] as const,
    stats: (days: number) => ['admin', 'stats', days] as const,
  },
};
