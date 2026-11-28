import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { createJob, getEmployerJob, submitJob, updateJob } from '@/api/endpoints/employer';
import { apiStatus, getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { EmployerJobDetail } from '@/api/schemas/jobs';
import { JobStatusBadge } from '@/components/shared/status-badge';
import { buttonVariants } from '@/components/ui/button-variants';
import { Card, PageTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useMyCompany } from '@/hooks/use-my-company';
import { changedImportantFields, toCreateBody, toPatchBody } from '@/lib/job-payload';
import { jobActions } from '@/lib/job-status';
import type { JobFormInput, JobFormValues } from '@/lib/validation';
import { JobForm, type JobIntent } from './job-form';

const back = (
  <Link to="/nha-tuyen-dung/tin-tuyen-dung" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-brand-700">
    <ArrowLeft className="size-4" /> Tin tuyển dụng
  </Link>
);

/** /nha-tuyen-dung/tin-tuyen-dung/moi (tạo) và /nha-tuyen-dung/tin-tuyen-dung/:id (xem + sửa — link này backend gắn vào thông báo duyệt tin). */
export function JobFormPage() {
  const { id } = useParams();
  const company = useMyCompany();
  if (company.isPending) return <div>{back}<LoadingState rows={4} /></div>;
  if (company.isError) return <div>{back}<ErrorState error={company.error} onRetry={() => company.refetch()} /></div>;
  if (!company.data) {
    return (
      <div>
        {back}
        <EmptyState title="Bạn chưa có hồ sơ công ty" description="Hãy tạo hồ sơ công ty trước khi đăng tin." action={<Link to="/nha-tuyen-dung/cong-ty" className={buttonVariants()}>Tạo hồ sơ công ty</Link>} />
      </div>
    );
  }
  const verified = company.data.verifyStatus === 'VERIFIED';
  return id ? <EditJob id={Number(id)} verified={verified} /> : <CreateJob verified={verified} />;
}

function CreateJob({ verified }: { verified: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: async ({ values, intent }: { values: JobFormValues; intent: JobIntent }) => {
      const job = await createJob(toCreateBody(values));
      if (intent === 'submit') await submitJob(job.id);
      return { job, intent };
    },
    onSuccess: ({ job, intent }) => {
      toast.success(intent === 'submit' ? 'Đã gửi tin đi duyệt' : 'Đã lưu nháp');
      queryClient.invalidateQueries({ queryKey: qk.employer.all });
      navigate(`/nha-tuyen-dung/tin-tuyen-dung/${job.id}`, { replace: true });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });
  return (
    <div>
      {back}
      <PageTitle title="Đăng tin tuyển dụng" description="Tin sẽ được quản trị viên duyệt trước khi hiển thị công khai." />
      <JobForm mode="create" canSubmitForReview={verified} submitting={save.isPending} onSubmit={(values, intent) => save.mutate({ values, intent })} />
    </div>
  );
}

const toFormInput = (j: EmployerJobDetail): Partial<JobFormInput> => ({
  categoryId: j.category.id,
  title: j.title,
  description: j.description,
  requirement: j.requirement ?? '',
  benefit: j.benefit ?? '',
  level: j.level,
  experienceMin: j.experienceMin,
  quantity: j.quantity,
  salaryMin: j.salaryMin ?? '',
  salaryMax: j.salaryMax ?? '',
  salaryNegotiable: j.salaryNegotiable,
  workType: j.workType,
  qualification: j.qualification ?? '',
  workingTime: j.workingTime ?? '',
  dueDate: j.dueDate ?? '',
  locations: j.locations.map((l) => ({ provinceId: l.provinceId, wardId: l.wardId ?? undefined, address: l.address })),
  skillIds: j.skills.map((s) => s.id),
});

function EditJob({ id, verified }: { id: number; verified: boolean }) {
  const queryClient = useQueryClient();
  const job = useQuery({ queryKey: qk.employer.job(id), queryFn: () => getEmployerJob(id), enabled: Number.isInteger(id) });
  const [pending, setPending] = useState<{ body: ReturnType<typeof toPatchBody>; intent: JobIntent } | null>(null);
  const save = useMutation({
    mutationFn: async ({ body, intent }: { body: ReturnType<typeof toPatchBody>; intent: JobIntent }) => {
      if (Object.keys(body).length) await updateJob(id, body);
      if (intent === 'submit') await submitJob(id);
      return intent;
    },
    onSuccess: (intent) => {
      toast.success(intent === 'submit' ? 'Đã gửi tin đi duyệt' : 'Đã lưu thay đổi');
      queryClient.invalidateQueries({ queryKey: qk.employer.all });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  if (job.isPending) return <div>{back}<LoadingState rows={4} /></div>;
  if (job.isError) {
    if (apiStatus(job.error) === 404) return <div>{back}<EmptyState title="Không tìm thấy tin tuyển dụng" /></div>;
    return <div>{back}<ErrorState error={job.error} onRetry={() => job.refetch()} /></div>;
  }
  const j = job.data;
  const actions = jobActions(j.status);
  const canEdit = actions.includes('edit');
  const canSubmit = actions.includes('submit');

  return (
    <div>
      {back}
      <PageTitle
        title={j.title}
        actions={
          actions.includes('viewApplicants') && (
            <Link to={`/nha-tuyen-dung/tin-tuyen-dung/${j.id}/ung-vien`} className={buttonVariants({ variant: 'outline' })}>
              <Users className="size-4" /> Xem ứng viên ({j.applicationCount})
            </Link>
          )
        }
      />
      <Card className="mb-6 flex flex-wrap items-center gap-3">
        <span className="text-sm text-slate-600">Trạng thái:</span>
        <JobStatusBadge status={j.status} />
        {j.status === 'PUBLISHED' && (
          <Link to={`/viec-lam/${j.slug}`} className="text-sm text-brand-700 hover:underline">Xem tin công khai</Link>
        )}
        {j.status === 'REJECTED' && j.rejectReason && (
          <p className="w-full rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            <strong>Lý do bị từ chối:</strong> {j.rejectReason}. Hãy sửa rồi gửi duyệt lại.
          </p>
        )}
        {j.status === 'PENDING' && <p className="w-full text-sm text-slate-600">Tin đang chờ quản trị viên duyệt, tạm thời không sửa được.</p>}
        {!canEdit && j.status !== 'PENDING' && <p className="w-full text-sm text-slate-600">Tin đã kết thúc, không sửa được. Bạn có thể nhân bản để đăng tin mới.</p>}
      </Card>
      {canEdit && (
        <JobForm
          key={j.modifiedAt}
          mode="edit"
          initial={toFormInput(j)}
          initialSkills={j.skills}
          // Backend chỉ bỏ qua kiểm tra hạn nộp khi tin ĐANG ĐĂNG và không đổi hạn; tin nháp/bị từ chối luôn kiểm tra lại
          originalDueDate={j.status === 'PUBLISHED' ? j.dueDate : undefined}
          canSubmitForReview={verified && canSubmit}
          showSubmitButton={canSubmit}
          submitting={save.isPending}
          onSubmit={(values, intent, dirty) => {
            const body = toPatchBody(values, dirty);
            // Sửa trường quan trọng của tin đang đăng → báo trước: tin sẽ quay về chờ duyệt
            if (j.status === 'PUBLISHED' && changedImportantFields(dirty).length) setPending({ body, intent });
            else save.mutate({ body, intent });
          }}
        />
      )}
      <ConfirmDialog
        open={!!pending}
        onOpenChange={(o) => !o && setPending(null)}
        title="Tin sẽ quay về trạng thái chờ duyệt"
        description="Bạn đã sửa tiêu đề, mô tả hoặc mức lương. Tin sẽ tạm ẩn cho đến khi quản trị viên duyệt lại. Tiếp tục?"
        confirmLabel="Lưu và chờ duyệt lại"
        onConfirm={async () => {
          if (pending) await save.mutateAsync(pending).catch(() => undefined);
        }}
      />
    </div>
  );
}
