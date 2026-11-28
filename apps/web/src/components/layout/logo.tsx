import { Link } from 'react-router';
import { cn } from '@/lib/cn';

/** Logo riêng của JobNPH (chữ J trắng trên nền xanh đậm + chấm cam). */
export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Link to="/" className={cn('flex items-center gap-2 font-bold', className)} aria-label="JobNPH — Trang chủ">
      <svg viewBox="0 0 64 64" className="size-8 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="#0b2a5b" />
        <path d="M20 18h10v20a10 10 0 0 1-10 10h-2v-8h2a2 2 0 0 0 2-2V26h-2z" fill="#fff" />
        <circle cx="44" cy="40" r="8" fill="#f97316" />
      </svg>
      <span className={cn('text-xl tracking-tight', light ? 'text-white' : 'text-brand-900')}>
        Job<span className="text-accent-500">NPH</span>
      </span>
    </Link>
  );
}
