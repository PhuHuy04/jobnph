import { NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import type { UserRole } from '@/api/schemas/enums';
import { useScrollHints } from '@/hooks/use-scroll-hints';
import { cn } from '@/lib/cn';
import { labels } from '@/lib/labels';
import { AnnouncementBar } from './announcement-bar';
import { navFor } from './nav-items';
import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';
import { VerifyEmailBanner } from './verify-email-banner';

/** Bố cục khu công khai: header + nội dung + footer. */
export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollRestoration />
      <SiteHeader />
      {/* Đặt dưới thanh menu, không sát mép trên cửa sổ: một số trình duyệt/tiện ích (thanh công cụ
          trượt xuống khi toàn màn hình, nút AI…) chiếm dải sát mép trên và nuốt cú bấm ở đó. */}
      <AnnouncementBar />
      <VerifyEmailBanner />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}

/** Bố cục khu quản lý của từng vai trò: menu bên trái (trên mobile thành thanh cuộn ngang). */
export function DashboardLayout({ role }: { role: UserRole }) {
  const { pathname } = useLocation();
  const navRef = useScrollHints<HTMLElement>(pathname);
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollRestoration />
      <SiteHeader />
      <VerifyEmailBanner />
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-4 sm:gap-6 sm:py-6 lg:flex-row">
        <aside className="min-w-0 lg:w-60 lg:shrink-0">
          <p className="mb-2 hidden px-3 text-xs font-semibold tracking-wide text-slate-500 uppercase lg:block">{labels.role[role]}</p>
          <nav ref={navRef} aria-label="Menu quản lý" className="scroll-hints -mx-4 flex gap-2 overflow-x-auto px-4 py-1 lg:mx-0 lg:flex-col lg:gap-1 lg:p-0">
            {navFor(role).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to.split('/').length === 2} // "/nha-tuyen-dung" (Tổng quan) chỉ sáng khi đúng trang đó
                className={({ isActive }) =>
                  cn(
                    'flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-medium whitespace-nowrap lg:gap-2.5 lg:rounded-lg',
                    isActive ? 'bg-brand-50 text-brand-700' : 'bg-white text-slate-700 ring-1 ring-slate-200 lg:bg-transparent lg:ring-0 lg:hover:bg-white',
                  )
                }
              >
                <item.icon className="size-4" aria-hidden="true" />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
