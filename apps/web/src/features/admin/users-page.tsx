import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { getAdminUsers, lockUser, unlockUser } from '@/api/endpoints/admin';
import { getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { AdminUser } from '@/api/schemas/admin';
import { UserRole, UserStatus } from '@/api/schemas/enums';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { formatDate, formatNumber } from '@/lib/format';
import { labels, options } from '@/lib/labels';
import { ReasonDialog } from './reason-dialog';

type Params = { q?: string; role?: UserRole; status?: UserStatus; page: number; limit: number };

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [params, setParams] = useState<Params>({ page: 1, limit: 20 });
  const [q, setQ] = useState('');
  const [locking, setLocking] = useState<AdminUser | null>(null);
  const query = useQuery({ queryKey: qk.admin.users(params), queryFn: () => getAdminUsers(params), placeholderData: keepPreviousData });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
  const unlock = useMutation({ mutationFn: unlockUser, onSuccess: () => (toast.success('Đã mở khóa'), refresh()), onError: (e) => toast.error(getErrorMessage(e)) });
  const set = (patch: Partial<Params>) => setParams((p) => ({ ...p, ...patch, page: patch.page ?? 1 }));
  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    set({ q: q.trim() || undefined });
  };

  return (
    <div>
      <PageTitle title="Người dùng" description="Khóa tài khoản sẽ đăng xuất người đó khỏi mọi thiết bị (thu hồi toàn bộ refresh token)." />
      <form role="search" onSubmit={onSearch} className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_180px_180px_auto]">
        <Input type="search" aria-label="Tìm theo email hoặc tên" placeholder="Email hoặc họ tên…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="Vai trò" value={params.role ?? ''} onChange={(e) => set({ role: (e.target.value || undefined) as UserRole | undefined })}>
          <option value="">Mọi vai trò</option>
          {options(labels.role).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <Select aria-label="Trạng thái" value={params.status ?? ''} onChange={(e) => set({ status: (e.target.value || undefined) as UserStatus | undefined })}>
          <option value="">Mọi trạng thái</option>
          {options(labels.userStatus).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <Button type="submit"><Search className="size-4" /> Tìm</Button>
      </form>
      {query.isPending ? (
        <LoadingState rows={5} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState title="Không tìm thấy người dùng" />
      ) : (
        <>
          <p className="mb-2 text-sm text-slate-500">{formatNumber(query.data.meta.total)} người dùng</p>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="table-stack w-full min-w-[760px] text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Người dùng</th>
                  <th className="px-4 py-3">Vai trò</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Ngày tạo</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {query.data.items.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{u.fullName}</p>
                      <p className="text-xs text-slate-500">{u.email}{!u.emailVerified && ' · chưa xác minh email'}</p>
                    </td>
                    <td data-label="Vai trò" className="px-4 py-3">{labels.role[u.role]}</td>
                    <td data-label="Trạng thái" className="px-4 py-3">
                      <Badge tone={u.status === 'LOCKED' ? 'red' : 'green'}>{labels.userStatus[u.status]}</Badge>
                      {u.lockedReason && <p className="mt-1 text-xs text-slate-500">Lý do: {u.lockedReason}</p>}
                    </td>
                    <td data-label="Ngày tạo" className="px-4 py-3">{formatDate(u.createdAt)}</td>
                    <td data-label="Thao tác" className="px-4 py-3 text-right">
                      {u.role !== 'ADMIN' &&
                        (u.status === 'ACTIVE' ? (
                          <Button size="sm" variant="outline" className="text-red-600" onClick={() => setLocking(u)}>Khóa</Button>
                        ) : (
                          <Button size="sm" variant="outline" loading={unlock.isPending && unlock.variables === u.id} onClick={() => unlock.mutate(u.id)}>Mở khóa</Button>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination className="mt-6" page={params.page} totalPages={query.data.meta.totalPages} onChange={(page) => set({ page })} />
        </>
      )}
      <ReasonDialog
        open={!!locking}
        onOpenChange={(o) => !o && setLocking(null)}
        title={`Khóa tài khoản ${locking?.email ?? ''}`}
        description="Người dùng sẽ không đăng nhập được và bị đăng xuất khỏi mọi thiết bị."
        min={5}
        max={500}
        confirmLabel="Khóa tài khoản"
        onConfirm={async (reason) => {
          await lockUser(locking!.id, reason);
          toast.success('Đã khóa tài khoản');
          refresh();
        }}
      />
    </div>
  );
}
