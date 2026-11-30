import * as HoverCard from '@radix-ui/react-hover-card';
import { useQuery } from '@tanstack/react-query';
import { Briefcase, Clock, MapPin } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { getJob } from '@/api/endpoints/jobs';
import { qk } from '@/api/query-keys';
import type { JobCard } from '@/api/schemas/jobs';
import { buttonVariants } from '@/components/ui/button-variants';
import { Badge } from '@/components/ui/badge';
import { RichText } from '@/components/ui/rich-text';
import { SectionTitle } from '@/components/ui/section';
import { Skeleton } from '@/components/ui/skeleton';
import { dueLabel, formatSalary, shortProvince } from '@/lib/format';
import { CompanyLogo } from './company-logo';
import { JobBadgeTag } from './job-badge';

/**
 * Di chuột lên tiêu đề tin (giữ ~0,4 giây) → hiện thẻ xem nhanh: lương, địa điểm, kinh nghiệm, hạn nộp,
 * mô tả công việc, nút Ứng tuyển / Xem chi tiết. Chi tiết tin chỉ được tải khi thẻ mở (và dùng lại cache
 * của trang chi tiết). Màn hình cảm ứng không có "di chuột" nên Radix không mở thẻ — chạm vào là sang trang tin.
 */
export function JobHoverPreview({ job, children }: { job: JobCard; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <HoverCard.Root open={open} onOpenChange={setOpen} openDelay={400} closeDelay={150}>
      <HoverCard.Trigger asChild>{children}</HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="right"
          align="start"
          sideOffset={12}
          collisionPadding={16}
          className="z-40 w-[26rem] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-xl pop-in"
          aria-label={`Xem nhanh: ${job.title}`}
        >
          {open && <PreviewBody job={job} />}
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}

function PreviewBody({ job }: { job: JobCard }) {
  const detail = useQuery({ queryKey: qk.jobs.detail(job.slug), queryFn: () => getJob(job.slug), staleTime: 60_000 });
  const href = `/viec-lam/${job.slug}`;
  return (
    <div className="flex max-h-[min(32rem,80vh)] flex-col">
      <div className="flex gap-3 p-4 pb-3">
        <CompanyLogo name={job.company.name} url={job.company.logoUrl} className="size-16" />
        <div className="min-w-0">
          <p className="line-clamp-2 font-semibold text-slate-900">
            <JobBadgeTag job={job} className="mr-1.5 align-[2px]" />
            {job.title}
          </p>
          <p className="mt-0.5 truncate text-sm text-slate-500">{job.company.name}</p>
          <p className="mt-1 font-semibold text-accent-600">{formatSalary(job)}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 px-4 text-xs text-slate-600">
        <Badge>
          <MapPin className="mr-1 size-3" aria-hidden="true" />
          {job.provinces.slice(0, 2).map(shortProvince).join(', ') || '—'}
        </Badge>
        <Badge>
          <Briefcase className="mr-1 size-3" aria-hidden="true" />
          {job.experienceMin ? `${job.experienceMin} năm kinh nghiệm` : 'Không yêu cầu kinh nghiệm'}
        </Badge>
        {job.dueDate && (
          <Badge tone="brand">
            <Clock className="mr-1 size-3" aria-hidden="true" />
            {dueLabel(job.dueDate)}
          </Badge>
        )}
      </div>
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto border-t border-slate-100 px-4 py-3 text-sm">
        <SectionTitle as="h3" size="sm">Mô tả công việc</SectionTitle>
        {detail.isPending ? (
          <div className="space-y-2 pt-1">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        ) : detail.isError ? (
          <p className="text-slate-500">Không tải được mô tả. Mở trang chi tiết để xem đầy đủ.</p>
        ) : (
          <>
            <RichText html={detail.data.description} className="text-sm" />
            {detail.data.requirement && (
              <>
                <SectionTitle as="h3" size="sm" className="mt-3">Yêu cầu ứng viên</SectionTitle>
                <RichText html={detail.data.requirement} className="text-sm" />
              </>
            )}
          </>
        )}
      </div>
      <div className="flex gap-2 border-t border-slate-100 p-3">
        <Link to={`${href}?ung-tuyen=1`} className={buttonVariants({ variant: 'outline', className: 'flex-1' })}>
          Ứng tuyển
        </Link>
        <Link to={href} className={buttonVariants({ className: 'flex-[2]' })}>
          Xem chi tiết
        </Link>
      </div>
    </div>
  );
}
