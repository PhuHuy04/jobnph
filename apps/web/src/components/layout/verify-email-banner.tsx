import { useMutation } from '@tanstack/react-query';
import { MailWarning } from 'lucide-react';
import { resendVerification } from '@/api/endpoints/auth';
import { getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth-store';

/** Luật nghiệp vụ: phải xác minh email trước khi ứng tuyển / đăng tin → nhắc ngay đầu trang. */
export function VerifyEmailBanner() {
  const user = useAuthStore((s) => s.user);
  const resend = useMutation({ mutationFn: resendVerification });
  if (!user || user.emailVerified) return null;
  return (
    <div className="border-b border-amber-200 bg-amber-50">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2 text-sm text-amber-900">
        <MailWarning className="size-4 shrink-0" aria-hidden="true" />
        <span>
          Email <strong>{user.email}</strong> chưa được xác minh. Bạn cần xác minh để {user.role === 'EMPLOYER' ? 'tạo công ty và đăng tin' : 'ứng tuyển'}.
        </span>
        <Button size="sm" variant="outline" loading={resend.isPending} onClick={() => resend.mutate()}>
          Gửi lại email xác minh
        </Button>
        <span role="status" className="text-sm">
          {resend.isSuccess && 'Đã gửi lại email xác minh, vui lòng kiểm tra hộp thư.'}
          {resend.isError && <span className="text-red-700">{getErrorMessage(resend.error)}</span>}
        </span>
      </div>
    </div>
  );
}
