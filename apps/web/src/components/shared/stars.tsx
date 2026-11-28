import { Star } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Hiển thị sao (chỉ đọc). Tô theo điểm làm tròn tới nửa sao gần nhất. */
export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('inline-flex text-amber-400', className)} role="img" aria-label={`${value.toFixed(1)} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn('size-4', value >= i - 0.25 ? 'fill-current' : value >= i - 0.75 ? 'fill-amber-200' : 'text-slate-300')} aria-hidden="true" />
      ))}
    </span>
  );
}

/** Chọn số sao — nhóm radio thật (bàn phím + trình đọc màn hình dùng được). */
export function StarInput({ value, onChange, name = 'rating' }: { value: number | undefined; onChange: (v: number) => void; name?: string }) {
  return (
    <div role="radiogroup" aria-label="Số sao" className="flex gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <label key={i} className="cursor-pointer rounded p-0.5 focus-within:ring-2 focus-within:ring-brand-500">
          <input type="radio" name={name} value={i} checked={value === i} onChange={() => onChange(i)} className="sr-only" aria-label={`${i} sao`} />
          <Star className={cn('size-7', value && value >= i ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} aria-hidden="true" />
        </label>
      ))}
    </div>
  );
}
