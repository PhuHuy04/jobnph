import { z } from 'zod';

/** Các tập giá trị nghiệp vụ — trùng `apps/api/src/common/enums.ts`. */
export const UserRole = z.enum(['CANDIDATE', 'EMPLOYER', 'ADMIN']);
export type UserRole = z.infer<typeof UserRole>;

export const UserStatus = z.enum(['ACTIVE', 'LOCKED']);
export type UserStatus = z.infer<typeof UserStatus>;

export const CompanyVerifyStatus = z.enum(['PENDING', 'VERIFIED', 'REJECTED']);
export type CompanyVerifyStatus = z.infer<typeof CompanyVerifyStatus>;

export const CompanyMemberRole = z.enum(['OWNER', 'RECRUITER']);

export const CompanySize = z.enum(['1-9', '10-49', '50-199', '200-499', '500-999', '1000+']);
export type CompanySize = z.infer<typeof CompanySize>;

export const JobStatus = z.enum(['DRAFT', 'PENDING', 'PUBLISHED', 'REJECTED', 'CLOSED', 'EXPIRED']);
export type JobStatus = z.infer<typeof JobStatus>;

export const JobLevel = z.enum(['INTERN', 'FRESHER', 'JUNIOR', 'MIDDLE', 'SENIOR', 'LEADER', 'MANAGER']);
export type JobLevel = z.infer<typeof JobLevel>;

export const WorkType = z.enum(['FULL_TIME', 'PART_TIME', 'REMOTE', 'HYBRID', 'FREELANCE']);
export type WorkType = z.infer<typeof WorkType>;

export const ApplicationStatus = z.enum(['APPLIED', 'VIEWED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED', 'WITHDRAWN']);
export type ApplicationStatus = z.infer<typeof ApplicationStatus>;

export const CvType = z.enum(['UPLOAD', 'BUILDER']);
export type CvType = z.infer<typeof CvType>;

export const Gender = z.enum(['MALE', 'FEMALE', 'OTHER']);
export type Gender = z.infer<typeof Gender>;
