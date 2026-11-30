import {
  Bell,
  Bookmark,
  Briefcase,
  Building2,
  CalendarDays,
  FileText,
  FolderTree,
  Heart,
  KeyRound,
  LayoutDashboard,
  Send,
  Star,
  Tags,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { UserRole } from '@/api/schemas/enums';

export type NavItem = { to: string; label: string; icon: LucideIcon };

/** Menu bên trái của từng khu — 1 nguồn dùng cho cả sidebar lẫn menu tài khoản. */
const NAV: Record<UserRole, NavItem[]> = {
  CANDIDATE: [
    { to: '/ung-vien/viec-da-ung-tuyen', label: 'Việc đã ứng tuyển', icon: Send },
    { to: '/ung-vien/viec-da-luu', label: 'Việc đã lưu', icon: Bookmark },
    { to: '/ung-vien/cong-ty-theo-doi', label: 'Công ty theo dõi', icon: Heart },
    { to: '/ung-vien/cv', label: 'CV của tôi', icon: FileText },
    { to: '/ung-vien/ho-so', label: 'Hồ sơ cá nhân', icon: UserRound },
    { to: '/ung-vien/thong-bao', label: 'Thông báo', icon: Bell },
    { to: '/ung-vien/tai-khoan', label: 'Tài khoản & dữ liệu', icon: KeyRound },
  ],
  EMPLOYER: [
    { to: '/nha-tuyen-dung', label: 'Tổng quan', icon: LayoutDashboard },
    { to: '/nha-tuyen-dung/tin-tuyen-dung', label: 'Tin tuyển dụng', icon: Briefcase },
    { to: '/nha-tuyen-dung/lich-phong-van', label: 'Lịch phỏng vấn', icon: CalendarDays },
    { to: '/nha-tuyen-dung/cong-ty', label: 'Hồ sơ công ty', icon: Building2 },
    { to: '/nha-tuyen-dung/thong-bao', label: 'Thông báo', icon: Bell },
    { to: '/nha-tuyen-dung/tai-khoan', label: 'Tài khoản & dữ liệu', icon: KeyRound },
  ],
  ADMIN: [
    { to: '/admin', label: 'Tổng quan', icon: LayoutDashboard },
    { to: '/admin/cong-ty', label: 'Duyệt công ty', icon: Building2 },
    { to: '/admin/tin-tuyen-dung', label: 'Duyệt tin', icon: Briefcase },
    { to: '/admin/danh-gia', label: 'Đánh giá', icon: Star },
    { to: '/admin/nguoi-dung', label: 'Người dùng', icon: Users },
    { to: '/admin/nganh-nghe', label: 'Ngành nghề', icon: FolderTree },
    { to: '/admin/ky-nang', label: 'Kỹ năng', icon: Tags },
  ],
};

export const navFor = (role: UserRole) => NAV[role];
