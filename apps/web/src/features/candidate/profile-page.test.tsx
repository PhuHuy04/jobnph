import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { catalogHandlers } from '../../../test/msw/handlers';
import { renderWithProviders } from '../../../test/render';
import { candidateUser } from '../../../test/fixtures';
import type { CandidateProfile } from '@/api/schemas/candidate';
import { useAuthStore } from '@/stores/auth-store';
import { ProfilePage } from './profile-page';

const profile: CandidateProfile = {
  userId: 1, email: 'uv@test.vn', fullName: 'Nguyễn Văn A', phone: null, gender: null, dob: null, avatarUrl: null,
  headline: null, provinceId: null, wardId: null, address: null, yearsExp: null, desiredSalary: null, openToWork: true,
};

describe('Hồ sơ cá nhân ứng viên', () => {
  it('sửa họ tên, SĐT, tỉnh, kinh nghiệm → PATCH đúng kiểu số; cập nhật tên ở header', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      ...catalogHandlers,
      http.get('/api/v1/candidates/me', () => HttpResponse.json(profile)),
      http.patch('/api/v1/candidates/me', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ...profile, ...body });
      }),
    );
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    renderWithProviders(<ProfilePage />);
    const name = await screen.findByLabelText(/Họ và tên/);
    await userEvent.clear(name);
    await userEvent.type(name, 'Nguyễn Văn Bình');
    await userEvent.type(screen.getByLabelText(/Số điện thoại/), '0912345678');
    await userEvent.selectOptions(await screen.findByLabelText('Tỉnh/Thành phố'), '1');
    await userEvent.type(screen.getByLabelText(/Số năm kinh nghiệm/), '3');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await vi.waitFor(() => expect(body.fullName).toBe('Nguyễn Văn Bình'));
    expect(body).toMatchObject({ phone: '0912345678', provinceId: 1, yearsExp: 3, openToWork: true });
    await vi.waitFor(() => expect(useAuthStore.getState().user?.fullName).toBe('Nguyễn Văn Bình'));
  });

  it('SĐT sai định dạng → báo lỗi, không gọi API', async () => {
    let calls = 0;
    server.use(
      ...catalogHandlers,
      http.get('/api/v1/candidates/me', () => HttpResponse.json(profile)),
      http.patch('/api/v1/candidates/me', () => (calls++, HttpResponse.json(profile))),
    );
    useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser });
    renderWithProviders(<ProfilePage />);
    await userEvent.type(await screen.findByLabelText(/Số điện thoại/), '12345');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Số điện thoại gồm 10 số, bắt đầu bằng 0')).toBeInTheDocument();
    expect(calls).toBe(0);
  });
});
