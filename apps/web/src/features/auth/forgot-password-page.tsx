import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { MailCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { forgotPassword } from '@/api/endpoints/auth';
import { getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { forgotSchema, type ForgotForm } from '@/lib/validation';
import { AuthCard, FormError } from './auth-card';

export function ForgotPasswordPage() {
  const form = useForm<ForgotForm>({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } });
  const mutation = useMutation({ mutationFn: (v: ForgotForm) => forgotPassword(forgotSchema.parse(v).email) });

  return (
    <AuthCard
      title="Quên mật khẩu"
      subtitle="Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu (hiệu lực 30 phút)."
      footer={
        <Link to="/dang-nhap" className="font-medium text-brand-700 hover:underline">
          Quay lại đăng nhập
        </Link>
      }
    >
      {mutation.isSuccess ? (
        // Luôn báo giống nhau dù email có tồn tại hay không → không lộ ai đã đăng ký
        <div role="status" className="flex flex-col items-center text-center">
          <MailCheck className="size-10 text-brand-600" aria-hidden="true" />
          <p className="mt-3 text-sm text-slate-700">Nếu email tồn tại, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu. Vui lòng kiểm tra hộp thư.</p>
        </div>
      ) : (
        <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
          <FormError message={mutation.isError ? getErrorMessage(mutation.error) : null} />
          <Field label="Email" error={form.formState.errors.email?.message}>
            <Input type="email" autoComplete="email" {...form.register('email')} />
          </Field>
          <Button type="submit" className="w-full" loading={mutation.isPending}>
            Gửi liên kết
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
