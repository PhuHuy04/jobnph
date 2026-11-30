import { useQuery } from '@tanstack/react-query';
import { ArrowRight, MapPin, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { getCompanies } from '@/api/endpoints/companies';
import { qk } from '@/api/query-keys';
import { CompanyCard } from '@/components/shared/company-card';
import { LocationSelect } from '@/components/shared/location-select';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { toSearchParams } from '@/lib/job-filters';
import { BannerCarousel } from './home/banner-carousel';
import { CategoryMenu } from './home/category-menu';
import { FeaturedJobs } from './home/featured-jobs';

const TOP_COMPANIES = { page: 1, limit: 6 };

export function HomePage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [provinceId, setProvinceId] = useState<number>();

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/viec-lam?${toSearchParams({ q: q.trim() || undefined, provinceId, sort: 'newest', page: 1 })}`);
  };

  return (
    <>
      <section className="bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 px-4 pt-8 pb-10 sm:pt-10">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-center text-2xl font-bold text-white sm:text-3xl">
            JobNPH — Tạo CV, tìm việc làm, <span className="text-accent-400">tuyển dụng hiệu quả</span>
          </h1>
          <form role="search" onSubmit={onSearch} className="mx-auto mt-6 grid max-w-5xl grid-cols-1 gap-2 rounded-2xl bg-white p-2 shadow-lg sm:grid-cols-[minmax(0,1fr)_240px_auto] sm:rounded-full sm:p-1.5 sm:pl-5">
            <div className="flex items-center gap-2">
              <Search className="hidden size-5 shrink-0 text-slate-400 sm:block" aria-hidden="true" />
              <Input type="search" aria-label="Từ khóa" placeholder="Vị trí tuyển dụng, kỹ năng, tên công ty…" value={q} onChange={(e) => setQ(e.target.value)} className="h-12 border-0 px-2 text-base shadow-none focus:ring-0" />
            </div>
            <div className="flex items-center gap-1 border-slate-200 sm:border-l sm:pl-3">
              <MapPin className="hidden size-5 shrink-0 text-slate-400 sm:block" aria-hidden="true" />
              <LocationSelect withWard={false} provinceId={provinceId} idPrefix="home" onChange={(v) => setProvinceId(v.provinceId)} className="min-w-0 flex-1" selectClassName="h-12 sm:border-0 sm:shadow-none sm:focus:ring-0" />
            </div>
            <Button type="submit" variant="accent" size="lg" className="sm:rounded-full sm:px-7">
              <Search className="size-5" /> Tìm kiếm
            </Button>
          </form>
          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[19rem_minmax(0,1fr)]">
            <div className="hidden lg:block lg:h-[21rem]">
              <CategoryMenu />
            </div>
            <BannerCarousel />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:py-10">
        <FeaturedJobs />
        <TopCompanies />
      </div>
    </>
  );
}

/** "Công ty nổi bật": cùng thẻ công ty với trang /cong-ty. */
function TopCompanies() {
  const companies = useQuery({ queryKey: qk.companies.list(TOP_COMPANIES), queryFn: () => getCompanies(TOP_COMPANIES) });
  return (
    <Card as="section" aria-labelledby="top-companies" className="sm:p-6">
      <SectionHeader
        id="top-companies"
        title="Công ty nổi bật"
        action={
          <Link to="/cong-ty" className="flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
            Xem tất cả <ArrowRight className="size-4" />
          </Link>
        }
      />
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {companies.isPending
          ? Array.from({ length: 6 }, (_, k) => (
              <li key={k}>
                <Skeleton className="h-36 rounded-xl" />
              </li>
            ))
          : companies.data?.items.map((c) => (
              <li key={c.id} className="grid">
                <CompanyCard company={c} />
              </li>
            ))}
      </ul>
    </Card>
  );
}
