import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Lock, Pencil, Plus, Send, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { closeJob, deleteJob, duplicateJob, getEmployerJobs, submitJob } from '@/api/endpoints/employer';
import { getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import { JobStatus } from '@/api/schemas/enums';
import type { EmployerJobRow } from '@/api/schemas/jobs';
import { JobStatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { PageTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { FilterTabs } from '@/components/ui/tabs';
import { useMyCompany } from '@/hooks/use-my-company';
import { formatDate, formatSalary, formatNumber } from '@/lib/format';
import { jobActions } from '@/lib/job-status';
import { labels } from '@/lib/labels';

const TABS = [{ value: '', label: 'Tất cả' }, ...JobStatus.options.map((s) => ({ value: s, label: labels.jobStatus[s] }))];
type Confirm = { kind: 'close' | 'delete'; job: EmployerJobRow } | null;

export function EmployerJobsPage() {
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const company = useMyCompany();
  const status = JobStatus.safeParse(sp.get('status')).data;
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const params = { status, page, limit: 10 };
  const query = useQuery({ queryKey: qk.employer.jobs(params), queryFn: () => getEmployerJobs(params), placeholderData: keepPreviousData });
  const [confirm, setConfirm] = useState<Confirm>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.employer.all });
  const verified = company.data?.verifyStatus === 'VERIFIED';

  const act = useMutation({
    mutationFn: async ({ kind, id }: { kind: 'submit' | 'close' | 'delete' | 'duplicate'; id: number }) => {
      if (kind === 'submit') return submitJob(id);
      if (kind === 'close') return closeJob(id);
      if (kind === 'delete') return deleteJob(id);
      return duplicateJob(id);
    },
    onSuccess: (data, { kind }) => {
      refresh();
      const msg = { submit: 'Đã gửi tin đi duyệt', close: 'Đã đóng tin', delete: 'Đã xóa tin nháp', duplicate: 'Đã tạo bản sao (nháp) — hãy chọn hạn nộp mới' }[kind];
      toast.success(msg);
      if (kind === 'duplicate' && data && typeof data === 'object' && 'id' in data) navigate(`/nha-tuyen-dung/tin-tuyen-dung/${(data as { id: number }).id}`);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });
  const go = (next: { status?: string; page?: number }) => {
    const out = new URLSearchParams();
    if (next.status) out.set('status', next.status);
    if (next.page && next.page > 1) out.set('page', String(next.page));
    setSp(out);
  };

  return (
    <div>
      <PageTitle
        title="Tin tuyển dụng"
        actions={
          <Link to="/nha-tuyen-dung/tin-tuyen-dung/moi" className={buttonVariants({ variant: 'accent' })}>
            <Plus className="size-4" /> Đăng tin mới
          </Link>
        }
      />
      {company.data === null && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Bạn chưa có hồ sơ công ty. <Link to="/nha-tuyen-dung/cong-ty" className="font-medium underline">Tạo ngay</Link> để đăng tin.
        </p>
      )}
      <FilterTabs tabs={TABS} value={status ?? ''} onChange={(v) => go({ status: v })} className="mb-4" />
      {query.isPending ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState title="Chưa có tin tuyển dụng nào" action={<Link to="/nha-tuyen-dung/tin-tuyen-dung/moi" className={buttonVariants()}>Đăng tin đầu tiên</Link>} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="table-stack w-full min-w-[760px] text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Tin tuyển dụng</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Hồ sơ</th>
                  <th className="px-4 py-3 text-right">Lượt xem</th>
                  <th className="px-4 py-3">Hạn nộp</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {query.data.items.map((j) => {
                  const a = jobActions(j.status);
                  return (
                    <tr key={j.id}>
                      <td className="px-4 py-3">
                        <Link to={`/nha-tuyen-dung/tin-tuyen-dung/${j.id}`} className="font-medium text-slate-900 hover:text-brand-700">{j.title}</Link>
                        <p className="text-xs text-slate-500">{formatSalary(j)}</p>
                        {j.status === 'REJECTED' && j.rejectReason && <p className="text-xs text-red-600">Lý do: {j.rejectReason}</p>}
                      </td>
                      <td data-label="Trạng thái" className="px-4 py-3"><JobStatusBadge status={j.status} /></td>
                      <td data-label="Hồ sơ" className="px-4 py-3 text-right">{j.applicationCount}</td>
                      <td data-label="Lượt xem" className="px-4 py-3 text-right">{formatNumber(j.viewCount)}</td>
                      <td data-label="Hạn nộp" className="px-4 py-3">{j.dueDate ? formatDate(j.dueDate) : '—'}</td>
                      <td data-label="Thao tác" className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          {a.includes('viewApplicants') && (
                            <Link to={`/nha-tuyen-dung/tin-tuyen-dung/${j.id}/ung-vien`} className={buttonVariants({ size: 'icon', variant: 'ghost' })} aria-label={`Ứng viên của ${j.title}`} title="Ứng viên">
                              <Users className="size-4" />
                            </Link>
                          )}
                          {a.includes('edit') && (
                            <Link to={`/nha-tuyen-dung/tin-tuyen-dung/${j.id}`} className={buttonVariants({ size: 'icon', variant: 'ghost' })} aria-label={`Sửa ${j.title}`} title="Sửa">
                              <Pencil className="size-4" />
                            </Link>
                          )}
                          {a.includes('submit') && (
                            <Button size="icon" variant="ghost" disabled={!verified || act.isPending} title={verified ? 'Gửi duyệt' : 'Công ty cần được xác minh trước'} aria-label={`Gửi duyệt ${j.title}`} onClick={() => act.mutate({ kind: 'submit', id: j.id })}>
                              <Send className="size-4" />
                            </Button>
                          )}
                          {a.includes('close') && (
                            <Button size="icon" variant="ghost" title="Đóng tin" aria-label={`Đóng ${j.title}`} onClick={() => setConfirm({ kind: 'close', job: j })}>
                              <Lock className="size-4" />
                            </Button>
                          )}
                          {/* Đang chạy một thao tác → khóa nút (bấm 2 lần "Nhân bản" không tạo 2 bản sao). */}
                          <Button size="icon" variant="ghost" disabled={act.isPending} title="Nhân bản" aria-label={`Nhân bản ${j.title}`} onClick={() => act.mutate({ kind: 'duplicate', id: j.id })}>
                            <Copy className="size-4" />
                          </Button>
                          {a.includes('delete') && (
                            <Button size="icon" variant="ghost" className="text-red-600" title="Xóa" aria-label={`Xóa ${j.title}`} onClick={() => setConfirm({ kind: 'delete', job: j })}>
                              <Trash2 className="size-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination className="mt-6" page={page} totalPages={query.data.meta.totalPages} onChange={(p) => go({ status, page: p })} />
        </>
      )}
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm?.kind === 'close' ? 'Đóng tin tuyển dụng?' : 'Xóa tin nháp?'}
        description={confirm?.kind === 'close' ? `Tin "${confirm.job.title}" sẽ ngừng nhận hồ sơ. Không thể mở lại.` : `Tin "${confirm?.job.title}" sẽ bị xóa.`}
        confirmLabel={confirm?.kind === 'close' ? 'Đóng tin' : 'Xóa'}
        danger
        onConfirm={async () => {
          if (confirm) await act.mutateAsync({ kind: confirm.kind, id: confirm.job.id }).catch(() => undefined);
        }}
      />
    </div>
  );
}
