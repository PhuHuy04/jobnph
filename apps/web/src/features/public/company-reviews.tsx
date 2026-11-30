import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { getCompanyReviews, getMyReview, type ReviewSort } from '@/api/endpoints/reviews';
import { qk } from '@/api/query-keys';
import type { ReviewSummary } from '@/api/schemas/reviews';
import { Stars } from '@/components/shared/stars';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Card } from '@/components/ui/card';
import { SectionTitle } from '@/components/ui/section';
import { Select } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { formatDate } from '@/lib/format';
import { useAuthStore } from '@/stores/auth-store';
import { ReviewDialog } from './review-dialog';

type Props = { company: { id: number; slug: string; name: string } };

/** Khu đánh giá trên trang công ty: tóm tắt + phân bố sao + danh sách + viết/sửa đánh giá. */
export function CompanyReviews({ company }: Props) {
  const { status, user } = useAuthStore();
  const location = useLocation();
  const isCandidate = status === 'authenticated' && user?.role === 'CANDIDATE';
  const [params, setParams] = useState<{ page: number; limit: number; sort: ReviewSort }>({ page: 1, limit: 10, sort: 'newest' });
  const [open, setOpen] = useState(false);
  const list = useQuery({
    queryKey: qk.companies.reviews(company.slug, params),
    queryFn: () => getCompanyReviews(company.slug, params),
    placeholderData: keepPreviousData,
  });
  const mine = useQuery({ queryKey: qk.me.review(company.id), queryFn: () => getMyReview(company.id), enabled: isCandidate });

  let action = null;
  if (status !== 'authenticated') {
    action = (
      <Link to={`/dang-nhap?redirect=${encodeURIComponent(location.pathname)}`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
        Đăng nhập để đánh giá
      </Link>
    );
  } else if (isCandidate && mine.isSuccess) {
    action = <Button size="sm" onClick={() => setOpen(true)}>{mine.data ? 'Sửa đánh giá của bạn' : 'Viết đánh giá'}</Button>;
  }

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <SectionTitle className="mb-0">Đánh giá về {company.name}</SectionTitle>
        {action}
      </div>
      {mine.data?.isHidden && (
        <p role="status" className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Đánh giá của bạn đang bị ẩn: {mine.data.hiddenReason ?? 'vi phạm quy định'}
        </p>
      )}
      {list.isPending ? (
        <LoadingState rows={3} />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : list.data.summary.count === 0 ? (
        <EmptyState title="Chưa có đánh giá nào" description="Hãy là người đầu tiên chia sẻ trải nghiệm làm việc tại đây." />
      ) : (
        <>
          <Summary summary={list.data.summary} />
          <div className="mt-5 mb-3 flex items-center justify-end gap-2">
            <label htmlFor="review-sort" className="text-sm text-slate-600">Sắp xếp</label>
            <Select id="review-sort" className="w-44" value={params.sort} onChange={(e) => setParams({ ...params, page: 1, sort: e.target.value as ReviewSort })}>
              <option value="newest">Mới nhất</option>
              <option value="highest">Điểm cao nhất</option>
              <option value="lowest">Điểm thấp nhất</option>
            </Select>
          </div>
          <ul className="divide-y divide-slate-100">
            {list.data.items.map((r) => (
              <li key={r.id} className="py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Stars value={r.rating} />
                  <h3 className="font-semibold text-slate-900">{r.title}</h3>
                </div>
                <p className="mt-0.5 text-xs text-slate-500"><span className="font-medium text-slate-600">{r.authorName}</span> · {formatDate(r.createdAt)}</p>
                <dl className="mt-2 space-y-1 text-sm">
                  <div><dt className="inline font-medium text-emerald-700">Ưu điểm: </dt><dd className="inline whitespace-pre-line text-slate-700">{r.pros}</dd></div>
                  <div><dt className="inline font-medium text-red-700">Nhược điểm: </dt><dd className="inline whitespace-pre-line text-slate-700">{r.cons}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
          <Pagination page={params.page} totalPages={list.data.meta.totalPages} onChange={(page) => setParams({ ...params, page })} />
        </>
      )}
      {isCandidate && <ReviewDialog open={open} onOpenChange={setOpen} companyId={company.id} review={mine.data} />}
    </Card>
  );
}

function Summary({ summary }: { summary: ReviewSummary }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-center">
      <div className="text-center">
        <p className="text-4xl font-bold text-slate-900">{summary.avg.toFixed(1)}</p>
        <Stars value={summary.avg} className="justify-center" />
        <p className="mt-1 text-sm text-slate-500">{summary.count} đánh giá</p>
      </div>
      <div className="space-y-1.5">
        {([5, 4, 3, 2, 1] as const).map((star) => {
          const n = summary.distribution[star];
          const pct = summary.count ? Math.round((n / summary.count) * 100) : 0;
          return (
            <div key={star} className="flex items-center gap-2 text-sm">
              <span className="w-12 text-slate-600">{star} sao</span>
              <div role="meter" aria-label={`${star} sao`} aria-valuemin={0} aria-valuemax={summary.count} aria-valuenow={n} className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
              </div>
              <span className="w-10 text-right text-xs text-slate-500">{n}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
