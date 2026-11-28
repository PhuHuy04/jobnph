import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { apiError } from '../../../test/msw/handlers';
import { renderWithProviders } from '../../../test/render';
import { candidateUser, cv } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { ApplyDialog } from './apply-dialog';

const job = { id: 101, title: 'Kế toán tổng hợp' };
const setup = (cvs = [cv({ id: 7, title: 'CV cũ' }), cv({ id: 8, title: 'CV mặc định', isDefault: true })], verified = true) => {
  useAuthStore.getState().setSession({ accessToken: 't', user: { ...candidateUser, emailVerified: verified } });
  server.use(http.get('/api/v1/cvs', () => HttpResponse.json(cvs)));
  const onOpenChange = vi.fn();
  renderWithProviders(<ApplyDialog job={job} open onOpenChange={onOpenChange} />);
  return { onOpenChange };
};

describe('Hộp thoại ứng tuyển', () => {
  it('chọn sẵn CV mặc định; nộp gửi { jobId, cvId, coverLetter } rồi đóng', async () => {
    let body: unknown;
    server.use(http.post('/api/v1/applications', async ({ request }) => ((body = await request.json()), HttpResponse.json({ id: 1 }, { status: 201 }))));
    const { onOpenChange } = setup();
    const select = await screen.findByLabelText(/Chọn CV/);
    await vi.waitFor(() => expect(select).toHaveValue('8'));
    await userEvent.type(screen.getByLabelText(/Thư giới thiệu/), 'Xin chào');
    await userEvent.click(screen.getByRole('button', { name: 'Nộp hồ sơ' }));
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(body).toEqual({ jobId: 101, cvId: 8, coverLetter: 'Xin chào' });
  });

  it('thư giới thiệu quá 2000 ký tự → báo lỗi, không gọi API', async () => {
    setup();
    await screen.findByLabelText(/Chọn CV/);
    const ta = screen.getByLabelText(/Thư giới thiệu/);
    await userEvent.click(ta);
    await userEvent.paste('a'.repeat(2001));
    await userEvent.click(screen.getByRole('button', { name: 'Nộp hồ sơ' }));
    expect(await screen.findByText('Thư giới thiệu tối đa 2000 ký tự')).toBeInTheDocument();
  });

  it('đã nộp rồi (409) → hiện message API', async () => {
    server.use(http.post('/api/v1/applications', () => apiError(409, 'Bạn đã ứng tuyển tin này')));
    setup();
    await vi.waitFor(() => expect(screen.getByLabelText(/Chọn CV/)).toHaveValue('8'));
    await userEvent.click(screen.getByRole('button', { name: 'Nộp hồ sơ' }));
    expect(await screen.findByText('Bạn đã ứng tuyển tin này')).toBeInTheDocument();
  });

  it('chưa có CV → link "Tải CV lên" tới /ung-vien/cv, không có nút nộp', async () => {
    setup([]);
    expect(await screen.findByRole('link', { name: 'Tải CV lên' })).toHaveAttribute('href', '/ung-vien/cv');
    expect(screen.queryByRole('button', { name: 'Nộp hồ sơ' })).not.toBeInTheDocument();
  });

  it('chưa xác minh email → nhắc xác minh, không cho nộp', async () => {
    setup(undefined, false);
    expect(await screen.findByText(/cần xác minh email/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nộp hồ sơ' })).not.toBeInTheDocument();
  });
});
