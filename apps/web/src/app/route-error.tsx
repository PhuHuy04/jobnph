import { useEffect } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { buttonVariants } from '@/components/ui/button-variants';
import { isChunkLoadError, reloadForNewVersion } from '@/lib/chunk-error';
import { reportError } from '@/lib/error-tracking';

/** Lỗi không lường trước khi render (hoặc tải trang lazy thất bại) → không để màn hình trắng. */
export function RouteError() {
  const error = useRouteError();
  // Lỗi render thật (không phải 404 của router) → báo về hệ thống theo dõi lỗi.
  const chunk = isChunkLoadError(error);
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  useEffect(() => {
    if (chunk) {
      // Có mạng mà vẫn thiếu file → tab đang chạy bản cũ: tự tải lại để lấy bản mới.
      if (!offline) reloadForNewVersion();
      return;
    }
    if (!isRouteErrorResponse(error)) reportError(error, { boundary: 'route' });
  }, [error, chunk, offline]);
  const title = chunk && offline ? 'Mất kết nối mạng' : chunk ? 'Đã có phiên bản mới' : 'Ôi, có lỗi rồi';
  const msg = chunk
    ? offline
      ? 'Trang này chưa được tải về máy. Kết nối mạng lại rồi bấm "Tải lại".'
      : 'JobNPH vừa được cập nhật. Bấm "Tải lại" để dùng phiên bản mới nhất.'
    : `${isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : 'Đã có lỗi bất ngờ xảy ra.'} Vui lòng tải lại trang.`;
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-20 text-center">
      <h1 className="text-xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">{msg}</p>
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
