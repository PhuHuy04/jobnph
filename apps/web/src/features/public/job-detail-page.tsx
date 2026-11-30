import { useQuery } from '@tanstack/react-query';
import { Briefcase, Building2, CalendarClock, ExternalLink, GraduationCap, MapPin, Users, Wallet } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { getJob, getRelatedJobs } from '@/api/endpoints/jobs';
import { apiStatus } from '@/api/errors';
import { qk } from '@/api/query-keys';
import { CompanyLogo } from '@/components/shared/company-logo';
import { FollowButton } from '@/components/shared/follow-button';
import { JobCard } from '@/components/shared/job-card';
import { SaveJobButton } from '@/components/shared/save-job-button';
import { Badge } from '@/components/ui/badge';
import { SectionTitle } from '@/components/ui/section';
import { JobBadgeTag } from '@/components/shared/job-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { RichText } from '@/components/ui/rich-text';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { ApplyDialog } from '@/features/candidate/apply-dialog';
import { useAppliedIds } from '@/hooks/use-candidate-ids';
import { dueLabel, formatDate, formatSalary } from '@/lib/format';
import { labels } from '@/lib/labels';
import { useAuthStore } from '@/stores/auth-store';
import { NotFoundPage } from './not-found-page';

export function JobDetailPage() {
  const { slug = '' } = useParams();
  const job = useQuery({ queryKey: qk.jobs.detail(slug), queryFn: () => getJob(slug) });
  const related = useQuery({ queryKey: qk.jobs.related(slug), queryFn: () => getRelatedJobs(slug), enabled: job.isSuccess });

  if (job.isPending) return <div className="mx-auto max-w-7xl px-4 py-6"><LoadingState rows={4} /></div>;
  if (job.isError) {
    if (apiStatus(job.error) === 404) {
      return <NotFoundPage title="Tin tuyển dụng không tồn tại hoặc đã đóng" description="Có thể tin đã hết hạn hoặc nhà tuyển dụng đã ngừng nhận hồ sơ." />;
    }
    return <div className="mx-auto max-w-7xl px-4 py-6"><ErrorState error={job.error} onRetry={() => job.refetch()} /></div>;
  }
  const j = job.data;
  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card>
            <JobBadgeTag job={j} className="mb-2" />
            <h1 className="text-xl font-bold text-slate-900 [overflow-wrap:anywhere] sm:text-2xl">{j.title}</h1>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Info icon={<Wallet />} label="Mức lương" value={formatSalary(j)} highlight />
              <Info icon={<MapPin />} label="Địa điểm" value={[...new Set(j.locations.map((l) => l.provinceName))].join(', ')} />
              <Info icon={<Briefcase />} label="Kinh nghiệm" value={j.experienceMin ? `${j.experienceMin} năm` : 'Không yêu cầu'} />
            </div>
            {j.dueDate && (
              <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <CalendarClock className="size-4" aria-hidden="true" /> Hạn nộp hồ sơ: {formatDate(j.dueDate)} · <Badge tone="brand">{dueLabel(j.dueDate)}</Badge>
              </p>
            )}
            <div className="mt-5 flex gap-2">
              <ApplyButton job={j} className="flex-1" autoOpen />
              <SaveJobButton jobId={j.id} withLabel />
            </div>
          </Card>

          <Card className="space-y-6">
            <Section title="Mô tả công việc"><RichText html={j.description} /></Section>
            {j.requirement && <Section title="Yêu cầu ứng viên"><RichText html={j.requirement} /></Section>}
            {j.benefit && <Section title="Quyền lợi"><RichText html={j.benefit} /></Section>}
            <Section title="Địa điểm làm việc">
              <ul className="space-y-1 text-sm text-slate-700">
                {j.locations.map((l, i) => (
                  <li key={i}>- {[l.address, l.wardName, l.provinceName].filter(Boolean).join(', ')}</li>
                ))}
              </ul>
            </Section>
            {j.skills.length > 0 && (
              <Section title="Kỹ năng">
                <div className="flex flex-wrap gap-2">
                  {j.skills.map((s) => <Badge key={s.id} tone="brand">{s.name}</Badge>)}
                </div>
              </Section>
            )}
            <ApplyButton job={j} />
          </Card>

          {related.data && related.data.length > 0 && (
            <section>
              <SectionTitle>Việc làm liên quan</SectionTitle>
              <div className="space-y-3">
                {related.data.map((r) => <JobCard key={r.id} job={r} />)}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <Card>
            <div className="flex items-center gap-3">
              <CompanyLogo name={j.company.name} url={j.company.logoUrl} className="size-16" />
              <Link to={`/cong-ty/${j.company.slug}`} className="min-w-0 font-semibold text-slate-900 hover:text-brand-700">{j.company.name}</Link>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              {j.company.size && <Row icon={<Users />} label="Quy mô">{labels.companySize[j.company.size]}</Row>}
              {j.company.website && (
                <Row icon={<ExternalLink />} label="Website">
                  <a href={j.company.website} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline">{j.company.website.replace(/^https?:\/\//, '')}</a>
                </Row>
              )}
            </dl>
            <div className="mt-4 flex items-center justify-between gap-2">
              <Link to={`/cong-ty/${j.company.slug}`} className="text-sm font-medium text-brand-700 hover:underline">Xem trang công ty</Link>
              <FollowButton companyId={j.company.id} />
            </div>
          </Card>
          <Card>
            <SectionTitle>Thông tin chung</SectionTitle>
            <dl className="space-y-2 text-sm">
              <Row icon={<Building2 />} label="Cấp bậc">{labels.jobLevel[j.level]}</Row>
              <Row icon={<Briefcase />} label="Hình thức">{labels.workType[j.workType]}</Row>
              <Row icon={<Users />} label="Số lượng tuyển">{j.quantity} người</Row>
              {j.qualification && <Row icon={<GraduationCap />} label="Học vấn">{j.qualification}</Row>}
              {j.workingTime && <Row icon={<CalendarClock />} label="Thời gian làm việc">{j.workingTime}</Row>}
              <Row icon={<Briefcase />} label="Ngành nghề">
                <Link to={`/viec-lam?categoryId=${j.category.id}`} className="text-brand-700 hover:underline">{j.category.name}</Link>
              </Row>
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/**
 * Nút ứng tuyển theo vai trò: khách → đăng nhập; ứng viên đã nộp → "Đã ứng tuyển" (khóa);
 * ứng viên chưa nộp → mở hộp thoại; NTD/Admin → ẩn.
 */
function ApplyButton({ job, className, autoOpen }: { job: { id: number; title: string }; className?: string; autoOpen?: boolean }) {
  const { status, user } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [sp, setSp] = useSearchParams();
  const applied = useAppliedIds();
  const [open, setOpen] = useState(false);
  const wantsApply = !!autoOpen && sp.get('ung-tuyen') === '1';

  // Đến từ nút "Ứng tuyển" của thẻ xem nhanh (?ung-tuyen=1): ứng viên chưa nộp → mở sẵn hộp thoại;
  // khách → đi đăng nhập rồi quay lại đúng chỗ này; trường hợp khác → bỏ tham số.
  const eligible = status === 'authenticated' && user?.role === 'CANDIDATE' && !applied.isPending && !applied.data?.has(job.id);
  const dialogOpen = open || (wantsApply && eligible);
  const dropParam = () => {
    const next = new URLSearchParams(sp);
    next.delete('ung-tuyen');
    setSp(next, { replace: true });
  };
  useEffect(() => {
    if (!wantsApply || status === 'unknown') return;
    if (status !== 'authenticated') {
      navigate(`/dang-nhap?redirect=${encodeURIComponent(`${location.pathname}?ung-tuyen=1`)}`, { replace: true });
    } else if (!applied.isPending && !eligible) {
      dropParam();
    }
  });
  const onDialogChange = (o: boolean) => {
    setOpen(o);
    if (!o && wantsApply) dropParam();
  };

  if (status === 'authenticated' && user?.role !== 'CANDIDATE') return null;
  if (status !== 'authenticated') {
    return (
      <Button variant="accent" size="lg" className={className} onClick={() => navigate(`/dang-nhap?redirect=${encodeURIComponent(location.pathname)}`)}>
        Ứng tuyển ngay
      </Button>
    );
  }
  if (applied.data?.has(job.id)) {
    return <Button size="lg" variant="outline" className={className} disabled>Đã ứng tuyển</Button>;
  }
  return (
    <>
      <Button variant="accent" size="lg" className={className} loading={applied.isPending} onClick={() => setOpen(true)}>
        Ứng tuyển ngay
      </Button>
      {dialogOpen && <ApplyDialog job={job} open={dialogOpen} onOpenChange={onDialogChange} />}
    </>
  );
}

function Info({ icon, label, value, highlight }: { icon: ReactNode; label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 [&>svg]:size-5" aria-hidden="true">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className={highlight ? 'font-semibold text-accent-600' : 'font-medium text-slate-800'}>{value}</p>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <SectionTitle>{title}</SectionTitle>
      {children}
    </section>
  );
}

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-2">
      <span className="mt-0.5 text-slate-400 [&>svg]:size-4" aria-hidden="true">{icon}</span>
      <dt className="w-28 shrink-0 text-slate-500 sm:w-32">{label}</dt>
      <dd className="min-w-0 text-slate-800 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
