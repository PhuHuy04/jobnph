import { Navigate, Outlet, useLocation } from 'react-router';
import type { UserRole } from '@/api/schemas/enums';
import { FullPageSpinner } from '@/components/ui/states';
import { ForbiddenPage } from '@/features/public/forbidden-page';
import { useAuthStore } from '@/stores/auth-store';

/**
 * Chặn route theo đăng nhập + vai trò. Đây chỉ là lớp "trải nghiệm":
 * bảo mật thật nằm ở backend (JwtAuthGuard + RolesGuard + kiểm tra sở hữu trong service).
 */
export function ProtectedRoute({ roles }: { roles?: UserRole[] }) {
  const { status, user, leaveTo } = useAuthStore();
  const location = useLocation();
  if (status === 'unknown') return <FullPageSpinner />;
  if (status === 'guest' || !user) {
    // Rời đi chủ động (xóa tài khoản): đi thẳng tới trang đã chọn, không hỏi đăng nhập lại.
    if (leaveTo) return <Navigate to={leaveTo} replace />;
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/dang-nhap?redirect=${redirect}`} replace />;
  }
  if (roles && !roles.includes(user.role)) return <ForbiddenPage />;
  return <Outlet />;
}
