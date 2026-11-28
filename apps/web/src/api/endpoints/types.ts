import type { ApplicationStatus, CompanySize, CompanyVerifyStatus, Gender, JobLevel, JobStatus, UserRole, UserStatus, WorkType } from '../schemas/enums';

/** Kiểu body/params gửi lên — trùng DTO của backend. */
export type PageParams = { page?: number; limit?: number };

export type JobSearchParams = PageParams & {
  q?: string;
  categoryId?: number;
  provinceId?: number;
  salaryMin?: number;
  experienceMax?: number;
  level?: JobLevel;
  workType?: WorkType;
  companyId?: number;
  sort?: 'newest' | 'salary';
};

export type CompanySearchParams = PageParams & { q?: string; provinceId?: number };

export type RegisterBody = { email: string; password: string; role: 'CANDIDATE' | 'EMPLOYER'; fullName: string };

export type UpdateProfileBody = Partial<{
  fullName: string;
  phone: string;
  gender: Gender;
  dob: string;
  headline: string;
  provinceId: number;
  wardId: number;
  address: string;
  yearsExp: number;
  desiredSalary: number;
  openToWork: boolean;
}>;

export type AddressBody = { provinceId: number; wardId?: number; addressDetail: string };
export type CompanyBody = {
  taxCode: string;
  name: string;
  size?: CompanySize;
  website?: string;
  email?: string;
  phone?: string;
  description?: string;
};
export type CreateCompanyBody = CompanyBody & { addresses: AddressBody[] };

export type JobLocationBody = { provinceId: number; wardId?: number; address: string };
export type JobBody = {
  categoryId: number;
  title: string;
  description: string;
  requirement?: string;
  benefit?: string;
  level: JobLevel;
  experienceMin: number;
  quantity: number;
  salaryMin?: number;
  salaryMax?: number;
  salaryNegotiable?: boolean;
  workType: WorkType;
  qualification?: string;
  workingTime?: string;
  dueDate: string;
  locations: JobLocationBody[];
  skillIds?: number[];
};

export type ApplyBody = { jobId: number; cvId: number; coverLetter?: string };
export type EmployerJobParams = PageParams & { status?: JobStatus };
export type AdminJobParams = EmployerJobParams & { q?: string };
export type ApplicationParams = PageParams & { status?: ApplicationStatus };
export type AdminCompanyParams = CompanySearchParams & { status?: CompanyVerifyStatus };
export type AdminUserParams = PageParams & { role?: UserRole; status?: UserStatus; q?: string };
export type CategoryBody = { name: string; parentId?: number | null; sortOrder?: number };

/** POST /employer/applications/:id/interviews (scheduledAt là ISO UTC). */
export type InterviewBody = {
  scheduledAt: string;
  durationMinutes: number;
  mode: 'ONSITE' | 'ONLINE';
  locationOrLink: string;
  note?: string;
};
