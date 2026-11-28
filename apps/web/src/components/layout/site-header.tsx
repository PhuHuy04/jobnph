import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router';
import { buttonVariants } from '@/components/ui/button-variants';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/auth-store';
import { Logo } from './logo';
import { NotificationBell } from './notification-bell';
import { UserMenu } from './user-menu';

const links = [
  { to: '/viec-lam', label: 'Việc làm' },
  { to: '/cong-ty', label: 'Công ty' },
];

export function SiteHeader() {
  const status = useAuthStore((s) => s.status);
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
          <button type="button" className="rounded-lg p-2 md:hidden" aria-label={open ? 'Đóng menu' : 'Mở menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav aria-label="Menu di động" className="border-t border-slate-100 px-4 py-2 md:hidden" onClick={() => setOpen(false)}>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={(a) => cn(navCls(a), 'block')}>
              {l.label}
            </NavLink>
          ))}
          {status !== 'authenticated' && (
            <div className="flex gap-2 py-2">
              <Link to="/dang-nhap" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'flex-1' })}>
                Đăng nhập
              </Link>
              <Link to="/dang-ky" className={buttonVariants({ variant: 'accent', size: 'sm', className: 'flex-1' })}>
                Đăng ký
              </Link>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
