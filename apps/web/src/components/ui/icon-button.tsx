import { ChevronLeft, ChevronRight } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

const variants = {
  /** Nền trắng có viền — trên nền sáng (phân trang, cột ngành nghề…) */
  outline: 'border border-slate-300 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:border-slate-200 disabled:text-slate-300',
  /** Nổi trên ảnh/banner */
  floating: 'bg-white/90 text-slate-700 shadow ring-1 ring-slate-200 hover:bg-white disabled:text-slate-300',
  /** Trên nền tối (thanh thông báo) */
  onDark: 'text-brand-200 hover:bg-white/10 hover:text-white disabled:text-brand-200/40',
};
const sizes = { sm: 'size-8 [&>svg]:size-4', md: 'size-9 [&>svg]:size-4' };

export type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Bắt buộc: nút chỉ có biểu tượng thì trình đọc màn hình cần nhãn. */
  'aria-label': string;
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
};

/** Nút tròn chỉ có biểu tượng — dùng chung cho mọi nút trước/sau, đóng, v.v. Cả hình tròn đều bấm được. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton({ variant = 'outline', size = 'md', className, type = 'button', ...props }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:hover:bg-transparent',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
});

type ArrowProps = Omit<IconButtonProps, 'children' | 'aria-label'> & { label: string };
/** Nút mũi tên trái — kiểu chung cho phân trang, banner, thông báo, danh mục. */
export const PrevButton = ({ label, ...p }: ArrowProps) => (
  <IconButton aria-label={label} {...p}>
    <ChevronLeft aria-hidden="true" />
  </IconButton>
);
/** Nút mũi tên phải — kiểu chung cho phân trang, banner, thông báo, danh mục. */
export const NextButton = ({ label, ...p }: ArrowProps) => (
  <IconButton aria-label={label} {...p}>
    <ChevronRight aria-hidden="true" />
  </IconButton>
);
