import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { DashboardLayout, PublicLayout } from '@/components/layout/layouts';
import { NotFoundPage } from '@/features/public/not-found-page';
import { ProtectedRoute } from './protected-route';
import { RouteError } from './route-error';

/**
 * Nạp trang khi cần (lazy): mỗi trang thành 1 file JS riêng → lần đầu mở web tải ít hơn.
 * `name` là tên component được export trong file đó.
 */
const page = (load: () => Promise<Record<string, unknown>>, name: string): Pick<RouteObject, 'lazy'> => ({
  lazy: async () => ({ Component: (await load())[name] as ComponentType }),
});

/**
 * Cây route của app. LƯU Ý: các đường dẫn sau được BACKEND sinh ra trong thông báo/email — không được đổi:
 *   /ung-vien/viec-da-ung-tuyen/:id · /nha-tuyen-dung/ho-so/:id · /nha-tuyen-dung/cong-ty
 *   /nha-tuyen-dung/tin-tuyen-dung/:id · /xac-minh-email?token= · /dat-lai-mat-khau?token=
 */
export const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, ...page(() => import('@/features/public/home-page'), 'HomePage') },
          { path: 'viec-lam', ...page(() => import('@/features/public/job-search-page'), 'JobSearchPage') },
          { path: 'viec-lam/:slug', ...page(() => import('@/features/public/job-detail-page'), 'JobDetailPage') },
          { path: 'cong-ty', ...page(() => import('@/features/public/companies-page'), 'CompaniesPage') },
          { path: 'cong-ty/:slug', ...page(() => import('@/features/public/company-detail-page'), 'CompanyDetailPage') },
          { path: 'dang-nhap', ...page(() => import('@/features/auth/login-page'), 'LoginPage') },
          { path: 'dang-ky', ...page(() => import('@/features/auth/register-page'), 'RegisterPage') },
          { path: 'quen-mat-khau', ...page(() => import('@/features/auth/forgot-password-page'), 'ForgotPasswordPage') },
          { path: 'dat-lai-mat-khau', ...page(() => import('@/features/auth/reset-password-page'), 'ResetPasswordPage') },
          { path: 'xac-minh-email', ...page(() => import('@/features/auth/verify-email-page'), 'VerifyEmailPage') },
          { path: 'chinh-sach-bao-mat', ...page(() => import('@/features/legal/privacy-page'), 'PrivacyPage') },
          { path: 'dieu-khoan-su-dung', ...page(() => import('@/features/legal/terms-page'), 'TermsPage') },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        path: 'ung-vien',
        element: <ProtectedRoute roles={['CANDIDATE']} />,
        children: [
          {
            element: <DashboardLayout role="CANDIDATE" />,
            children: [
              { index: true, element: <Navigate to="viec-da-ung-tuyen" replace /> },
              { path: 'ho-so', ...page(() => import('@/features/candidate/profile-page'), 'ProfilePage') },
              { path: 'cv', ...page(() => import('@/features/candidate/cvs-page'), 'CvsPage') },
              { path: 'cv/tao', ...page(() => import('@/features/candidate/cv-builder-page'), 'CvBuilderPage') },
              { path: 'cv/:id/sua', ...page(() => import('@/features/candidate/cv-builder-page'), 'CvBuilderPage') },
              { path: 'viec-da-ung-tuyen', ...page(() => import('@/features/candidate/applications-page'), 'ApplicationsPage') },
              { path: 'viec-da-ung-tuyen/:id', ...page(() => import('@/features/candidate/application-detail-page'), 'ApplicationDetailPage') },
              { path: 'viec-da-luu', ...page(() => import('@/features/candidate/saved-jobs-page'), 'SavedJobsPage') },
              { path: 'cong-ty-theo-doi', ...page(() => import('@/features/candidate/followed-companies-page'), 'FollowedCompaniesPage') },
              { path: 'thong-bao', ...page(() => import('@/features/notifications/notifications-page'), 'NotificationsPage') },
              { path: 'tai-khoan', ...page(() => import('@/features/account/account-page'), 'AccountPage') },
            ],
          },
        ],
      },
      {
        path: 'nha-tuyen-dung',
        element: <ProtectedRoute roles={['EMPLOYER']} />,
        children: [
          {
            element: <DashboardLayout role="EMPLOYER" />,
            children: [
              { index: true, ...page(() => import('@/features/employer/dashboard-page'), 'EmployerDashboardPage') },
              { path: 'cong-ty', ...page(() => import('@/features/employer/company-page'), 'CompanyPage') },
              { path: 'tin-tuyen-dung', ...page(() => import('@/features/employer/jobs-page'), 'EmployerJobsPage') },
              { path: 'tin-tuyen-dung/moi', ...page(() => import('@/features/employer/job-form-page'), 'JobFormPage') },
              { path: 'tin-tuyen-dung/:id', ...page(() => import('@/features/employer/job-form-page'), 'JobFormPage') },
              { path: 'tin-tuyen-dung/:id/ung-vien', ...page(() => import('@/features/employer/applicants-page'), 'ApplicantsPage') },
              { path: 'ho-so/:id', ...page(() => import('@/features/employer/application-detail-page'), 'EmployerApplicationDetailPage') },
              { path: 'lich-phong-van', ...page(() => import('@/features/employer/interviews-page'), 'EmployerInterviewsPage') },
              { path: 'thong-bao', ...page(() => import('@/features/notifications/notifications-page'), 'NotificationsPage') },
              { path: 'tai-khoan', ...page(() => import('@/features/account/account-page'), 'AccountPage') },
            ],
          },
        ],
      },
      {
        path: 'admin',
        element: <ProtectedRoute roles={['ADMIN']} />,
        children: [
          {
            element: <DashboardLayout role="ADMIN" />,
            children: [
              { index: true, ...page(() => import('@/features/admin/dashboard-page'), 'AdminDashboardPage') },
              { path: 'cong-ty', ...page(() => import('@/features/admin/companies-page'), 'AdminCompaniesPage') },
              { path: 'tin-tuyen-dung', ...page(() => import('@/features/admin/jobs-page'), 'AdminJobsPage') },
              { path: 'tin-tuyen-dung/:id', ...page(() => import('@/features/admin/job-review-page'), 'AdminJobReviewPage') },
              { path: 'danh-gia', ...page(() => import('@/features/admin/reviews-page'), 'AdminReviewsPage') },
              { path: 'nguoi-dung', ...page(() => import('@/features/admin/users-page'), 'AdminUsersPage') },
              { path: 'nganh-nghe', ...page(() => import('@/features/admin/categories-page'), 'AdminCategoriesPage') },
              { path: 'ky-nang', ...page(() => import('@/features/admin/skills-page'), 'AdminSkillsPage') },
            ],
          },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
