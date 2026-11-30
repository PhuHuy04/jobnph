import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/errors';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { getNotifications, markAllRead, markRead } from '@/api/endpoints/notifications';
import { qk } from '@/api/query-keys';
import type { Notification } from '@/api/schemas/notifications';
import { Button } from '@/components/ui/button';
import { PageTitle } from '@/components/ui/card';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { cn } from '@/lib/cn';
import { formatRelative } from '@/lib/format';

/** Dùng chung cho ứng viên và NTD. Bấm thông báo → đánh dấu đã đọc → đi tới `link` do backend gắn. */
export function NotificationsPage() {
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const params = { page, limit: 20 };
  const query = useQuery({ queryKey: qk.notifications.list(params), queryFn: () => getNotifications(params), placeholderData: keepPreviousData });
  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.notifications.all });
  const readAll = useMutation({ mutationFn: markAllRead, onSuccess: refresh, onError: (e) => toast.error(getErrorMessage(e)) });

  const open = async (n: Notification) => {
    if (!n.readAt) {
      await markRead(n.id).catch(() => undefined); // đọc lỗi cũng không chặn việc mở link
      refresh();
    }
    if (n.link?.startsWith('/')) navigate(n.link);
  };

  return (
    <div>
      <PageTitle
        title="Thông báo"
        actions={
          <Button variant="outline" size="sm" loading={readAll.isPending} onClick={() => readAll.mutate()}>
            <CheckCheck className="size-4" /> Đánh dấu tất cả đã đọc
          </Button>
        }
      />
      {query.isPending ? (
        <LoadingState rows={5} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState title="Chưa có thông báo nào" />
      ) : (
        <>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {query.data.items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => open(n)} className={cn('flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50', !n.readAt && 'bg-brand-50/50')}>
                  <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-accent-500')} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-sm', n.readAt ? 'text-slate-700' : 'font-semibold text-slate-900')}>{n.title}</span>
                    {n.body && <span className="block truncate text-sm text-slate-600">{n.body}</span>}
                    <span className="text-xs text-slate-400">{formatRelative(n.createdAt)}</span>
                  </span>
                  {!n.readAt && <span className="sr-only">(chưa đọc)</span>}
                </button>
              </li>
            ))}
          </ul>
          <Pagination className="mt-6" page={page} totalPages={query.data.meta.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
