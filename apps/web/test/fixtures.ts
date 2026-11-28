import type { AuthUser } from '@/api/schemas/auth';

export const candidateUser: AuthUser = { id: 1, email: 'uv@test.vn', role: 'CANDIDATE', fullName: 'Nguyễn Văn A', emailVerified: true };
export const employerUser: AuthUser = { id: 2, email: 'ntd@test.vn', role: 'EMPLOYER', fullName: 'Trần Thị B', emailVerified: true };
export const adminUser: AuthUser = { id: 3, email: 'admin@test.vn', role: 'ADMIN', fullName: 'Quản trị', emailVerified: true };

export const page = <T,>(items: T[], over: Partial<{ page: number; limit: number; total: number; totalPages: number }> = {}) => ({
  items,
  meta: { page: 1, limit: 20, total: items.length, totalPages: items.length ? 1 : 0, ...over },
});

import type { JobCard, JobDetail } from '@/api/schemas/jobs';
import type { Category, Province } from '@/api/schemas/catalog';

export const provinces: Province[] = [
  { id: 1, name: 'Thành phố Hà Nội' },
  { id: 79, name: 'Thành phố Hồ Chí Minh' },
];
export const categories: Category[] = [
  { id: 10, name: 'Công nghệ thông tin', slug: 'cong-nghe-thong-tin', children: [{ id: 11, name: 'Lập trình Backend', slug: 'lap-trinh-backend', children: [] }] },
  { id: 20, name: 'Kế toán / Kiểm toán', slug: 'ke-toan-kiem-toan', children: [] },
];

export const jobCard = (over: Partial<JobCard> = {}): JobCard => ({
  id: 101,
  slug: 'ke-toan-tong-hop-101',
  title: 'Kế toán tổng hợp',
  salaryMin: 15_000_000,
  salaryMax: 19_000_000,
  salaryNegotiable: false,
  dueDate: '2099-12-31',
  publishedAt: '2026-11-28T10:00:00.000Z',
  level: 'JUNIOR',
  workType: 'FULL_TIME',
  experienceMin: 1,
  provinces: ['Thành phố Hà Nội'],
  company: { id: 5, name: 'Công ty TNHH An Phát', slug: 'cong-ty-tnhh-an-phat', logoUrl: null },
  ...over,
});

export const jobDetail = (over: Partial<JobDetail> = {}): JobDetail => ({
  id: 101,
  slug: 'ke-toan-tong-hop-101',
  title: 'Kế toán tổng hợp',
  salaryMin: 15_000_000,
  salaryMax: 19_000_000,
  salaryNegotiable: false,
  dueDate: '2099-12-31',
  publishedAt: '2026-11-28T10:00:00.000Z',
  viewCount: 10,
  createdAt: '2026-11-28T10:00:00.000Z',
  modifiedAt: '2026-11-28T10:00:00.000Z',
  description: '<p>Mô tả <strong>công việc</strong></p><script>window.__xss = 1</script>',
  requirement: '<ul><li>1 năm kinh nghiệm</li></ul>',
  benefit: null,
  level: 'JUNIOR',
  experienceMin: 1,
  quantity: 2,
  workType: 'FULL_TIME',
  qualification: 'Đại học',
  workingTime: 'Thứ 2 - Thứ 6',
  category: { id: 20, name: 'Kế toán / Kiểm toán', slug: 'ke-toan-kiem-toan' },
  company: { id: 5, name: 'Công ty TNHH An Phát', slug: 'cong-ty-tnhh-an-phat', logoUrl: null, size: '50-199', website: 'https://anphat.vn' },
  locations: [{ provinceId: 1, provinceName: 'Thành phố Hà Nội', wardId: null, wardName: null, address: '1 Láng Hạ' }],
  skills: [{ id: 1, name: 'Excel', slug: 'excel' }],
  ...over,
});
