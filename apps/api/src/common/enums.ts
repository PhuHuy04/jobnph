/** Các tập giá trị nghiệp vụ. Giá trị lưu trong DB = tên (chuỗi). */

export enum UserRole {
  CANDIDATE = 'CANDIDATE',
  EMPLOYER = 'EMPLOYER',
  ADMIN = 'ADMIN',
}

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  LOCKED = 'LOCKED',
}

export enum EmailTokenType {
  VERIFY = 'VERIFY',
  RESET = 'RESET',
}

export enum CompanyVerifyStatus {
  PENDING = 'PENDING',
  VERIFIED = 'VERIFIED',
  REJECTED = 'REJECTED',
}

export enum CompanyMemberRole {
  OWNER = 'OWNER',
  RECRUITER = 'RECRUITER',
}

export enum CompanySize {
  S1_9 = '1-9',
  S10_49 = '10-49',
  S50_199 = '50-199',
  S200_499 = '200-499',
  S500_999 = '500-999',
  S1000_PLUS = '1000+',
}

export enum JobStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
  REJECTED = 'REJECTED',
  CLOSED = 'CLOSED',
  EXPIRED = 'EXPIRED',
}

export enum JobLevel {
  INTERN = 'INTERN',
  FRESHER = 'FRESHER',
  JUNIOR = 'JUNIOR',
  MIDDLE = 'MIDDLE',
  SENIOR = 'SENIOR',
  LEADER = 'LEADER',
  MANAGER = 'MANAGER',
}

export enum WorkType {
  FULL_TIME = 'FULL_TIME',
  PART_TIME = 'PART_TIME',
  REMOTE = 'REMOTE',
  HYBRID = 'HYBRID',
  FREELANCE = 'FREELANCE',
}

export enum ApplicationStatus {
  APPLIED = 'APPLIED',
  VIEWED = 'VIEWED',
  SHORTLISTED = 'SHORTLISTED',
  INTERVIEW = 'INTERVIEW',
  OFFERED = 'OFFERED',
  HIRED = 'HIRED',
  REJECTED = 'REJECTED',
  WITHDRAWN = 'WITHDRAWN',
}

export enum CvType {
  UPLOAD = 'UPLOAD',
  BUILDER = 'BUILDER',
}

export enum Gender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  OTHER = 'OTHER',
}
