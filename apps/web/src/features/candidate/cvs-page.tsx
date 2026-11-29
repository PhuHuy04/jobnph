import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, FilePlus2, FileText, PenLine, Pencil, Star, Trash2, Upload } from 'lucide-react';
import { Link } from 'react-router';
import { useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { cvFilePath, deleteCv, getMyCvs, renameCv, setDefaultCv, uploadCv } from '@/api/endpoints/cvs';
import { getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { Cv } from '@/api/schemas/candidate';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Card, PageTitle } from '@/components/ui/card';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { checkCvFile } from '@/lib/file-checks';
import { formatDate, formatFileSize } from '@/lib/format';
import { openBlob } from '@/lib/open-blob';

const MAX_CVS = 10; // trùng MAX_CVS của backend
const titleError = (t: string) => (t.trim().length < 2 || t.trim().length > 100 ? 'Tên CV từ 2 đến 100 ký tự' : null);

export function CvsPage() {
  const queryClient = useQueryClient();
  const cvs = useQuery({ queryKey: qk.me.cvs, queryFn: getMyCvs });
  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.me.cvs });
  const [renaming, setRenaming] = useState<Cv | null>(null);
  const [deleting, setDeleting] = useState<Cv | null>(null);

  const makeDefault = useMutation({ mutationFn: setDefaultCv, onSuccess: () => (refresh(), toast.success('Đã đặt CV mặc định')), onError: (e) => toast.error(getErrorMessage(e)) });
  const full = (cvs.data?.length ?? 0) >= MAX_CVS;

  return (
    <div>
      <PageTitle
        title="CV của tôi"
        description="CV mặc định được chọn sẵn khi bạn ứng tuyển. Khi nộp, hệ thống lưu lại bản sao CV nên sửa/xóa CV sau đó không ảnh hưởng hồ sơ đã nộp."
        actions={
          full ? null : (
            <Link to="/ung-vien/cv/tao" className={buttonVariants({ variant: 'accent' })}>
              <FilePlus2 className="size-4" /> Tạo CV online
            </Link>
          )
        }
      />
      <UploadForm disabled={full} onUploaded={refresh} />
      {full && <p className="mt-2 text-sm text-amber-700">Bạn đã có tối đa 10 CV. Hãy xóa bớt CV cũ để tải CV mới.</p>}

      <div className="mt-6">
        {cvs.isPending ? (
          <LoadingState rows={3} />
        ) : cvs.isError ? (
          <ErrorState error={cvs.error} onRetry={() => cvs.refetch()} />
        ) : cvs.data.length === 0 ? (
          <EmptyState title="Bạn chưa có CV nào" description="Tải CV dạng PDF (tối đa 5 MB) để bắt đầu ứng tuyển." />
        ) : (
          <ul className="space-y-3">
            {cvs.data.map((cv) => (
              <li key={cv.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4">
                <FileText className="size-9 shrink-0 text-red-500" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{cv.title}</h3>
                    {cv.isDefault && <Badge tone="accent">Mặc định</Badge>}
                    {cv.type === 'BUILDER' && <Badge tone="purple">Tạo online</Badge>}
                  </div>
                  <p className="text-xs text-slate-500">
                    {cv.fileName} · {formatFileSize(cv.fileSize)} · cập nhật {formatDate(cv.modifiedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => openBlob(cvFilePath(cv.id)).catch((e) => toast.error(getErrorMessage(e)))}>
                    <Eye className="size-4" /> Xem
                  </Button>
                  {cv.type === 'BUILDER' && (
                    <Link to={`/ung-vien/cv/${cv.id}/sua`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                      <PenLine className="size-4" /> Sửa
                    </Link>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => setRenaming(cv)}>
                    <Pencil className="size-4" /> Đổi tên
                  </Button>
                  {!cv.isDefault && (
                    <Button size="sm" variant="ghost" loading={makeDefault.isPending && makeDefault.variables === cv.id} onClick={() => makeDefault.mutate(cv.id)}>
                      <Star className="size-4" /> Đặt làm mặc định
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setDeleting(cv)} aria-label={`Xóa ${cv.title}`}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {renaming && <RenameDialog cv={renaming} onClose={() => setRenaming(null)} onDone={refresh} />}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Xóa CV?"
        description={`CV "${deleting?.title}" sẽ bị xóa. Các hồ sơ đã nộp bằng CV này vẫn giữ nguyên bản sao.`}
        confirmLabel="Xóa CV"
        danger
        onConfirm={async () => {
          try {
            await deleteCv(deleting!.id);
            toast.success('Đã xóa CV');
            refresh();
          } catch (e) {
            toast.error(getErrorMessage(e));
          }
        }}
      />
    </div>
  );
}

function UploadForm({ disabled, onUploaded }: { disabled: boolean; onUploaded: () => void }) {
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<{ title?: string; file?: string }>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: () => uploadCv(title.trim(), file!),
    onSuccess: () => {
      toast.success('Tải CV thành công');
      setTitle('');
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      onUploaded();
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next = { title: titleError(title) ?? undefined, file: file ? (checkCvFile(file) ?? undefined) : 'Vui lòng chọn file PDF' };
    setError(next);
    if (!next.title && !next.file) upload.mutate();
  };

  return (
    <Card>
      <form noValidate onSubmit={onSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-start">
        <Field label="Tên CV" error={error.title}>
          <Input value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder="Ví dụ: CV Kế toán 2026" disabled={disabled} />
        </Field>
        <Field label="File PDF (tối đa 5 MB)" error={error.file}>
          <Input ref={fileRef} type="file" accept="application/pdf,.pdf" className="py-1.5" disabled={disabled} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </Field>
        <Button type="submit" className="md:mt-7" loading={upload.isPending} disabled={disabled}>
          <Upload className="size-4" /> Tải lên
        </Button>
      </form>
      {upload.isError && <p role="alert" className="mt-2 text-sm text-red-600">{getErrorMessage(upload.error)}</p>}
    </Card>
  );
}

function RenameDialog({ cv, onClose, onDone }: { cv: Cv; onClose: () => void; onDone: () => void }) {
  const [title, setTitle] = useState(cv.title);
  const [touched, setTouched] = useState(false);
  const rename = useMutation({ mutationFn: () => renameCv(cv.id, title.trim()), onSuccess: () => (onDone(), onClose()) });
  const err = touched ? titleError(title) : null;
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Đổi tên CV"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          <Button loading={rename.isPending} onClick={() => (setTouched(true), !titleError(title) && rename.mutate())}>Lưu</Button>
        </>
      }
    >
      <Field label="Tên CV" error={err ?? (rename.isError ? getErrorMessage(rename.error) : undefined)}>
        <Input value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} />
      </Field>
    </Dialog>
  );
}
