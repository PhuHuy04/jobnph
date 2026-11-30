import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Briefcase, UserRound } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { login, register } from '@/api/endpoints/auth';
import { getErrorMessage } from '@/api/errors';
import { homePathFor } from '@/app/home-path';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/cn';
import { registerSchema, type RegisterForm } from '@/lib/validation';
import { useAuthStore } from '@/stores/auth-store';
import { AuthCard, FormError } from './auth-card';

const ROLES = [
  { value: 'CANDIDATE', label: 'Ứng viên', desc: 'Tìm việc, ứng tuyển', icon: UserRound },
  { value: 'EMPLOYER', label: 'Nhà tuyển dụng', desc: 'Đăng tin, tìm ứng viên', icon: Briefcase },
] as const;

export function RegisterPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { status, user } = useAuthStore();
  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      role: params.get('vai-tro') === 'nha-tuyen-dung' ? 'EMPLOYER' : 'CANDIDATE',
    },
  });

  // Đăng ký xong tự đăng nhập luôn (backend /auth/register không trả token) → đỡ 1 bước cho người dùng
  const mutation = useMutation({
    mutationFn: async (raw: RegisterForm) => {
      const v = registerSchema.parse(raw);
      await register({ email: v.email, password: v.password, role: v.role, fullName: v.fullName });
      return login(v.email, v.password);
    },
    onSuccess: (session) => {
      useAuthStore.getState().setSession(session);
      navigate(homePathFor(session.user.role), { replace: true });
    },
  });

  const role = useWatch({ control: form.control, name: 'role' });

  if (status === 'authenticated' && user && !mutation.isSuccess) return <Navigate to={homePathFor(user.role)} replace />;

  const { errors } = form.formState;
  return (
    <AuthCard
      title="Tạo tài khoản"
      subtitle="Miễn phí, chỉ mất 1 phút"
      footer={
        <>
          Đã có tài khoản?{' '}
          <Link to="/dang-nhap" className="font-medium text-brand-700 hover:underline">
            Đăng nhập
          </Link>
        </>
      }
    >
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
        <FormError message={mutation.isError ? getErrorMessage(mutation.error) : null} />
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Bạn là</legend>
          <div className="grid grid-cols-2 gap-3">
            {ROLES.map((r) => (
              <label
                key={r.value}
                className={cn(
                  'flex cursor-pointer flex-col items-center rounded-xl border-2 p-3 text-center',
                  role === r.value ? 'border-brand-700 bg-brand-50' : 'border-slate-200 hover:border-slate-300',
                )}
              >
                <input type="radio" value={r.value} className="sr-only" {...form.register('role')} />
                <r.icon className={cn('size-6', role === r.value ? 'text-brand-700' : 'text-slate-400')} aria-hidden="true" />
                <span className="mt-1 text-sm font-semibold">{r.label}</span>
                <span className="text-xs text-slate-500">{r.desc}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Họ và tên" error={errors.fullName?.message}>
          <Input autoComplete="name" {...form.register('fullName')} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...form.register('email')} />
        </Field>
        <Field label="Mật khẩu" error={errors.password?.message} hint="Ít nhất 8 ký tự, gồm cả chữ và số">
          <Input type="password" autoComplete="new-password" {...form.register('password')} />
        </Field>
        <Field label="Nhập lại mật khẩu" error={errors.confirmPassword?.message}>
          <Input type="password" autoComplete="new-password" {...form.register('confirmPassword')} />
        </Field>
        <p className="text-xs text-slate-500">
          Bằng việc tạo tài khoản, bạn đồng ý với{' '}
          <Link to="/dieu-khoan-su-dung" className="text-brand-700 underline">Điều khoản sử dụng</Link> và{' '}
          <Link to="/chinh-sach-bao-mat" className="text-brand-700 underline">Chính sách bảo mật</Link>.
        </p>
        <Button type="submit" variant="accent" className="w-full" loading={mutation.isPending}>
          Tạo tài khoản
        </Button>
      </form>
    </AuthCard>
  );
}
