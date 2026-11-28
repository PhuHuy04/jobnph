import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button-variants';

export function NotFoundPage({ title = 'Không tìm thấy trang', description = 'Đường dẫn không tồn tại hoặc đã bị xóa.' }: { title?: string; description?: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-20 text-center">
      <p className="text-6xl font-extrabold text-brand-200">404</p>
      <h1 className="mt-4 text-xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
      <Link to="/" className={buttonVariants({ className: 'mt-6' })}>
        Về trang chủ
      </Link>
    </div>
  );
}
