import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { verifyEmail } from '@/api/endpoints/auth';
import { getErrorMessage } from '@/api/errors';
import { homePathFor } from '@/app/home-path';
import { buttonVariants } from '@/components/ui/button-variants';
import { FullPageSpinner } from '@/components/ui/states';
import { useAuthStore } from '@/stores/auth-store';
import { AuthCard } from './auth-card';

/** Mở từ link trong email: /xac-minh-email?token=... (link do backend sinh). */
export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const user = useAuthStore((s) => s.user);
  const mutation = useMutation({
    mutationFn: verifyEmail,
    onSuccess: () => {
      const u = useAuthStore.getState().user;
      if (u) useAuthStore.getState().setUser({ ...u, emailVerified: true });
    },
  });

  // Token chỉ dùng được 1 lần → chặn StrictMode gọi 2 lần (lần 2 sẽ báo "đã dùng")
  const sent = useRef(false);
  useEffect(() => {
    if (token && !sent.current) {
      sent.current = true;
      mutation.mutate(token);
    }
  }, [token, mutation]);

  const home = (
    <Link to={user ? homePathFor(user.role) : '/'} className={buttonVariants({ className: 'mt-6 w-full' })}>
      {user ? 'Tiếp tục' : 'Về trang chủ'}
    </Link>
  );

  if (!token) {
    return (
      <AuthCard title="Xác minh email">
        <Result ok={false} message="Liên kết không hợp lệ hoặc đã hết hạn." />
        {home}
      </AuthCard>
    );
  }
  if (mutation.isIdle || mutation.isPending) return <FullPageSpinner />;
  return (
    <AuthCard title="Xác minh email">
      {mutation.isSuccess ? <Result ok message={mutation.data.message} /> : <Result ok={false} message={getErrorMessage(mutation.error)} />}
      {home}
    </AuthCard>
  );
}

function Result({ ok, message }: { ok: boolean; message: string }) {
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <div role={ok ? 'status' : 'alert'} className="flex flex-col items-center text-center">
      <Icon className={ok ? 'size-12 text-emerald-600' : 'size-12 text-red-500'} aria-hidden="true" />
      <p className="mt-3 font-medium text-slate-800">{message}</p>
    </div>
  );
}
