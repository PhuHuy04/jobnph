import type {
  ApplicationStatus,
  CompanySize,
  CompanyVerifyStatus,
  Gender,
  JobLevel,
  JobStatus,
  UserRole,
  UserStatus,
  WorkType,
} from '@/api/schemas/enums';

/** Nhãn tiếng Việt cho mọi giá trị enum hiển thị trên giao diện. */
export const labels = {
  role: { CANDIDATE: 'Ứng viên', EMPLOYER: 'Nhà tuyển dụng', ADMIN: 'Quản trị viên' } satisfies Record<UserRole, string>,
  userStatus: { ACTIVE: 'Đang hoạt động', LOCKED: 'Đã khóa' } satisfies Record<UserStatus, string>,
  jobLevel: {
    INTERN: 'Thực tập sinh',
    FRESHER: 'Mới tốt nghiệp',
    JUNIOR: 'Nhân viên',
    MIDDLE: 'Chuyên viên',
    SENIOR: 'Chuyên viên cao cấp',
    LEADER: 'Trưởng nhóm',
    MANAGER: 'Quản lý',
  } satisfies Record<JobLevel, string>,
  workType: {
    FULL_TIME: 'Toàn thời gian',
    PART_TIME: 'Bán thời gian',
    REMOTE: 'Làm từ xa',
    HYBRID: 'Linh hoạt',
    FREELANCE: 'Tự do',
  } satisfies Record<WorkType, string>,
  jobStatus: {
    DRAFT: 'Nháp',
    PENDING: 'Chờ duyệt',
    PUBLISHED: 'Đang đăng',
    REJECTED: 'Bị từ chối',
    CLOSED: 'Đã đóng',
    EXPIRED: 'Hết hạn',
  } satisfies Record<JobStatus, string>,
  applicationStatus: {
    APPLIED: 'Đã nộp',
    VIEWED: 'NTD đã xem',
    SHORTLISTED: 'Phù hợp',
    INTERVIEW: 'Phỏng vấn',
    OFFERED: 'Mời làm việc',
    HIRED: 'Đã tuyển',
    REJECTED: 'Từ chối',
    WITHDRAWN: 'Đã rút',
  } satisfies Record<ApplicationStatus, string>,
  companyStatus: { PENDING: 'Đang chờ duyệt', VERIFIED: 'Đã xác minh', REJECTED: 'Bị từ chối' } satisfies Record<
    CompanyVerifyStatus,
    string
  >,
  companySize: {
    '1-9': '1 - 9 nhân viên',
    '10-49': '10 - 49 nhân viên',
    '50-199': '50 - 199 nhân viên',
    '200-499': '200 - 499 nhân viên',
    '500-999': '500 - 999 nhân viên',
    '1000+': 'Trên 1000 nhân viên',
  } satisfies Record<CompanySize, string>,
  gender: { MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' } satisfies Record<Gender, string>,
};

/** Danh sách [giá trị, nhãn] để đổ vào <select>. */
export const options = <K extends string>(map: Record<K, string>) => Object.entries(map) as [K, string][];
