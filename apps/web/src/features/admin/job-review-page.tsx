import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { approveJob, getAdminJob, rejectJob } from '@/api/endpoints/admin';
import { apiStatus, getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import { JobStatusBadge } from '@/components/shared/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { RichText } from '@/components/ui/rich-text';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { formatDate, formatSalary } from '@/lib/format';
import { labels } from '@/lib/labels';
import { ReasonDialog } from './reason-dialog';

export function AdminJobReviewPage() {
  const id = Number(useParams().id);
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const job = useQuery({ queryKey: qk.admin.job(id), queryFn: () => getAdminJob(id) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.admin.all });
  const approve = useMutation({ mutationFn: () => approveJob(id), onSuccess: () => (toast.success('Đã duyệt tin, tin đã hiển thị công khai'), refresh()), onError: (e) => toast.error(getErrorMessage(e)) });

  const back = <Link to="/admin/tin-tuyen-dung" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-brand-700"><ArrowLeft className="size-4" /> Duyệt tin</Link>;
  if (apiStatus(job.error) === 404) return <div>{back}<EmptyState title="Không tìm thấy tin" /></div>;
  if (job.isPending) return <div>{back}<LoadingState rows={4} /></div>;
  if (job.isError) return <div>{back}<ErrorState error={job.error} onRetry={() => job.refetch()} /></div>;
  const j = job.data;

  return (
    <div>
      {back}
      <Card className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{j.title}</h1>
            <p className="text-sm text-slate-600">{j.company.name}</p>
          </div>
          <JobStatusBadge status={j.status} />
        </div>
        {j.rejectReason && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Lý do từ chối: {j.rejectReason}</p>}
        {j.status === 'PENDING' && (
          <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
            <Button loading={approve.isPending} onClick={() => approve.mutate()}>Duyệt tin</Button>
            <Button variant="outline" className="text-red-600" onClick={() => setRejecting(true)}>Từ chối</Button>
          </div>
        )}
      </Card>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="space-y-4">
          <section><h2 className="mb-1 font-semibold">Mô tả công việc</h2><RichText html={j.description} /></section>
          {j.requirement && <section><h2 className="mb-1 font-semibold">Yêu cầu</h2><RichText html={j.requirement} /></section>}
          {j.benefit && <section><h2 className="mb-1 font-semibold">Quyền lợi</h2><RichText html={j.benefit} /></section>}
        </Card>
        <Card>
          <dl className="space-y-2 text-sm">
            <Row label="Lương">{formatSalary(j)}</Row>
            <Row label="Ngành">{j.category.name}</Row>
            <Row label="Cấp bậc">{labels.jobLevel[j.level]}</Row>
            <Row label="Hình thức">{labels.workType[j.workType]}</Row>
            <Row label="Kinh nghiệm">{j.experienceMin} năm</Row>
            <Row label="Số lượng">{j.quantity}</Row>
            <Row label="Hạn nộp">{j.dueDate ? formatDate(j.dueDate) : '—'}</Row>
            <Row label="Nơi làm">{j.locations.map((l) => l.provinceName).join(', ')}</Row>
          </dl>
          {j.skills.length > 0 && <div className="mt-3 flex flex-wrap gap-1">{j.skills.map((s) => <Badge key={s.id} tone="brand">{s.name}</Badge>)}</div>}
        </Card>
      </div>
      <ReasonDialog
        open={rejecting}
        onOpenChange={setRejecting}
        title="Từ chối tin tuyển dụng"
        description="NTD sẽ thấy lý do, sửa và gửi lại."
        min={10}
        max={500}
        confirmLabel="Từ chối"
        onConfirm={async (reason) => {
          await rejectJob(id, reason);
          toast.success('Đã từ chối tin');
          refresh();
        }}
      />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex gap-2"><dt className="w-24 shrink-0 text-slate-500">{label}</dt><dd className="min-w-0 text-slate-800 [overflow-wrap:anywhere]">{children}</dd></div>;
}
