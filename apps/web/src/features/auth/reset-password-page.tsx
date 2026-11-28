import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { resetPassword } from '@/api/endpoints/auth';
import { getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { resetSchema, type ResetForm } from '@/lib/validation';
import { AuthCard, FormError } from './auth-card';

/** Mở từ link trong email: /dat-lai-mat-khau?token=... (link do backend sinh). */
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const form = useForm<ResetForm>({ resolver: zodResolver(resetSchema), defaultValues: { newPassword: '', confirmPassword: '' } });
  const mutation = useMutation({ mutationFn: (v: ResetForm) => resetPassword(token!, v.newPassword) });

  if (!token) {
    return (
      <AuthCard title="Đặt lại mật khẩu">
        <FormError message="Liên kết không hợp lệ hoặc đã hết hạn." />
        <Link to="/quen-mat-khau" className={buttonVariants({ variant: 'outline', className: 'mt-4 w-full' })}>
          Gửi lại liên kết
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Đặt lại mật khẩu" subtitle="Sau khi đổi, mọi thiết bị đang đăng nhập sẽ bị đăng xuất.">
      {mutation.isSuccess ? (
        <div role="status" className="flex flex-col items-center text-center">
          <CheckCircle2 className="size-10 text-emerald-600" aria-hidden="true" />
          <p className="mt-3 text-sm text-slate-700">Đổi mật khẩu thành công.</p>
          <Link to="/dang-nhap" className={buttonVariants({ className: 'mt-4 w-full' })}>
            Đăng nhập
          </Link>
        </div>
      ) : (
        <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
          <FormError message={mutation.isError ? getErrorMessage(mutation.error) : null} />
          <Field label="Mật khẩu mới" error={form.formState.errors.newPassword?.message} hint="Ít nhất 8 ký tự, gồm cả chữ và số">
            <Input type="password" autoComplete="new-password" {...form.register('newPassword')} />
          </Field>
          <Field label="Nhập lại mật khẩu mới" error={form.formState.errors.confirmPassword?.message}>
            <Input type="password" autoComplete="new-password" {...form.register('confirmPassword')} />
          </Field>
          <Button type="submit" className="w-full" loading={mutation.isPending}>
            Đổi mật khẩu
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
