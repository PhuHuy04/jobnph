import { Clock, MapPin } from 'lucide-react';
import { Link } from 'react-router';
import type { JobCard as JobCardData } from '@/api/schemas/jobs';
import { Badge } from '@/components/ui/badge';
import { dueLabel, formatSalary } from '@/lib/format';
import { CompanyLogo } from './company-logo';
import { SaveJobButton } from './save-job-button';

/** Thẻ việc làm: lương, địa điểm, hạn nộp hiện rõ (bố cục quen thuộc của trang tuyển dụng). */
export function JobCard({ job }: { job: JobCardData }) {
  const titleId = `job-${job.id}-title`;
  return (
    <article aria-labelledby={titleId} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-shadow hover:border-brand-200 hover:shadow-md">
      <Link to={`/cong-ty/${job.company.slug}`} tabIndex={-1}>
        <CompanyLogo name={job.company.name} url={job.company.logoUrl} />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id={titleId} className="font-semibold text-slate-900">
              <Link to={`/viec-lam/${job.slug}`} className="line-clamp-2 hover:text-brand-700">
                {job.title}
              </Link>
            </h3>
            <Link to={`/cong-ty/${job.company.slug}`} className="mt-0.5 block truncate text-sm text-slate-600 hover:underline">
              {job.company.name}
            </Link>
          </div>
          <span className="shrink-0 font-semibold text-accent-600">{formatSalary(job)}</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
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
          <SaveJobButton jobId={job.id} className="ml-auto px-2 py-1.5" />
        </div>
      </div>
    </article>
  );
}
