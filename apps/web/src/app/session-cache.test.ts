import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';
import { adminUser, candidateUser } from '../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { bindCacheToSession } from './session-cache';

describe('Cache dữ liệu gắn với phiên đăng nhập', () => {
  let unbind = () => {};
  afterEach(() => unbind());

  it('phiên kết thúc KHÔNG qua nút đăng xuất (bị khóa, đổi mật khẩu, refresh hết hạn) → xóa cache của người cũ', () => {
    const qc = new QueryClient();
    useAuthStore.getState().setSession({ accessToken: 'a', user: candidateUser });
    unbind = bindCacheToSession(qc);
    qc.setQueryData(['me', 'profile'], { fullName: 'Người A' });
    useAuthStore.getState().clear(); // interceptor/bootstrap gọi khi refresh thất bại
    expect(qc.getQueryData(['me', 'profile'])).toBeUndefined();
  });

  it('đổi sang người khác (không qua trạng thái khách) → xóa cache', () => {
    const qc = new QueryClient();
    useAuthStore.getState().setSession({ accessToken: 'a', user: candidateUser });
    unbind = bindCacheToSession(qc);
    qc.setQueryData(['me', 'applied-ids'], [1, 2]);
    useAuthStore.getState().setSession({ accessToken: 'b', user: adminUser });
    expect(qc.getQueryData(['me', 'applied-ids'])).toBeUndefined();
  });

  it('cùng người: làm mới token hay cập nhật tên → GIỮ cache', () => {
    const qc = new QueryClient();
    useAuthStore.getState().setSession({ accessToken: 'a', user: candidateUser });
    unbind = bindCacheToSession(qc);
    qc.setQueryData(['me', 'profile'], { fullName: 'Người A' });
    useAuthStore.getState().setSession({ accessToken: 'a2', user: candidateUser });
    useAuthStore.getState().setUser({ ...candidateUser, fullName: 'Tên mới' });
    expect(qc.getQueryData(['me', 'profile'])).toEqual({ fullName: 'Người A' });
  });
});
