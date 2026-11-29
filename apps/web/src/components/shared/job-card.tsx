import { Clock, MapPin } from 'lucide-react';
import { Link } from 'react-router';
import type { JobCard as JobCardData } from '@/api/schemas/jobs';
import { Badge } from '@/components/ui/badge';
import { dueLabel, formatSalary } from '@/lib/format';
import { CompanyLogo } from './company-logo';
import { JobHoverPreview } from './job-hover-preview';
import { SaveJobButton } from './save-job-button';

/** Thẻ việc làm: lương, địa điểm, hạn nộp hiện rõ (bố cục quen thuộc của trang tuyển dụng). */
export function JobCard({ job }: { job: JobCardData }) {
  const titleId = `job-${job.id}-title`;
  return (
    <article aria-labelledby={titleId} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3 transition-shadow sm:gap-4 sm:p-4 hover:border-brand-200 hover:shadow-md">
      <Link to={`/cong-ty/${job.company.slug}`} tabIndex={-1} className="shrink-0">
        <CompanyLogo name={job.company.name} url={job.company.logoUrl} className="size-12 sm:size-14" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <div className="min-w-0">
            <h3 id={titleId} className="font-semibold text-slate-900">
              <JobHoverPreview job={job}>
                <Link to={`/viec-lam/${job.slug}`} className="line-clamp-2 hover:text-brand-700">
                  {job.title}
                </Link>
              </JobHoverPreview>
            </h3>
            <Link to={`/cong-ty/${job.company.slug}`} className="mt-0.5 block truncate text-sm text-slate-600 hover:underline">
              {job.company.name}
            </Link>
          </div>
          <span className="font-semibold text-accent-600 sm:shrink-0">{formatSalary(job)}</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs sm:mt-3">
          {job.provinces.slice(0, 2).map((p) => (
            <Badge key={p}>
              <MapPin className="mr-1 size-3" aria-hidden="true" />
              {p}
            </Badge>
          ))}
          {job.provinces.length > 2 && <Badge>+{job.provinces.length - 2}</Badge>}
          {job.dueDate && (
            <Badge tone="brand">
              <Clock className="mr-1 size-3" aria-hidden="true" />
              {dueLabel(job.dueDate)}
            </Badge>
          )}
          <SaveJobButton jobId={job.id} className="ml-auto p-2" />
        </div>
      </div>
    </article>
  );
}
