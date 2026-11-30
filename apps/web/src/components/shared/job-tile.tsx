import { Link } from 'react-router';
import type { JobCard } from '@/api/schemas/jobs';
import { Badge } from '@/components/ui/badge';
import { formatSalary, shortProvince } from '@/lib/format';
import { jobBadge } from '@/lib/job-badges';
import { cn } from '@/lib/cn';
import { CompanyLogo } from './company-logo';
import { JobBadgeTag } from './job-badge';
import { JobHoverPreview } from './job-hover-preview';
import { SaveJobButton } from './save-job-button';

/**
 * Thẻ tin gọn cho lưới "Việc làm nổi bật". Cùng bộ phận với JobCard (logo, nhãn, tiêu đề + xem nhanh,
 * tên công ty, nhãn lương / địa điểm, nút lưu) — chỉ khác bố cục cho vừa ô lưới.
 */
export function JobTile({ job, now }: { job: JobCard; now?: Date }) {
  const titleId = `tile-${job.id}-title`;
  const province = job.provinces[0];
  const highlighted = jobBadge(job, now) !== null;
  return (
    <article
      aria-labelledby={titleId}
      className={cn(
        'flex h-full gap-3 rounded-xl border bg-white p-3 transition-shadow hover:shadow-md',
        highlighted ? 'border-slate-200 border-l-4 border-l-accent-400' : 'border-slate-200 hover:border-brand-200',
      )}
    >
      <Link to={`/cong-ty/${job.company.slug}`} tabIndex={-1} className="shrink-0 self-start">
        <CompanyLogo name={job.company.name} url={job.company.logoUrl} className="size-14" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Nhãn đứng cùng dòng nhưng nằm ngoài <h3>: tên tiêu đề (cho trình đọc màn hình) chỉ là tên tin */}
        <div className="line-clamp-2 text-sm leading-snug font-semibold text-slate-900">
          <JobBadgeTag job={job} now={now} className="mr-1.5 align-[1px]" />
          <h3 className="inline">
            <JobHoverPreview job={job}>
              <Link id={titleId} to={`/viec-lam/${job.slug}`} className="hover:text-brand-700">
                {job.title}
              </Link>
            </JobHoverPreview>
          </h3>
        </div>
        <Link to={`/cong-ty/${job.company.slug}`} className="mt-0.5 truncate text-xs text-slate-500 uppercase hover:underline">
          {job.company.name}
        </Link>
        <div className="mt-auto flex min-w-0 items-center gap-1.5 pt-2">
          <Badge tone="accent" className="min-w-0 truncate font-semibold">
            {formatSalary(job)}
          </Badge>
          {province && (
            <Badge className="min-w-0 truncate">
              {shortProvince(province)}
              {job.provinces.length > 1 ? ` +${job.provinces.length - 1}` : ''}
            </Badge>
          )}
          <SaveJobButton jobId={job.id} className="ml-auto shrink-0 p-2" />
        </div>
      </div>
    </article>
  );
}
