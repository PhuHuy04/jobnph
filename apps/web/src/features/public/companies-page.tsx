import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { getCompanies } from '@/api/endpoints/companies';
import { qk } from '@/api/query-keys';
import { CompanyCard } from '@/components/shared/company-card';
import { LocationSelect } from '@/components/shared/location-select';
import { Button } from '@/components/ui/button';
import { PageTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';

const posInt = (v: string | null) => (v && /^\d+$/.test(v) && Number(v) > 0 ? Number(v) : undefined);

export function CompaniesPage() {
  const [sp, setSp] = useSearchParams();
  const params = { q: sp.get('q')?.trim().slice(0, 100) || undefined, provinceId: posInt(sp.get('provinceId')), page: posInt(sp.get('page')) ?? 1, limit: 12 };
  const [q, setQ] = useState(params.q ?? '');
  const query = useQuery({ queryKey: qk.companies.list(params), queryFn: () => getCompanies(params), placeholderData: keepPreviousData });

  const update = (patch: Partial<typeof params>) => {
    const next = { ...params, ...patch, page: patch.page ?? 1 };
    const out = new URLSearchParams();
    if (next.q) out.set('q', next.q);
    if (next.provinceId) out.set('provinceId', String(next.provinceId));
    if (next.page > 1) out.set('page', String(next.page));
    setSp(out);
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    update({ q: q.trim() || undefined });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <PageTitle title="Danh sách công ty" description="Các công ty đã được JobNPH xác minh" />
      <form role="search" onSubmit={onSubmit} className="mb-6 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_240px_auto]">
        <Input type="search" aria-label="Tên công ty" placeholder="Nhập tên công ty…" value={q} onChange={(e) => setQ(e.target.value)} />
        <LocationSelect withWard={false} provinceId={params.provinceId} idPrefix="company" onChange={(v) => update({ provinceId: v.provinceId })} />
        <Button type="submit"><Search className="size-4" /> Tìm</Button>
      </form>
      {query.isPending ? (
        <LoadingState rows={3} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState title="Không tìm thấy công ty phù hợp" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {query.data.items.map((c) => <CompanyCard key={c.id} company={c} />)}
          </div>
          <Pagination className="mt-6" page={params.page} totalPages={query.data.meta.totalPages} onChange={(page) => update({ page })} />
        </>
      )}
    </div>
  );
}
