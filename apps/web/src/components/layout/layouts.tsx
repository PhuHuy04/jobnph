import { NavLink, Outlet, ScrollRestoration } from 'react-router';
import type { UserRole } from '@/api/schemas/enums';
import { cn } from '@/lib/cn';
import { labels } from '@/lib/labels';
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
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollRestoration />
      <SiteHeader />
      <VerifyEmailBanner />
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 lg:flex-row">
        <aside className="lg:w-60 lg:shrink-0">
          <p className="mb-2 hidden px-3 text-xs font-semibold tracking-wide text-slate-500 uppercase lg:block">{labels.role[role]}</p>
          <nav aria-label="Menu quản lý" className="flex gap-1 overflow-x-auto lg:flex-col">
            {navFor(role).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to.split('/').length === 2} // "/nha-tuyen-dung" (Tổng quan) chỉ sáng khi đúng trang đó
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap',
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-white',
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
