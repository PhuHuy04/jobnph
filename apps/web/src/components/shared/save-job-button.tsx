import { Heart } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/errors';
import { useSavedIds, useToggleSave } from '@/hooks/use-candidate-ids';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/auth-store';

/** Nút lưu tin: khách → đi đăng nhập; ứng viên → lưu/bỏ lưu; vai trò khác → ẩn. */
export function SaveJobButton({ jobId, withLabel = false, className }: { jobId: number; withLabel?: boolean; className?: string }) {
  const { status, user } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: savedIds } = useSavedIds();
  const toggle = useToggleSave();

  if (status === 'authenticated' && user?.role !== 'CANDIDATE') return null;
  const saved = savedIds?.has(jobId) ?? false;

  const onClick = () => {
    if (status !== 'authenticated') {
      navigate(`/dang-nhap?redirect=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    // Đang gửi lần trước → bỏ qua (bấm liên tục không gửi lệnh bật/tắt chồng chéo, lệch trạng thái).
    if (toggle.isPending) return;
    toggle.mutate({ jobId, saved }, { onError: (e) => toast.error(getErrorMessage(e)) });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-busy={toggle.isPending || undefined}
      aria-pressed={saved}
      aria-label={saved ? 'Bỏ lưu tin' : 'Lưu tin'}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-sm font-medium transition-colors',
        saved ? 'border-accent-200 bg-accent-50 text-accent-600' : 'border-slate-300 bg-white text-slate-600 hover:text-accent-600',
        className,
      )}
    >
      <Heart className={cn('size-4', saved && 'fill-current')} aria-hidden="true" />
      {withLabel && (saved ? 'Đã lưu' : 'Lưu tin')}
    </button>
  );
}
