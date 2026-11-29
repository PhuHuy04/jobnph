import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router';
import { buttonVariants } from '@/components/ui/button-variants';
import { cn } from '@/lib/cn';
import { labels } from '@/lib/labels';
import { useAuthStore } from '@/stores/auth-store';
import { Logo } from './logo';
import { navFor } from './nav-items';
import { NotificationBell } from './notification-bell';
import { UserMenu } from './user-menu';

const links = [
  { to: '/viec-lam', label: 'Việc làm' },
  { to: '/cong-ty', label: 'Công ty' },
];

export function SiteHeader() {
  const status = useAuthStore((s) => s.status);
  const role = useAuthStore((s) => s.user?.role);
  const [open, setOpen] = useState(false);
  const navCls = ({ isActive }: { isActive: boolean }) =>
    cn('rounded-lg px-3 py-2 text-sm font-medium', isActive ? 'text-brand-700' : 'text-slate-700 hover:text-brand-700');

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
        <Logo />
        <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={navCls}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {status === 'authenticated' ? (
            <>
              <NotificationBell />
              <UserMenu />
            </>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link to="/dang-nhap" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                Đăng nhập
              </Link>
              <Link to="/dang-ky" className={buttonVariants({ variant: 'accent', size: 'sm' })}>
                Đăng ký
              </Link>
            </div>
          )}
          <button type="button" className="-mr-2 rounded-lg p-2.5 md:hidden" aria-label={open ? 'Đóng menu' : 'Mở menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav aria-label="Menu di động" className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-slate-100 px-4 py-2 md:hidden" onClick={() => setOpen(false)}>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={(a) => cn(navCls(a), 'block py-3 text-base')}>
              {l.label}
            </NavLink>
          ))}
          {status === 'authenticated' && role && (
            <div className="mt-1 border-t border-slate-100 pt-2">
              <p className="px-3 pt-1 pb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">{labels.role[role]}</p>
              {navFor(role).map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to.split('/').length === 2}
                  className={(a) => cn(navCls(a), 'flex items-center gap-3 py-3 text-base')}
                >
                  <item.icon className="size-5 text-slate-400" aria-hidden="true" />
                  {item.label}
                </NavLink>
              ))}
            </div>
          )}
          {status !== 'authenticated' && (
            <div className="flex gap-2 py-3">
              <Link to="/dang-nhap" className={buttonVariants({ variant: 'outline', className: 'flex-1' })}>
                Đăng nhập
              </Link>
              <Link to="/dang-ky" className={buttonVariants({ variant: 'accent', className: 'flex-1' })}>
                Đăng ký
              </Link>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
