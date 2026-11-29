import { useMutation } from '@tanstack/react-query';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { checkImageFile } from '@/lib/file-checks';
import { cn } from '@/lib/cn';

type Props = {
  label: string;
  url: string | null;
  upload: (f: File) => Promise<unknown>;
  /** Có thì hiện nút "Xóa ảnh" (khi đang có ảnh) để quay về ảnh mặc định. */
  remove?: () => Promise<unknown>;
  onDone: () => void;
  wide?: boolean;
};

/** Upload logo / ảnh bìa: kiểm tra định dạng + dung lượng ở trình duyệt trước, rồi gửi API. */
export function ImageUploader({ label, url, upload, remove, onDone, wide }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [confirming, setConfirming] = useState(false);
  const lower = label.toLowerCase();
  const m = useMutation({ mutationFn: upload, onSuccess: () => (toast.success(`Đã cập nhật ${lower}`), onDone()), onError: (e) => toast.error(getErrorMessage(e)) });
  const del = useMutation({
    mutationFn: () => remove!(),
    onSuccess: () => (toast.success(`Đã xóa ${lower}`), onDone()),
    onError: (e) => toast.error(getErrorMessage(e)),
  });
  const pick = (f?: File) => {
    if (!f) return;
    const err = checkImageFile(f);
    if (err) toast.error(err);
    else m.mutate(f);
    if (ref.current) ref.current.value = '';
  };
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-slate-700">{label}</p>
      <div className={cn('flex items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50', wide ? 'h-32 w-full' : 'size-28')}>
        {url ? <img src={url} alt={label} className={cn('size-full', wide ? 'object-cover' : 'object-contain')} /> : <ImagePlus className="size-8 text-slate-400" aria-hidden="true" />}
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label={`Chọn ${lower}`} onChange={(e) => pick(e.target.files?.[0])} />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" loading={m.isPending} disabled={del.isPending} onClick={() => ref.current?.click()}>
          {url ? 'Đổi ảnh' : 'Chọn ảnh'}
        </Button>
        {url && remove && (
          <Button size="sm" variant="ghost" className="text-red-600" loading={del.isPending} disabled={m.isPending} onClick={() => setConfirming(true)} aria-label={`Xóa ${lower}`}>
            <Trash2 className="size-4" aria-hidden="true" /> Xóa ảnh
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Xóa ${lower}?`}
        description={`Trang công ty sẽ hiện ${wide ? 'nền mặc định' : 'chữ cái viết tắt'} thay cho ảnh này.`}
        confirmLabel="Xóa ảnh"
        danger
        onConfirm={async () => {
          await del.mutateAsync().catch(() => undefined);
        }}
      />
    </div>
  );
}
