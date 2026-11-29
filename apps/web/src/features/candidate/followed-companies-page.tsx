import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { getFollowedCompanies } from '@/api/endpoints/follows';
import { qk } from '@/api/query-keys';
import { CompanyCard } from '@/components/shared/company-card';
import { buttonVariants } from '@/components/ui/button-variants';
import { PageTitle } from '@/components/ui/card';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';

/** /ung-vien/cong-ty-theo-doi — công ty đang theo dõi (nhận thông báo khi có tin mới). */
export function FollowedCompaniesPage() {
  const [page, setPage] = useState(1);
  const params = { page, limit: 12 };
  const q = useQuery({ queryKey: qk.me.follows(params), queryFn: () => getFollowedCompanies(params), placeholderData: keepPreviousData });
  return (
    <div>
      <PageTitle title="Công ty theo dõi" description="Bạn sẽ nhận thông báo ngay khi các công ty này đăng tin tuyển dụng mới." />
      {q.isPending ? (
        <LoadingState rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.data.items.length === 0 ? (
        <EmptyState title="Bạn chưa theo dõi công ty nào" action={<Link to="/cong-ty" className={buttonVariants()}>Khám phá công ty</Link>} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {q.data.items.map((c) => <CompanyCard key={c.id} company={c} />)}
          </div>
          <Pagination page={page} totalPages={q.data.meta.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
