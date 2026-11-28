import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Props = {
  label?: ReactNode;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  /** id của ô nhập khi con không phải ô nhập trực tiếp (vd bọc trong Controller) */
  htmlFor?: string;
  /** 1 control (Input/Select/Textarea) — Field tự gắn id, aria-invalid, aria-describedby */
  children: ReactElement<Record<string, unknown>>;
};

/** Nhãn + ô nhập + dòng lỗi. Lỗi có role="alert" để trình đọc màn hình đọc ngay. */
export function Field({ label, error, hint, required, className, htmlFor, children }: Props) {
  const generated = useId();
  const id = htmlFor ?? generated;
  const msgId = `${id}-msg`;
  const control = isValidElement(children)
    ? cloneElement(children, {
        id: (children.props.id as string | undefined) ?? id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error || hint ? msgId : undefined,
      })
    : children;
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={(children.props.id as string | undefined) ?? id} className="block text-sm font-medium text-slate-700">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      {control}
      {error ? (
        <p id={msgId} role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : (
        hint && (
          <p id={msgId} className="text-xs text-slate-500">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
