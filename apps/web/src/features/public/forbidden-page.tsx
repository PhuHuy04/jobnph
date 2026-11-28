import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button-variants';

export function ForbiddenPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-20 text-center">
      <ShieldAlert className="size-12 text-accent-500" aria-hidden="true" />
      <h1 className="mt-4 text-xl font-bold text-slate-900">Bạn không có quyền truy cập trang này</h1>
      <p className="mt-2 text-sm text-slate-600">Trang này dành cho vai trò khác. Hãy quay về trang chủ hoặc đăng nhập bằng tài khoản phù hợp.</p>
      <Link to="/" className={buttonVariants({ className: 'mt-6' })}>
        Về trang chủ
      </Link>
    </div>
  );
}
