import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

const soft = {
  slate: 'bg-slate-100 text-slate-700',
  brand: 'bg-brand-50 text-brand-700',
  accent: 'bg-accent-50 text-accent-700',
  green: 'bg-emerald-50 text-emerald-700',
  red: 'bg-red-50 text-red-700',
  yellow: 'bg-amber-50 text-amber-700',
  purple: 'bg-violet-50 text-violet-700',
  sky: 'bg-sky-50 text-sky-700',
};
const solid: Record<keyof typeof soft, string> = {
  slate: 'bg-slate-700 text-white',
  brand: 'bg-brand-700 text-white',
  accent: 'bg-accent-500 text-white',
  green: 'bg-emerald-500 text-white',
  red: 'bg-red-600 text-white',
  yellow: 'bg-amber-400 text-amber-950',
  purple: 'bg-violet-500 text-white',
  sky: 'bg-sky-500 text-white',
};
export type BadgeTone = keyof typeof soft;

type Props = HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone;
  /** soft: nhãn thông tin (trạng thái, địa điểm…); solid: nhãn nhấn mạnh viết hoa (HOT, GẤP, MỚI). */
  variant?: 'soft' | 'solid';
};

/** Nhãn dùng chung cho toàn web. Không tự viết <span> nhãn riêng. */
export function Badge({ tone = 'slate', variant = 'soft', className, ...props }: Props) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap',
        variant === 'solid' ? 'rounded px-1.5 py-px text-[11px] font-bold tracking-wide uppercase' : 'rounded-full px-2.5 py-0.5 text-xs font-medium',
        (variant === 'solid' ? solid : soft)[tone],
        className,
      )}
      {...props}
    />
  );
}
