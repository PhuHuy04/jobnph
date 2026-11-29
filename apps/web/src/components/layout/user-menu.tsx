import * as DM from '@radix-ui/react-dropdown-menu';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, LogOut } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { logout } from '@/api/endpoints/auth';
import { labels } from '@/lib/labels';
import { useAuthStore } from '@/stores/auth-store';
import { navFor } from './nav-items';

export function UserMenu() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  if (!user) return null;

  const onLogout = async () => {
    try {
      await logout(); // thu hồi refresh token ở server + xóa cookie
    } finally {
      useAuthStore.getState().clear();
      queryClient.clear(); // không để dữ liệu người cũ còn trong cache
      navigate('/');
    }
  };

  const initial = user.fullName.trim().split(/\s+/).pop()?.[0]?.toUpperCase() ?? '?';
  return (
    <DM.Root>
      <DM.Trigger className="flex items-center gap-2 rounded-full py-1 pr-2 pl-1 hover:bg-slate-100" aria-label="Tài khoản">
        <span className="flex size-8 items-center justify-center rounded-full bg-brand-700 text-sm font-semibold text-white">{initial}</span>
        <span className="hidden max-w-36 truncate text-sm font-medium sm:block">{user.fullName}</span>
        <ChevronDown className="hidden size-4 text-slate-500 sm:block" aria-hidden="true" />
      </DM.Trigger>
      <DM.Portal>
        <DM.Content align="end" sideOffset={8} className="z-50 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
          <div className="px-2.5 py-2">
            <p className="truncate font-medium text-slate-900">{user.fullName}</p>
            <p className="truncate text-xs text-slate-500">
              {user.email} · {labels.role[user.role]}
            </p>
          </div>
          <DM.Separator className="my-1 h-px bg-slate-100" />
          {navFor(user.role).map((item) => (
            <DM.Item key={item.to} asChild>
              <Link to={item.to} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 outline-none data-[highlighted]:bg-slate-100">
                <item.icon className="size-4 text-slate-500" aria-hidden="true" />
                {item.label}
              </Link>
            </DM.Item>
          ))}
          <DM.Separator className="my-1 h-px bg-slate-100" />
          <DM.Item onSelect={onLogout} className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-red-600 outline-none data-[highlighted]:bg-red-50">
            <LogOut className="size-4" aria-hidden="true" /> Đăng xuất
          </DM.Item>
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}
