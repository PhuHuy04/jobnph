import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoutes } from '../../test/render';
import { adminUser, candidateUser, employerUser } from '../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { ProtectedRoute } from './protected-route';

const routes = [
  { path: '/', element: <p>Trang chủ</p> },
  { path: '/dang-nhap', element: <p>Trang đăng nhập</p> },
  {
    element: <ProtectedRoute roles={['ADMIN']} />,
    children: [{ path: '/admin/cong-ty', element: <p>Nội dung admin</p> }],
  },
  {
    element: <ProtectedRoute roles={['CANDIDATE']} />,
    children: [{ path: '/ung-vien/cv', element: <p>CV của tôi</p> }],
  },
];

describe('ProtectedRoute — chặn theo đăng nhập và vai trò', () => {
  it('khách vào /ung-vien/cv?x=1 → chuyển tới /dang-nhap?redirect=%2Fung-vien%2Fcv%3Fx%3D1', async () => {
    useAuthStore.getState().clear();
    const { router } = renderRoutes(routes, '/ung-vien/cv?x=1');
    expect(await screen.findByText('Trang đăng nhập')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dang-nhap');
    expect(router.state.location.search).toBe('?redirect=%2Fung-vien%2Fcv%3Fx%3D1');
  });

  it('rời đi chủ động (clear("/"), vd vừa xóa tài khoản) → về trang chủ, không hỏi đăng nhập', async () => {
    useAuthStore.getState().clear('/');
    const { router } = renderRoutes(routes, '/ung-vien/cv');
    expect(await screen.findByText('Trang chủ')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('NTD vào /admin/cong-ty → thấy "Bạn không có quyền truy cập trang này"', async () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: employerUser });
    renderRoutes(routes, '/admin/cong-ty');
    expect(await screen.findByText('Bạn không có quyền truy cập trang này')).toBeInTheDocument();
    expect(screen.queryByText('Nội dung admin')).not.toBeInTheDocument();
  });

  it('ADMIN vào /admin/cong-ty → thấy nội dung', async () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: adminUser });
    renderRoutes(routes, '/admin/cong-ty');
    expect(await screen.findByText('Nội dung admin')).toBeInTheDocument();
  });

  it('ứng viên vào trang ứng viên → thấy nội dung', async () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    renderRoutes(routes, '/ung-vien/cv');
    expect(await screen.findByText('CV của tôi')).toBeInTheDocument();
  });
});
