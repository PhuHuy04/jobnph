import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { getAdminReviews, hideReview, unhideReview, type AdminReviewParams } from '@/api/endpoints/reviews';
import { getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { AdminReviewRow } from '@/api/schemas/reviews';
import { Stars } from '@/components/shared/stars';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { FilterTabs } from '@/components/ui/tabs';
import { formatDate } from '@/lib/format';
import { ReasonDialog } from './reason-dialog';

/** /admin/danh-gia — ẩn đánh giá vi phạm (không tính vào điểm, không hiện công khai) hoặc bỏ ẩn. */
export function AdminReviewsPage() {
  const queryClient = useQueryClient();
  const [params, setParams] = useState<AdminReviewParams>({ hidden: 'false', page: 1, limit: 20 });
  const [q, setQ] = useState('');
  const [hiding, setHiding] = useState<AdminReviewRow | null>(null);
  const query = useQuery({ queryKey: qk.admin.reviews(params), queryFn: () => getAdminReviews(params), placeholderData: keepPreviousData });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'reviews'] });
  const unhide = useMutation({ mutationFn: unhideReview, onSuccess: () => (toast.success('Đã bỏ ẩn, điểm công ty được tính lại'), refresh()), onError: (e) => toast.error(getErrorMessage(e)) });
  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setParams((p) => ({ ...p, page: 1, q: q.trim() || undefined }));
  };
  return (
    <div>
      <PageTitle title="Đánh giá công ty" description="Đánh giá bị ẩn không hiển thị công khai và không tính vào điểm trung bình." />
      <FilterTabs
        className="mb-4"
        value={params.hidden}
        onChange={(hidden) => setParams((p) => ({ ...p, hidden, page: 1 }))}
        tabs={[{ value: 'false', label: 'Đang hiển thị' }, { value: 'true', label: 'Đã ẩn' }]}
      />
      <form role="search" onSubmit={onSearch} className="mb-4 flex gap-2">
        <Input type="search" aria-label="Tìm theo tên công ty hoặc tiêu đề" placeholder="Tên công ty hoặc tiêu đề…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button type="submit"><Search className="size-4" /> Tìm</Button>
      </form>
      {query.isPending ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState title="Không có đánh giá nào" />
      ) : (
        <>
          <ul className="space-y-3">
            {query.data.items.map((r) => (
              <li key={r.id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Stars value={r.rating} />
                      <span className="font-semibold text-slate-900">{r.title}</span>
                      {r.isAnonymous && <Badge>Ẩn danh</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <Link to={`/cong-ty/${r.company.slug}`} className="text-brand-700 hover:underline">{r.company.name}</Link> · {r.author.fullName} ({r.author.email}) · {formatDate(r.createdAt)}
                    </p>
                  </div>
                  {r.isHidden ? (
                    <Button size="sm" variant="outline" loading={unhide.isPending && unhide.variables === r.id} onClick={() => unhide.mutate(r.id)}>Bỏ ẩn</Button>
                  ) : (
                    <Button size="sm" variant="danger" onClick={() => setHiding(r)}>Ẩn</Button>
                  )}
                </div>
                <p className="mt-2 text-slate-700"><span className="font-medium text-emerald-700">Ưu điểm: </span>{r.pros}</p>
                <p className="text-slate-700"><span className="font-medium text-red-700">Nhược điểm: </span>{r.cons}</p>
                {r.isHidden && r.hiddenReason && <p className="mt-2 text-red-700">Lý do ẩn: {r.hiddenReason}</p>}
              </li>
            ))}
          </ul>
          <Pagination page={params.page} totalPages={query.data.meta.totalPages} onChange={(page) => setParams((p) => ({ ...p, page }))} />
        </>
      )}
      <ReasonDialog
        open={!!hiding}
        onOpenChange={(o) => !o && setHiding(null)}
        title="Ẩn đánh giá?"
        description={hiding ? `"${hiding.title}" — ${hiding.company.name}` : undefined}
        min={5}
        max={500}
        confirmLabel="Ẩn đánh giá"
        onConfirm={async (reason) => {
          await hideReview(hiding!.id, reason);
          toast.success('Đã ẩn đánh giá, điểm công ty được tính lại');
          await refresh();
        }}
      />
    </div>
  );
}
