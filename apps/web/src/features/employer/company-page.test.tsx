import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { server } from '../../../test/msw/server';
import { apiError, catalogHandlers } from '../../../test/msw/handlers';
import { renderWithProviders } from '../../../test/render';
import { employerUser } from '../../../test/fixtures';
import type { MyCompany } from '@/api/schemas/companies';
import { useAuthStore } from '@/stores/auth-store';
import { CompanyPage } from './company-page';

const company = (over: Partial<MyCompany> = {}): MyCompany => ({
  id: 5, name: 'Công ty TNHH An Phát', slug: 'cong-ty-tnhh-an-phat', logoUrl: null, coverUrl: null, size: '50-199', website: null,
  ratingAvg: 0, ratingCount: 0, taxCode: '0101234567', email: null, phone: null, description: null, verifyStatus: 'PENDING',
  rejectReason: null, verifiedAt: null, createdAt: '2026-11-28T10:00:00.000Z',
  addresses: [{ id: 1, provinceId: 1, provinceName: 'Thành phố Hà Nội', wardId: null, wardName: null, addressDetail: '1 Láng Hạ' }],
  myRole: 'OWNER', ...over,
});

describe('Trang hồ sơ công ty (NTD)', () => {
  beforeEach(() => {
    server.use(...catalogHandlers);
    useAuthStore.getState().setSession({ accessToken: 't', user: employerUser });
  });

  it('chưa có công ty (404) → hiện form "Tạo hồ sơ công ty"', async () => {
    server.use(http.get('/api/v1/companies/mine', () => apiError(404, 'Bạn chưa có hồ sơ công ty')));
    renderWithProviders(<CompanyPage />);
    expect(await screen.findByRole('heading', { name: 'Tạo hồ sơ công ty' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Mã số thuế/)).toBeEnabled();
  });

  it('chưa xác minh email → form tạo bị khóa kèm nhắc', async () => {
    useAuthStore.getState().setSession({ accessToken: 't', user: { ...employerUser, emailVerified: false } });
    server.use(http.get('/api/v1/companies/mine', () => apiError(404, 'Bạn chưa có hồ sơ công ty')));
    renderWithProviders(<CompanyPage />);
    expect(await screen.findByText(/xác minh email trước khi tạo công ty/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Mã số thuế/)).toBeDisabled();
  });

  it('bị từ chối → hiện lý do và hướng dẫn sửa để tự gửi duyệt lại', async () => {
    server.use(http.get('/api/v1/companies/mine', () => HttpResponse.json(company({ verifyStatus: 'REJECTED', rejectReason: 'Mã số thuế không khớp tên công ty' }))));
    renderWithProviders(<CompanyPage />);
    expect(await screen.findByText('Mã số thuế không khớp tên công ty')).toBeInTheDocument();
    expect(screen.getByText(/hồ sơ sẽ tự gửi duyệt lại/)).toBeInTheDocument();
  });

  it('đang chờ duyệt → hiện "Đang chờ duyệt"', async () => {
    server.use(http.get('/api/v1/companies/mine', () => HttpResponse.json(company())));
    renderWithProviders(<CompanyPage />);
    expect((await screen.findAllByText('Đang chờ duyệt'))[0]).toBeInTheDocument();
  });
});
