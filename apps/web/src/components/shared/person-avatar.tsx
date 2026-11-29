import { cn } from '@/lib/cn';

/** Ảnh đại diện ứng viên; chưa có ảnh thì hiện chữ cái đầu của tên (tên Việt: lấy chữ cuối). */
export function PersonAvatar({ name, url, className }: { name: string; url: string | null | undefined; className?: string }) {
  const base = cn('flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-100 font-semibold text-brand-700', className ?? 'size-10');
  if (url) {
    return (
      <span className={base}>
        <img src={url} alt="" className="size-full object-cover" loading="lazy" />
      </span>
    );
  }
  return (
    <span className={base} aria-hidden="true">
      {name.trim().split(/\s+/).pop()?.[0]?.toUpperCase() ?? '?'}
    </span>
  );
}
