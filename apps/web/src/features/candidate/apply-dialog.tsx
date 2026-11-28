import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { apply } from '@/api/endpoints/applications';
import { resendVerification } from '@/api/endpoints/auth';
import { getMyCvs } from '@/api/endpoints/cvs';
import { getErrorMessage, isApiError } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { Cv } from '@/api/schemas/candidate';
import { FormError } from '@/features/auth/auth-card';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Select, Textarea } from '@/components/ui/input';
import { LoadingState } from '@/components/ui/states';
import { useAuthStore } from '@/stores/auth-store';

const COVER_MAX = 2000;
const applySchema = z.object({
  cvId: z.coerce.number<string>().int().positive('Vui lòng chọn CV'),
  coverLetter: z.string().trim().max(COVER_MAX, `Thư giới thiệu tối đa ${COVER_MAX} ký tự`),
});
type ApplyForm = z.input<typeof applySchema>;
type ApplyValues = z.output<typeof applySchema>;

type Props = { job: { id: number; title: string }; open: boolean; onOpenChange: (open: boolean) => void };

export function ApplyDialog({ job, open, onOpenChange }: Props) {
  const user = useAuthStore((s) => s.user);
  const cvs = useQuery({ queryKey: qk.me.cvs, queryFn: getMyCvs, enabled: open });
  const resend = useMutation({ mutationFn: resendVerification });

  let body;
  if (!user?.emailVerified) {
    body = (
      <div className="space-y-3 text-sm text-slate-700">
        <p>Bạn cần xác minh email trước khi ứng tuyển. Hãy mở email chúng tôi đã gửi tới <strong>{user?.email}</strong>.</p>
        <Button variant="outline" loading={resend.isPending} onClick={() => resend.mutate(undefined, { onSuccess: () => toast.success('Đã gửi lại email xác minh') , onError: (e) => toast.error(getErrorMessage(e)) })}>
          Gửi lại email xác minh
        </Button>
      </div>
    );
  } else if (cvs.isPending) {
    body = <LoadingState rows={2} />;
  } else if (cvs.isError) {
    body = <FormError message={getErrorMessage(cvs.error)} />;
  } else if (cvs.data.length === 0) {
    body = (
      <div className="space-y-3 text-sm text-slate-700">
        <p>Bạn chưa có CV nào. Hãy tải CV (PDF) lên trước khi ứng tuyển.</p>
        <Link to="/ung-vien/cv" className={buttonVariants()}>Tải CV lên</Link>
      </div>
    );
  } else {
    body = <ApplyForm job={job} cvs={cvs.data} onDone={() => onOpenChange(false)} />;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Ứng tuyển" description={job.title}>
      {body}
    </Dialog>
  );
}

function ApplyForm({ job, cvs, onDone }: { job: { id: number }; cvs: Cv[]; onDone: () => void }) {
  const queryClient = useQueryClient();
  const defaultCv = cvs.find((c) => c.isDefault) ?? cvs[0];
  const form = useForm<ApplyForm, unknown, ApplyValues>({ resolver: zodResolver(applySchema), defaultValues: { cvId: String(defaultCv.id), coverLetter: '' } });
  const cover = useWatch({ control: form.control, name: 'coverLetter' }) ?? '';

  const mutation = useMutation({
    mutationFn: (v: ApplyValues) => apply({ jobId: job.id, cvId: v.cvId, coverLetter: v.coverLetter || undefined }),
    onSuccess: () => {
      toast.success('Nộp hồ sơ thành công! Bạn có thể theo dõi trạng thái ở mục "Việc đã ứng tuyển".');
      onDone();
    },
    onSettled: (_d, e) => {
      // Thành công, hoặc 409 "đã ứng tuyển" → làm mới để nút đổi thành "Đã ứng tuyển"
      if (!e || isApiError(e, 409)) {
        queryClient.invalidateQueries({ queryKey: qk.me.appliedIds });
        queryClient.invalidateQueries({ queryKey: ['me', 'applications'] });
      }
    },
  });

  const { errors } = form.formState;
  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
      <FormError message={mutation.isError ? getErrorMessage(mutation.error) : null} />
      <Field label="Chọn CV" error={errors.cvId?.message} hint={<Link to="/ung-vien/cv" className="text-brand-700 hover:underline">Quản lý CV</Link>}>
        <Select {...form.register('cvId')}>
          {cvs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}{c.isDefault ? ' (mặc định)' : ''}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Thư giới thiệu (không bắt buộc)" error={errors.coverLetter?.message} hint={`${cover.length}/${COVER_MAX} ký tự`}>
        <Textarea rows={6} placeholder="Giới thiệu ngắn về bản thân và lý do bạn phù hợp…" {...form.register('coverLetter')} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onDone}>Hủy</Button>
        <Button type="submit" variant="accent" loading={mutation.isPending}>Nộp hồ sơ</Button>
      </div>
    </form>
  );
}
