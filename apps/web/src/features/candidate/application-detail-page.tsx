import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { getMyApplication, withdraw } from '@/api/endpoints/applications';
import { apiStatus, getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import { CompanyLogo } from '@/components/shared/company-logo';
import { ApplicationStatusBadge } from '@/components/shared/status-badge';
import { InterviewList } from '@/components/shared/interview-list';
import { StatusTimeline } from '@/components/shared/status-timeline';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { canWithdraw } from '@/lib/application-status';
import { formatDate } from '@/lib/format';

/** /ung-vien/viec-da-ung-tuyen/:id — đường dẫn này do backend gắn vào thông báo đổi trạng thái. */
export function ApplicationDetailPage() {
  const id = Number(useParams().id);
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const app = useQuery({ queryKey: qk.me.application(id), queryFn: () => getMyApplication(id), enabled: Number.isInteger(id) && id > 0 });
  const doWithdraw = useMutation({
    mutationFn: () => withdraw(id),
    onSuccess: () => {
      toast.success('Đã rút hồ sơ');
      queryClient.invalidateQueries({ queryKey: qk.me.all });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const back = (
    <Link to="/ung-vien/viec-da-ung-tuyen" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-brand-700">
      <ArrowLeft className="size-4" /> Việc đã ứng tuyển
    </Link>
  );
  if (!Number.isInteger(id) || id <= 0 || apiStatus(app.error) === 404) return <div>{back}<EmptyState title="Không tìm thấy hồ sơ" /></div>;
  if (app.isPending) return <div>{back}<LoadingState rows={3} /></div>;
  if (app.isError) return <div>{back}<ErrorState error={app.error} onRetry={() => app.refetch()} /></div>;
  const a = app.data;
  return (
    <div>
      {back}
      <Card>
        <div className="flex flex-wrap items-start gap-4">
          <CompanyLogo name={a.company.name} url={a.company.logoUrl} />
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold text-slate-900">
              <Link to={`/viec-lam/${a.job.slug}`} className="hover:text-brand-700">{a.job.title}</Link>
            </h1>
            <Link to={`/cong-ty/${a.company.slug}`} className="text-sm text-slate-600 hover:underline">{a.company.name}</Link>
            <p className="mt-1 text-xs text-slate-500">Nộp ngày {formatDate(a.createdAt)} · CV: {a.cvTitle ?? '—'}</p>
          </div>
          <ApplicationStatusBadge status={a.status} />
        </div>
        {canWithdraw(a.status) && (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <Button variant="outline" className="text-red-600" onClick={() => setConfirm(true)}>Rút hồ sơ</Button>
          </div>
        )}
      </Card>

      {a.interviews.length > 0 && (
        <Card className="mt-6">
          <h2 className="mb-3 font-semibold text-slate-900">Lịch phỏng vấn</h2>
          <InterviewList interviews={a.interviews} />
        </Card>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-semibold text-slate-900">Tiến trình hồ sơ</h2>
          <StatusTimeline history={a.history} />
        </Card>
        <Card>
          <h2 className="mb-2 font-semibold text-slate-900">Thư giới thiệu</h2>
          <p className="text-sm whitespace-pre-line text-slate-700">{a.coverLetter || 'Không có thư giới thiệu.'}</p>
        </Card>
      </div>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Rút hồ sơ?"
        description="Sau khi rút, bạn không thể ứng tuyển lại tin này."
        confirmLabel="Xác nhận rút"
        danger
        onConfirm={() => doWithdraw.mutateAsync().catch(() => undefined)}
      />
    </div>
  );
}
