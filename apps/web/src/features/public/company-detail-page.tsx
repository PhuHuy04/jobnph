import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ExternalLink, MapPin, Users } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router';
import { getCompany } from '@/api/endpoints/companies';
import { searchJobs } from '@/api/endpoints/jobs';
import { apiStatus } from '@/api/errors';
import { qk } from '@/api/query-keys';
import { CompanyLogo } from '@/components/shared/company-logo';
import { FollowButton } from '@/components/shared/follow-button';
import { Stars } from '@/components/shared/stars';
import { JobCard } from '@/components/shared/job-card';
import { Card } from '@/components/ui/card';
import { SectionTitle } from '@/components/ui/section';
import { formatNumber } from '@/lib/format';
import { Pagination } from '@/components/ui/pagination';
import { RichText } from '@/components/ui/rich-text';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { labels } from '@/lib/labels';
import { CompanyReviews } from './company-reviews';
import { NotFoundPage } from './not-found-page';

export function CompanyDetailPage() {
  const { slug = '' } = useParams();
  const [page, setPage] = useState(1);
  const company = useQuery({ queryKey: qk.companies.detail(slug), queryFn: () => getCompany(slug) });
  const jobParams = { companyId: company.data?.id, page, limit: 10, sort: 'newest' as const };
  const jobs = useQuery({
    queryKey: qk.jobs.search(jobParams),
    queryFn: () => searchJobs(jobParams),
    enabled: !!company.data,
    placeholderData: keepPreviousData,
  });

  if (company.isPending) return <div className="mx-auto max-w-7xl px-4 py-6"><LoadingState rows={3} /></div>;
  if (company.isError) {
    if (apiStatus(company.error) === 404) return <NotFoundPage title="Không tìm thấy công ty" />;
    return <div className="mx-auto max-w-7xl px-4 py-6"><ErrorState error={company.error} onRetry={() => company.refetch()} /></div>;
  }
  const c = company.data;
  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="h-28 bg-gradient-to-r from-brand-800 to-brand-600 sm:h-52">
          {c.coverUrl && <img src={c.coverUrl} alt="" className="size-full object-cover" />}
        </div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:gap-4 sm:p-5">
          <CompanyLogo name={c.name} url={c.logoUrl} className="-mt-12 size-20 border-4 border-white shadow sm:-mt-14 sm:size-24" />
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{c.name}</h1>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
              {c.ratingCount > 0 && (
                <span className="flex items-center gap-1"><Stars value={c.ratingAvg} /> {c.ratingAvg.toFixed(1)} ({c.ratingCount} đánh giá)</span>
              )}
              <span>{formatNumber(c.followerCount)} người theo dõi</span>
              {c.size && <span className="flex items-center gap-1"><Users className="size-4" />{labels.companySize[c.size]}</span>}
              {c.website && (
                <a href={c.website} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center gap-1 text-brand-700 hover:underline">
                  <ExternalLink className="size-4 shrink-0" /><span className="min-w-0 [overflow-wrap:anywhere]">{c.website.replace(/^https?:\/\//, '')}</span>
                </a>
              )}
            </div>
          </div>
          <FollowButton companyId={c.id} />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card>
            <SectionTitle>Giới thiệu công ty</SectionTitle>
            {c.description ? <RichText html={c.description} /> : <p className="text-sm text-slate-500">Chưa có mô tả.</p>}
          </Card>
          <section>
            <SectionTitle>Tuyển dụng ({formatNumber(c.openJobCount)})</SectionTitle>
            {jobs.isPending ? (
              <LoadingState rows={3} />
            ) : jobs.isError ? (
              <ErrorState error={jobs.error} onRetry={() => jobs.refetch()} />
            ) : jobs.data.items.length === 0 ? (
              <EmptyState title="Công ty hiện chưa có tin tuyển dụng" />
            ) : (
              <div className="space-y-3">
                {jobs.data.items.map((j) => <JobCard key={j.id} job={j} />)}
                <Pagination page={page} totalPages={jobs.data.meta.totalPages} onChange={setPage} />
              </div>
            )}
          </section>
          <CompanyReviews company={c} />
        </div>
        <aside>
          <Card>
            <SectionTitle>Địa chỉ</SectionTitle>
            <ul className="space-y-3 text-sm text-slate-700">
              {c.addresses.map((a) => (
                <li key={a.id} className="flex gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-accent-500" aria-hidden="true" />
                  {[a.addressDetail, a.wardName, a.provinceName].filter(Boolean).join(', ')}
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
