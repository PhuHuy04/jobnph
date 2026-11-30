import { useEffect } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { buttonVariants } from '@/components/ui/button-variants';
import { reportError } from '@/lib/error-tracking';

/** Lỗi không lường trước khi render (hoặc tải trang lazy thất bại) → không để màn hình trắng. */
export function RouteError() {
  const error = useRouteError();
  // Lỗi render thật (không phải 404 của router) → báo về hệ thống theo dõi lỗi.
  useEffect(() => {
    if (!isRouteErrorResponse(error)) reportError(error, { boundary: 'route' });
  }, [error]);
  const msg = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : 'Đã có lỗi bất ngờ xảy ra.';
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-20 text-center">
      <h1 className="text-xl font-bold text-slate-900">Ôi, có lỗi rồi</h1>
      <p className="mt-2 text-sm text-slate-600">{msg} Vui lòng tải lại trang.</p>
      <div className="mt-6 flex gap-2">
        <button type="button" className={buttonVariants({ variant: 'outline' })} onClick={() => window.location.reload()}>
          Tải lại
        </button>
        <Link to="/" className={buttonVariants()}>
          Về trang chủ
        </Link>
      </div>
    </div>
  );
}
