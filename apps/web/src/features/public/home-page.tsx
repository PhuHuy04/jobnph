import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { getCompanies } from '@/api/endpoints/companies';
import { searchJobs } from '@/api/endpoints/jobs';
import { qk } from '@/api/query-keys';
import { CompanyCard } from '@/components/shared/company-card';
import { JobCard } from '@/components/shared/job-card';
import { LocationSelect } from '@/components/shared/location-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useCategories } from '@/hooks/use-catalog';
import { toSearchParams } from '@/lib/job-filters';

const LATEST = { page: 1, limit: 12, sort: 'newest' as const };
const TOP_COMPANIES = { page: 1, limit: 8 };

export function HomePage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [provinceId, setProvinceId] = useState<number>();
  const latest = useQuery({ queryKey: qk.jobs.search(LATEST), queryFn: () => searchJobs(LATEST) });
  const companies = useQuery({ queryKey: qk.companies.list(TOP_COMPANIES), queryFn: () => getCompanies(TOP_COMPANIES) });
  const categories = useCategories();

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/viec-lam?${toSearchParams({ q: q.trim() || undefined, provinceId, sort: 'newest', page: 1 })}`);
  };

  return (
    <>
      <section className="bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 px-4 py-14 text-white">
        <div className="mx-auto max-w-4xl text-center">
          <h1 className="text-3xl font-bold sm:text-4xl">
            Tìm việc làm nhanh, <span className="text-accent-400">đúng việc, đúng người</span>
          </h1>
          <p className="mt-3 text-brand-100">Hàng nghìn tin tuyển dụng mới mỗi ngày từ các công ty đã được xác minh.</p>
          <form role="search" onSubmit={onSearch} className="mt-8 grid grid-cols-1 gap-2 rounded-2xl bg-white p-2 sm:grid-cols-[minmax(0,1fr)_220px_auto]">
            <Input type="search" aria-label="Từ khóa" placeholder="Vị trí tuyển dụng, kỹ năng…" value={q} onChange={(e) => setQ(e.target.value)} className="h-12 border-0 text-base" />
            <LocationSelect withWard={false} provinceId={provinceId} idPrefix="home" onChange={(v) => setProvinceId(v.provinceId)} />
            <Button type="submit" variant="accent" size="lg">
              <Search className="size-5" /> Tìm kiếm
            </Button>
          </form>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-12 px-4 py-10">
        <section>
          <Heading title="Việc làm mới nhất" to="/viec-lam" />
          {latest.isPending ? (
            <LoadingState rows={4} />
          ) : latest.isError ? (
            <ErrorState error={latest.error} onRetry={() => latest.refetch()} />
          ) : latest.data.items.length === 0 ? (
            <EmptyState title="Chưa có tin tuyển dụng" />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {latest.data.items.map((j) => <JobCard key={j.id} job={j} />)}
            </div>
          )}
        </section>

        <section>
          <Heading title="Ngành nghề" />
          {categories.data && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {categories.data.map((c) => (
                <Link key={c.id} to={`/viec-lam?categoryId=${c.id}`} className="rounded-xl border border-slate-200 bg-white p-4 text-sm font-medium text-slate-800 hover:border-brand-300 hover:text-brand-700">
                  {c.name}
                </Link>
              ))}
            </div>
          )}
        </section>

        <section>
          <Heading title="Công ty nổi bật" to="/cong-ty" />
          {companies.isPending ? (
            <LoadingState rows={2} />
          ) : companies.isError ? (
            <ErrorState error={companies.error} onRetry={() => companies.refetch()} />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {companies.data.items.map((c) => <CompanyCard key={c.id} company={c} />)}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function Heading({ title, to }: { title: string; to?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between">
      <h2 className="text-xl font-bold text-slate-900">{title}</h2>
      {to && (
        <Link to={to} className="flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
          Xem tất cả <ArrowRight className="size-4" />
        </Link>
      )}
    </div>
  );
}
