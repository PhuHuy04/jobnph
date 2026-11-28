import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { login } from '@/api/endpoints/auth';
import { getErrorMessage } from '@/api/errors';
import { homePathFor } from '@/app/home-path';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { safeRedirect } from '@/lib/safe-redirect';
import { loginSchema, type LoginForm } from '@/lib/validation';
import { useAuthStore } from '@/stores/auth-store';
import { AuthCard, FormError } from './auth-card';

export function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { status, user } = useAuthStore();
  const redirect = params.get('redirect');
  const form = useForm<LoginForm>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const mutation = useMutation({
    mutationFn: (v: LoginForm) => login(loginSchema.parse(v).email, v.password),
    onSuccess: (session) => {
      useAuthStore.getState().setSession(session);
      navigate(safeRedirect(redirect, homePathFor(session.user.role)), { replace: true });
    },
  });

  // Đã đăng nhập mà vẫn vào trang này → chuyển đi luôn
  if (status === 'authenticated' && user && !mutation.isSuccess) {
    return <Navigate to={safeRedirect(redirect, homePathFor(user.role))} replace />;
  }

  const { errors } = form.formState;
  return (
    <AuthCard
      title="Đăng nhập"
      subtitle="Chào mừng bạn quay lại JobNPH"
      footer={
        <>
          Chưa có tài khoản?{' '}
          <Link to="/dang-ky" className="font-medium text-brand-700 hover:underline">
            Đăng ký ngay
          </Link>
        </>
      }
    >
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
        <FormError message={mutation.isError ? getErrorMessage(mutation.error) : null} />
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...form.register('email')} />
        </Field>
        <Field label="Mật khẩu" error={errors.password?.message}>
          <Input type="password" autoComplete="current-password" {...form.register('password')} />
        </Field>
        <div className="text-right">
          <Link to="/quen-mat-khau" className="text-sm text-brand-700 hover:underline">
            Quên mật khẩu?
          </Link>
        </div>
        <Button type="submit" className="w-full" loading={mutation.isPending}>
          Đăng nhập
        </Button>
      </form>
    </AuthCard>
  );
}
