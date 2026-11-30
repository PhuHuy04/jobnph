import { BellPlus, Check } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/errors';
import { useFollowedIds, useToggleFollow } from '@/hooks/use-candidate-ids';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/auth-store';

/** Theo dõi công ty: khách → đăng nhập; ứng viên → theo dõi/bỏ (nhận thông báo khi có tin mới); vai trò khác → ẩn. */
export function FollowButton({ companyId, className }: { companyId: number; className?: string }) {
  const { status, user } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: ids } = useFollowedIds();
  const toggle = useToggleFollow();

  if (status === 'authenticated' && user?.role !== 'CANDIDATE') return null;
  const following = ids?.has(companyId) ?? false;
  const onClick = () => {
    if (status !== 'authenticated') {
      navigate(`/dang-nhap?redirect=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    // Đang gửi lần trước → bỏ qua (bấm liên tục không gửi lệnh bật/tắt chồng chéo, lệch trạng thái).
    if (toggle.isPending) return;
    toggle.mutate({ companyId, following }, { onError: (e) => toast.error(getErrorMessage(e)) });
  };
  return (
    <button
      type="button"
      onClick={onClick}
      aria-busy={toggle.isPending || undefined}
      aria-pressed={following}
      title={following ? 'Bỏ theo dõi' : 'Nhận thông báo khi công ty đăng tin mới'}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
        following ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-slate-300 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700',
        className,
      )}
    >
      {following ? <Check className="size-4" aria-hidden="true" /> : <BellPlus className="size-4" aria-hidden="true" />}
      {following ? 'Đang theo dõi' : 'Theo dõi'}
    </button>
  );
}
