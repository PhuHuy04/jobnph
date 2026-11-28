import type { AuthUser } from '@/api/schemas/auth';

export const candidateUser: AuthUser = { id: 1, email: 'uv@test.vn', role: 'CANDIDATE', fullName: 'Nguyễn Văn A', emailVerified: true };
export const employerUser: AuthUser = { id: 2, email: 'ntd@test.vn', role: 'EMPLOYER', fullName: 'Trần Thị B', emailVerified: true };
export const adminUser: AuthUser = { id: 3, email: 'admin@test.vn', role: 'ADMIN', fullName: 'Quản trị', emailVerified: true };

export const page = <T,>(items: T[], over: Partial<{ page: number; limit: number; total: number; totalPages: number }> = {}) => ({
  items,
  meta: { page: 1, limit: 20, total: items.length, totalPages: items.length ? 1 : 0, ...over },
});
