import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarPlus, Download, Mail, Phone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { applicationCvPath, changeStatus, getEmployerApplication, saveNote } from '@/api/endpoints/employer';
import { apiStatus, getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { Interview } from '@/api/schemas/applications';
import type { ApplicationStatus } from '@/api/schemas/enums';
import { InterviewList } from '@/components/shared/interview-list';
import { PersonAvatar } from '@/components/shared/person-avatar';
import { ApplicationStatusBadge } from '@/components/shared/status-badge';
import { StatusTimeline } from '@/components/shared/status-timeline';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { canScheduleInterview, employerActionLabel, employerNextStatuses } from '@/lib/application-status';
import { CancelInterviewDialog, InterviewDialog } from './interview-dialog';
import { formatDate, formatVnd } from '@/lib/format';
import { labels } from '@/lib/labels';
import { openBlob } from '@/lib/open-blob';

/**
 * /nha-tuyen-dung/ho-so/:id — backend gắn link này vào thông báo "Có hồ sơ mới".
 * Mở trang = backend tự chuyển APPLIED → VIEWED và báo cho ứng viên.
 */
export function EmployerApplicationDetailPage() {
  const id = Number(useParams().id);
  const queryClient = useQueryClient();
  const app = useQuery({ queryKey: qk.employer.application(id), queryFn: () => getEmployerApplication(id), enabled: Number.isInteger(id) && id > 0 });
  const [target, setTarget] = useState<ApplicationStatus | null>(null);
  const [statusNote, setStatusNote] = useState('');
  const [note, setNote] = useState<string | null>(null);
  // undefined = đóng; null = hẹn mới; Interview = dời lịch
  const [editing, setEditing] = useState<Interview | null | undefined>(undefined);
  const [cancelling, setCancelling] = useState<Interview | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.employer.all });

  // Mở hồ sơ = backend vừa chuyển APPLIED → VIEWED → làm mới danh sách + số đếm (chỉ 1 lần khi tải xong)
  const listRefreshed = useRef(false);
  useEffect(() => {
    if (app.isSuccess && !listRefreshed.current) {
      listRefreshed.current = true;
      queryClient.invalidateQueries({ queryKey: ['employer', 'applicants'] });
      queryClient.invalidateQueries({ queryKey: ['employer', 'jobs'] });
    }
  }, [app.isSuccess, queryClient]);

  const change = useMutation({
    mutationFn: () => changeStatus(id, target!, statusNote.trim() || undefined),
    onSuccess: () => {
      toast.success(`Đã chuyển sang "${labels.applicationStatus[target!]}" và báo cho ứng viên`);
      setTarget(null);
      setStatusNote('');
      refresh();
    },
    // 409 = hồ sơ đã đổi ở nơi khác (tab khác, đồng nghiệp) → tải lại để các nút đúng trạng thái mới
    onError: () => queryClient.invalidateQueries({ queryKey: qk.employer.application(id) }),
  });
  const saveN = useMutation({ mutationFn: () => saveNote(id, (note ?? '').trim()), onSuccess: () => (toast.success('Đã lưu ghi chú'), refresh()), onError: (e) => toast.error(getErrorMessage(e)) });

  const back = (jobId?: number) => (
    <Link to={jobId ? `/nha-tuyen-dung/tin-tuyen-dung/${jobId}/ung-vien` : '/nha-tuyen-dung/tin-tuyen-dung'} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-brand-700">
      <ArrowLeft className="size-4" /> Danh sách ứng viên
    </Link>
  );
  if (!Number.isInteger(id) || id <= 0 || apiStatus(app.error) === 404) return <div>{back()}<EmptyState title="Không tìm thấy hồ sơ" /></div>;
  if (app.isPending) return <div>{back()}<LoadingState rows={3} /></div>;
  if (app.isError) return <div>{back()}<ErrorState error={app.error} onRetry={() => app.refetch()} /></div>;

  const a = app.data;
  const c = a.candidate;
  const next = employerNextStatuses(a.status);
  const noteValue = note ?? a.employerNote ?? '';

  return (
    <div>
      {back(a.job.id)}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-4">
                <PersonAvatar name={c.fullName} url={c.avatarUrl} className="size-16 text-xl" />
                <div className="min-w-0">
                  <h1 className="text-xl font-bold text-slate-900">{c.fullName}</h1>
                  <p className="text-sm text-slate-600">{c.headline}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Ứng tuyển <Link to={`/nha-tuyen-dung/tin-tuyen-dung/${a.job.id}`} className="text-brand-700 hover:underline">{a.job.title}</Link> · {formatDate(a.createdAt)}
                  </p>
                </div>
              </div>
              <ApplicationStatusBadge status={a.status} />
            </div>
            <dl className="mt-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              <Info label="Email"><a href={`mailto:${c.email}`} className="inline-flex max-w-full items-center gap-1 text-brand-700"><Mail className="size-3.5 shrink-0" /><span className="min-w-0 [overflow-wrap:anywhere]">{c.email}</span></a></Info>
              {c.phone && <Info label="Điện thoại"><a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 text-brand-700"><Phone className="size-3.5 shrink-0" />{c.phone}</a></Info>}
              {c.gender && <Info label="Giới tính">{labels.gender[c.gender]}</Info>}
              {c.dob && <Info label="Ngày sinh">{formatDate(c.dob)}</Info>}
              {c.yearsExp != null && <Info label="Kinh nghiệm">{c.yearsExp} năm</Info>}
              {c.desiredSalary != null && <Info label="Lương mong muốn">{formatVnd(c.desiredSalary)}</Info>}
              {c.provinceName && <Info label="Nơi ở">{c.provinceName}</Info>}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <Button variant="outline" onClick={() => openBlob(applicationCvPath(a.id)).catch((e) => toast.error(getErrorMessage(e)))}>
                <Download className="size-4" /> Xem CV ({a.cvTitle})
              </Button>
            </div>
          </Card>

          {next.length > 0 && (
            <Card>
              <h2 className="mb-3 font-semibold text-slate-900">Chuyển trạng thái</h2>
              <div role="group" aria-label="Chuyển trạng thái" className="flex flex-wrap gap-2">
                {next.map((s) => (
                  <Button key={s} variant={s === 'REJECTED' ? 'danger' : 'primary'} onClick={() => (change.reset(), setTarget(s))}>
                    {employerActionLabel[s]}
                  </Button>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">Mỗi lần chuyển, ứng viên nhận được thông báo và lịch sử được lưu lại.</p>
            </Card>
          )}

          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">Lịch phỏng vấn</h2>
              {canScheduleInterview(a.status) && (
                <Button size="sm" onClick={() => setEditing(null)}>
                  <CalendarPlus className="size-4" /> Hẹn phỏng vấn
                </Button>
              )}
            </div>
            <InterviewList
              interviews={a.interviews}
              empty={canScheduleInterview(a.status) ? 'Chưa có lịch. Bấm "Hẹn phỏng vấn" để gửi lịch cho ứng viên.' : 'Chưa có lịch phỏng vấn.'}
              actions={(iv) => (
                <>
                  <Button size="sm" variant="outline" onClick={() => setEditing(iv)}>Dời lịch</Button>
                  <Button size="sm" variant="outline" className="text-red-600" onClick={() => setCancelling(iv)}>Hủy lịch</Button>
                </>
              )}
            />
            {a.status === 'SHORTLISTED' && <p className="mt-2 text-xs text-slate-500">Hẹn phỏng vấn sẽ tự chuyển hồ sơ sang "Phỏng vấn".</p>}
          </Card>

          <Card>
            <h2 className="mb-2 font-semibold text-slate-900">Thư giới thiệu</h2>
            <p className="text-sm whitespace-pre-line text-slate-700">{a.coverLetter || 'Ứng viên không viết thư giới thiệu.'}</p>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <Field label="Ghi chú nội bộ (ứng viên không thấy)">
              <Textarea rows={4} maxLength={2000} value={noteValue} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <Button size="sm" className="mt-2" loading={saveN.isPending} onClick={() => saveN.mutate()}>Lưu ghi chú</Button>
          </Card>
          <Card>
            <h2 className="mb-4 font-semibold text-slate-900">Lịch sử hồ sơ</h2>
            <StatusTimeline history={a.history} />
          </Card>
        </aside>
      </div>

      <InterviewDialog open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)} applicationId={a.id} interview={editing} />
      <CancelInterviewDialog interview={cancelling} onOpenChange={(o) => !o && setCancelling(null)} />

      <Dialog
        open={!!target}
        onOpenChange={(o) => !o && setTarget(null)}
        title={target ? `${employerActionLabel[target]}?` : ''}
        description={target ? `Hồ sơ sẽ chuyển sang "${labels.applicationStatus[target]}" và ứng viên sẽ được thông báo.` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setTarget(null)}>Hủy</Button>
            <Button variant={target === 'REJECTED' ? 'danger' : 'primary'} loading={change.isPending} onClick={() => change.mutate()}>Xác nhận</Button>
          </>
        }
      >
        {change.isError && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{getErrorMessage(change.error)}</p>}
        <Field label="Ghi chú gửi ứng viên (không bắt buộc)" hint="Tối đa 1000 ký tự">
          <Textarea rows={3} maxLength={1000} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} />
        </Field>
      </Dialog>
    </div>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="w-28 shrink-0 text-slate-500 sm:w-32">{label}</dt>
      <dd className="min-w-0 text-slate-800 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
