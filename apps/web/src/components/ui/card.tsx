import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

/** Khung trắng dùng chung cho mọi khối nội dung. `as` để giữ đúng ngữ nghĩa (section, nav…). */
export function Card({ className, as: Tag = 'div', ...props }: HTMLAttributes<HTMLElement> & { as?: 'div' | 'section' | 'nav' | 'article' }) {
  return <Tag className={cn('rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5', className)} {...props} />;
}

export function PageTitle({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
