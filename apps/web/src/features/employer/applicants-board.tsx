import { DndContext, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query';
import { GripVertical } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { changeStatus, getApplicants } from '@/api/endpoints/employer';
import { getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { ApplicantRow } from '@/api/schemas/applications';
import { ApplicationStatus } from '@/api/schemas/enums';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { PersonAvatar } from '@/components/shared/person-avatar';
import { Select, Textarea } from '@/components/ui/input';
import { employerNextStatuses, moveError } from '@/lib/application-status';
import { cn } from '@/lib/cn';
import { labels } from '@/lib/labels';

const COLUMNS = ApplicationStatus.options; // đúng thứ tự máy trạng thái
const PARAMS = (status: ApplicationStatus) => ({ status, page: 1, limit: 50 });

/**
 * Bảng ứng viên dạng cột theo trạng thái (kéo thả bằng @dnd-kit).
 * Chỉ thả được vào trạng thái backend cho phép (moveError = cùng luật employerNextStatuses).
 * Menu "Chuyển sang…" trên mỗi thẻ dùng CÙNG hàm xử lý — cho bàn phím và điện thoại.
 */
export function ApplicantsBoard({ jobId }: { jobId: number }) {
  const queryClient = useQueryClient();
  const columns = useQueries({
    queries: COLUMNS.map((s) => ({ queryKey: qk.employer.applicants(jobId, PARAMS(s)), queryFn: () => getApplicants(jobId, PARAMS(s)) })),
  });
  const counts = columns.find((c) => c.data)?.data?.meta.statusCounts ?? {};
  const [dragging, setDragging] = useState<ApplicantRow | null>(null);
  const [pending, setPending] = useState<{ app: ApplicantRow; to: ApplicationStatus } | null>(null);
  const [note, setNote] = useState('');
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));

  const change = useMutation({
    mutationFn: () => changeStatus(pending!.app.id, pending!.to, note.trim() || undefined),
    onSuccess: () => {
      toast.success(`Đã chuyển ${pending!.app.fullName} sang "${labels.applicationStatus[pending!.to]}"`);
      setPending(null);
      setNote('');
      void queryClient.invalidateQueries({ queryKey: qk.employer.all });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: ['employer', 'applicants', jobId] }),
  });

  /** Dùng chung cho thả chuột/bàn phím và menu "Chuyển sang…". */
  const handleMove = (app: ApplicantRow, to: ApplicationStatus) => {
    if (app.status === to) return;
    const err = moveError(app.status, to);
    if (err) {
      toast.error(err);
      return;
    }
    change.reset();
    setPending({ app, to });
  };

  const onDragStart = (e: DragStartEvent) => setDragging((e.active.data.current?.app as ApplicantRow | undefined) ?? null);
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    const app = e.active.data.current?.app as ApplicantRow | undefined;
    const to = e.over?.id as ApplicationStatus | undefined;
    if (app && to) handleMove(app, to);
  };

  return (
    <>
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:snap-none sm:px-0">
          {COLUMNS.map((status, i) => (
            <Column
              key={status}
              status={status}
              count={counts[status] ?? 0}
              items={columns[i].data?.items}
              loading={columns[i].isPending}
              error={columns[i].isError}
              state={dragging ? (dragging.status === status ? 'source' : moveError(dragging.status, status) ? 'blocked' : 'allowed') : 'idle'}
              onMove={handleMove}
            />
          ))}
        </div>
      </DndContext>

      <Dialog
        open={!!pending}
        onOpenChange={(o) => !o && setPending(null)}
        title={pending ? `Chuyển sang "${labels.applicationStatus[pending.to]}"?` : ''}
        description={pending ? `${pending.app.fullName} sẽ nhận thông báo về thay đổi này.` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setPending(null)}>Hủy</Button>
            <Button variant={pending?.to === 'REJECTED' ? 'danger' : 'primary'} loading={change.isPending} onClick={() => change.mutate()}>Xác nhận</Button>
          </>
        }
      >
        {pending && <p className="mb-3 text-sm text-slate-700">Ứng viên: <strong>{pending.app.fullName}</strong></p>}
        {change.isError && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{getErrorMessage(change.error)}</p>}
        <Field label="Ghi chú gửi ứng viên (không bắt buộc)" hint="Tối đa 1000 ký tự">
          <Textarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </Dialog>
    </>
  );
}

type ColumnProps = {
  status: ApplicationStatus;
  count: number;
  items: ApplicantRow[] | undefined;
  loading: boolean;
  error: boolean;
  state: 'idle' | 'source' | 'allowed' | 'blocked';
  onMove: (app: ApplicantRow, to: ApplicationStatus) => void;
};

function Column({ status, count, items, loading, error, state, onMove }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const label = `${labels.applicationStatus[status]} (${count})`;
  return (
    <section
      ref={setNodeRef}
      aria-label={label}
      data-status={status}
      className={cn(
        'flex w-[78vw] max-w-72 shrink-0 snap-start flex-col rounded-xl border-2 sm:w-64 bg-slate-50 p-2 transition-colors',
        state === 'allowed' ? (isOver ? 'border-emerald-500 bg-emerald-50' : 'border-emerald-300') : 'border-transparent',
        state === 'blocked' && 'opacity-50',
      )}
    >
      <h3 className="mb-2 flex items-center justify-between px-1 text-sm font-semibold text-slate-700">
        {labels.applicationStatus[status]}
        <span className="rounded-full bg-white px-2 text-xs text-slate-500">{count}</span>
      </h3>
      <div className="flex min-h-24 flex-col gap-2">
        {loading && <p className="px-1 text-xs text-slate-400">Đang tải…</p>}
        {error && <p className="px-1 text-xs text-red-600">Không tải được</p>}
        {items?.map((a) => <BoardCard key={a.id} app={a} onMove={onMove} />)}
        {count > (items?.length ?? 0) && <p className="px-1 text-xs text-slate-400">Còn {count - (items?.length ?? 0)} hồ sơ — xem ở dạng bảng</p>}
      </div>
    </section>
  );
}

function BoardCard({ app, onMove }: { app: ApplicantRow; onMove: (app: ApplicantRow, to: ApplicationStatus) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: app.id, data: { app } });
  const next = employerNextStatuses(app.status);
  return (
    <article
      ref={setNodeRef}
      data-testid={`card-${app.id}`}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={cn('rounded-lg border border-slate-200 bg-white p-2.5 text-sm shadow-sm', isDragging && 'relative z-10 shadow-lg ring-2 ring-brand-400')}
    >
      <div className="flex items-center gap-2">
        <button type="button" className="-m-1 cursor-grab touch-none rounded p-1 text-slate-400 hover:text-slate-600" aria-label={`Kéo ${app.fullName}`} {...listeners} {...attributes}>
          <GripVertical className="size-4" aria-hidden="true" />
        </button>
        <PersonAvatar name={app.fullName} url={app.avatarUrl} className="size-8 text-xs" />
        <div className="min-w-0 flex-1">
          <Link to={`/nha-tuyen-dung/ho-so/${app.id}`} className="block truncate font-medium text-slate-900 hover:text-brand-700">{app.fullName}</Link>
          <p className="truncate text-xs text-slate-500">{app.headline ?? app.email}</p>
        </div>
      </div>
      {next.length > 0 && (
        <Select
          aria-label={`Chuyển ${app.fullName} sang…`}
          className="mt-2 h-9 py-0 text-sm sm:h-8 sm:text-xs"
          value=""
          onChange={(e) => e.target.value && onMove(app, e.target.value as ApplicationStatus)}
        >
          <option value="">Chuyển sang…</option>
          {next.map((s) => <option key={s} value={s}>{labels.applicationStatus[s]}</option>)}
        </Select>
      )}
    </article>
  );
}
