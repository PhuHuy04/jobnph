import { useMutation } from '@tanstack/react-query';
import { ImagePlus } from 'lucide-react';
import { useRef } from 'react';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { checkImageFile } from '@/lib/file-checks';
import { cn } from '@/lib/cn';

type Props = { label: string; url: string | null; upload: (f: File) => Promise<unknown>; onDone: () => void; wide?: boolean };

/** Upload logo / ảnh bìa: kiểm tra định dạng + dung lượng ở trình duyệt trước, rồi gửi API. */
export function ImageUploader({ label, url, upload, onDone, wide }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const m = useMutation({ mutationFn: upload, onSuccess: () => (toast.success(`Đã cập nhật ${label.toLowerCase()}`), onDone()), onError: (e) => toast.error(getErrorMessage(e)) });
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
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label={`Chọn ${label.toLowerCase()}`} onChange={(e) => pick(e.target.files?.[0])} />
      <Button size="sm" variant="outline" className="mt-2" loading={m.isPending} onClick={() => ref.current?.click()}>Chọn ảnh</Button>
    </div>
  );
}
