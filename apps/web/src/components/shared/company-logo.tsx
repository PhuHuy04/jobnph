import { cn } from '@/lib/cn';

/** Logo công ty; chưa có logo thì hiện chữ cái đầu trên nền màu. */
export function CompanyLogo({ name, url, className }: { name: string; url: string | null; className?: string }) {
  const base = cn('flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white', className ?? 'size-14');
  if (url) {
    return (
      <div className={base}>
        <img src={url} alt={`Logo ${name}`} className="size-full object-contain" loading="lazy" />
      </div>
    );
  }
  const words = name.replace(/^(Công ty|CÔNG TY)\s+(TNHH|Cổ phần|CP)?\s*(MTV|Thương mại|Công nghệ)?\s*/i, '').split(/\s+/);
  const initials = words.slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  return (
    <div className={cn(base, 'bg-brand-50 font-bold text-brand-700')} aria-hidden="true">
      {initials || '?'}
    </div>
  );
}
