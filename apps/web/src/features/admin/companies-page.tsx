import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { getAdminCompanies, rejectCompany, verifyCompany } from '@/api/endpoints/admin';
import { getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { AdminCompanyRow } from '@/api/schemas/companies';
import { CompanyVerifyStatus } from '@/api/schemas/enums';
import { CompanyLogo } from '@/components/shared/company-logo';
import { CompanyStatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { PageTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { RichText } from '@/components/ui/rich-text';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { FilterTabs } from '@/components/ui/tabs';
import { formatDate } from '@/lib/format';
import { labels } from '@/lib/labels';
import { ReasonDialog } from './reason-dialog';

const TABS = CompanyVerifyStatus.options.map((s) => ({ value: s, label: labels.companyStatus[s] }));

export function AdminCompaniesPage() {
  const queryClient = useQueryClient();
  const [params, setParams] = useState<{ status: CompanyVerifyStatus; q?: string; page: number; limit: number }>({ status: 'PENDING', page: 1, limit: 10 });
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<AdminCompanyRow | null>(null);
  const query = useQuery({ queryKey: qk.admin.companies(params), queryFn: () => getAdminCompanies(params), placeholderData: keepPreviousData });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'companies'] });
  const verify = useMutation({ mutationFn: verifyCompany, onSuccess: () => (toast.success('Đã xác minh công ty, NTD đã được thông báo'), refresh()), onError: (e) => toast.error(getErrorMessage(e)) });
  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setParams((p) => ({ ...p, q: q.trim() || undefined, page: 1 }));
  };

  return (
    <div>
      <PageTitle title="Duyệt công ty" description="Kiểm tra mã số thuế và thông tin trước khi xác minh. Chỉ công ty đã xác minh mới gửi tin đi duyệt được." />
      <FilterTabs tabs={TABS} value={params.status} onChange={(status) => setParams((p) => ({ ...p, status, page: 1 }))} className="mb-4" />
      <form role="search" onSubmit={onSearch} className="mb-4 flex gap-2">
        <Input type="search" aria-label="Tên công ty" placeholder="Tìm theo tên công ty…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button type="submit"><Search className="size-4" /> Tìm</Button>
      </form>
      {query.isPending ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState title={params.status === 'PENDING' ? 'Không có công ty nào chờ duyệt' : 'Không có công ty'} />
      ) : (
        <>
          <ul className="space-y-3">
            {query.data.items.map((c) => (
              <li key={c.id} className="rounded-xl border border-slate-200 bg-white">
                <div className="flex items-start gap-3 p-4">
                  <CompanyLogo name={c.name} url={c.logoUrl} className="size-12" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <p className="min-w-0 font-semibold text-slate-900">{c.name}</p>
                      <CompanyStatusBadge status={c.verifyStatus} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">MST {c.taxCode} · gửi ngày {formatDate(c.createdAt)}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {c.verifyStatus === 'PENDING' && (
                        <>
                          <Button size="sm" loading={verify.isPending && verify.variables === c.id} onClick={() => verify.mutate(c.id)}>Xác minh</Button>
                          <Button size="sm" variant="outline" className="text-red-600" onClick={() => setRejecting(c)}>Từ chối</Button>
                        </>
                      )}
                      <Button size="sm" variant="ghost" className="px-2 sm:ml-auto" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>
                        {open === c.id ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />} Chi tiết
                      </Button>
                    </div>
                  </div>
                </div>
                {open === c.id && (
                  <div className="space-y-2 border-t border-slate-100 p-4 text-sm text-slate-700">
                    {c.rejectReason && <p className="text-red-600">Lý do từ chối trước: {c.rejectReason}</p>}
                    <p><span className="text-slate-500">Quy mô:</span> {c.size ? labels.companySize[c.size] : '—'}</p>
                    <p><span className="text-slate-500">Website:</span> {c.website ? <a href={c.website} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline">{c.website}</a> : '—'}</p>
                    <p><span className="text-slate-500">Email / SĐT:</span> {c.email ?? '—'} · {c.phone ?? '—'}</p>
                    <div>
                      <span className="text-slate-500">Địa chỉ:</span>
                      <ul className="ml-4 list-disc">
                        {c.addresses.map((a) => <li key={a.id}>{[a.addressDetail, a.wardName, a.provinceName].filter(Boolean).join(', ')}</li>)}
                      </ul>
                    </div>
                    {c.description && <RichText html={c.description} className="rounded-lg bg-slate-50 p-3" />}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <Pagination className="mt-6" page={params.page} totalPages={query.data.meta.totalPages} onChange={(page) => setParams((p) => ({ ...p, page }))} />
        </>
      )}
      <ReasonDialog
        open={!!rejecting}
        onOpenChange={(o) => !o && setRejecting(null)}
        title={`Từ chối ${rejecting?.name ?? ''}`}
        description="NTD sẽ thấy lý do này và sửa lại hồ sơ."
        min={10}
        max={500}
        confirmLabel="Từ chối"
        onConfirm={async (reason) => {
          await rejectCompany(rejecting!.id, reason);
          toast.success('Đã từ chối công ty');
          refresh();
        }}
      />
    </div>
  );
}
