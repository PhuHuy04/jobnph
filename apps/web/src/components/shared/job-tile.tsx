import { Link } from 'react-router';
import type { JobCard } from '@/api/schemas/jobs';
import { formatSalary, shortProvince } from '@/lib/format';
import { JOB_BADGE_LABEL, jobBadge, type JobBadge } from '@/lib/job-badges';
import { cn } from '@/lib/cn';
import { CompanyLogo } from './company-logo';
import { JobHoverPreview } from './job-hover-preview';
import { SaveJobButton } from './save-job-button';

const BADGE_STYLE: Record<JobBadge, string> = {
  urgent: 'bg-accent-500 text-white',
  hot: 'bg-red-600 text-white',
};

/**
 * Thẻ tin gọn cho lưới "Việc làm nổi bật": logo, nhãn GẤP/HOT, tiêu đề 2 dòng (di chuột để xem nhanh),
 * tên công ty, lương + địa điểm, nút lưu. Chiều cao cố định để lưới thẳng hàng.
 */
export function JobTile({ job, now }: { job: JobCard; now?: Date }) {
  const badge = jobBadge(job, now);
  const titleId = `tile-${job.id}-title`;
  const province = job.provinces[0];
  return (
    <article
      aria-labelledby={titleId}
      className={cn(
        'group flex h-full gap-3 rounded-xl border bg-white p-3 transition-shadow hover:shadow-md',
        badge === 'hot' || badge === 'urgent' ? 'border-l-4 border-slate-200 border-l-accent-400' : 'border-slate-200 hover:border-brand-200',
      )}
    >
      <Link to={`/cong-ty/${job.company.slug}`} tabIndex={-1} className="shrink-0 self-start">
        <CompanyLogo name={job.company.name} url={job.company.logoUrl} className="size-14" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">
          {badge && <span className={cn('mr-1.5 inline-block rounded px-1.5 py-px align-[1px] text-[10px] font-bold tracking-wide uppercase', BADGE_STYLE[badge])}>{JOB_BADGE_LABEL[badge]}</span>}
          <JobHoverPreview job={job}>
            <Link id={titleId} to={`/viec-lam/${job.slug}`} className="hover:text-brand-700">
              {job.title}
            </Link>
          </JobHoverPreview>
        </h3>
        <Link to={`/cong-ty/${job.company.slug}`} className="mt-0.5 truncate text-xs text-slate-500 uppercase hover:underline">
          {job.company.name}
        </Link>
        <div className="mt-auto flex items-center gap-1.5 pt-2 text-xs">
          <span className="truncate rounded-md bg-accent-50 px-2 py-1 font-medium text-accent-700">{formatSalary(job)}</span>
          {province && <span className="truncate rounded-md bg-slate-100 px-2 py-1 text-slate-600">{shortProvince(province)}{job.provinces.length > 1 ? ` +${job.provinces.length - 1}` : ''}</span>}
          <SaveJobButton jobId={job.id} className="ml-auto shrink-0 rounded-full p-1.5" />
        </div>
      </div>
    </article>
  );
}
