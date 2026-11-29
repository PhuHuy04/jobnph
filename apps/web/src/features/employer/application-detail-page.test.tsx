import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { employerUser, interview } from '../../../test/fixtures';
import type { EmployerApplicationDetail } from '@/api/schemas/applications';
import { useAuthStore } from '@/stores/auth-store';
import { EmployerApplicationDetailPage } from './application-detail-page';

const detail = (over: Partial<EmployerApplicationDetail> = {}): EmployerApplicationDetail => ({
  id: 77, status: 'SHORTLISTED', cvTitle: 'CV Kế toán', cvFileName: 'cv.pdf', coverLetter: 'Xin chào', employerNote: null,
  viewedAt: '2026-11-27T10:00:00.000Z', createdAt: '2026-11-26T10:00:00.000Z',
  job: { id: 101, title: 'Kế toán tổng hợp', slug: 'ke-toan-tong-hop-101' },
  candidate: { id: 9, fullName: 'Lê Thị C', email: 'c@test.vn', phone: '0912345678', gender: 'FEMALE', dob: '2000-01-01', headline: 'Kế toán', yearsExp: 2, desiredSalary: 12_000_000, provinceName: 'Thành phố Hà Nội', avatarUrl: null },
  history: [{ fromStatus: null, toStatus: 'APPLIED', note: null, createdAt: '2026-11-26T10:00:00.000Z' }],
  interviews: [],
  ...over,
});
const opts = { route: '/nha-tuyen-dung/ho-so/77', path: '/nha-tuyen-dung/ho-so/:id' };

describe('Chi tiết hồ sơ ứng viên (NTD)', () => {
  beforeEach(() => useAuthStore.getState().setSession({ accessToken: 't', user: employerUser }));

  it('SHORTLISTED → đúng 2 nút "Mời phỏng vấn" và "Từ chối"; bấm "Mời phỏng vấn" → PATCH { status: INTERVIEW }', async () => {
    let body: unknown;
    server.use(
      http.get('/api/v1/employer/applications/:id', () => HttpResponse.json(detail())),
      http.patch('/api/v1/employer/applications/:id/status', async ({ request }) => ((body = await request.json()), HttpResponse.json({}))),
    );
    renderWithProviders(<EmployerApplicationDetailPage />, opts);
    const group = await screen.findByRole('group', { name: 'Chuyển trạng thái' });
    const buttons = Array.from(group.querySelectorAll('button')).map((b) => b.textContent);
    expect(buttons).toEqual(['Mời phỏng vấn', 'Từ chối']);
    await userEvent.click(screen.getByRole('button', { name: 'Mời phỏng vấn' }));
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    await vi.waitFor(() => expect(body).toEqual({ status: 'INTERVIEW' }));
  });

  it('Từ chối kèm ghi chú → PATCH { status: REJECTED, note }', async () => {
    let body: unknown;
    server.use(
      http.get('/api/v1/employer/applications/:id', () => HttpResponse.json(detail({ status: 'VIEWED' }))),
      http.patch('/api/v1/employer/applications/:id/status', async ({ request }) => ((body = await request.json()), HttpResponse.json({}))),
    );
    renderWithProviders(<EmployerApplicationDetailPage />, opts);
    await userEvent.click(await screen.findByRole('button', { name: 'Từ chối' }));
    await userEvent.type(screen.getByLabelText(/Ghi chú gửi ứng viên/), 'Chưa đủ kinh nghiệm');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    await vi.waitFor(() => expect(body).toEqual({ status: 'REJECTED', note: 'Chưa đủ kinh nghiệm' }));
  });

  it('HIRED (kết thúc) → không còn nút chuyển trạng thái', async () => {
    server.use(http.get('/api/v1/employer/applications/:id', () => HttpResponse.json(detail({ status: 'HIRED' }))));
    renderWithProviders(<EmployerApplicationDetailPage />, opts);
    await screen.findByRole('heading', { name: 'Lê Thị C' });
    expect(screen.queryByRole('group', { name: 'Chuyển trạng thái' })).not.toBeInTheDocument();
  });

  it('lưu ghi chú nội bộ → PATCH note', async () => {
    let note: unknown;
    server.use(
      http.get('/api/v1/employer/applications/:id', () => HttpResponse.json(detail())),
      http.patch('/api/v1/employer/applications/:id/note', async ({ request }) => ((note = await request.json()), HttpResponse.json({}))),
    );
    renderWithProviders(<EmployerApplicationDetailPage />, opts);
    await userEvent.type(await screen.findByLabelText(/Ghi chú nội bộ/), 'Gọi lại thứ 2');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu ghi chú' }));
    await vi.waitFor(() => expect(note).toEqual({ note: 'Gọi lại thứ 2' }));
  });

  it('mở hồ sơ (backend tự chuyển "đã xem") → danh sách ứng viên + số đếm theo trạng thái được làm mới', async () => {
    server.use(http.get('/api/v1/employer/applications/:id', () => HttpResponse.json(detail({ status: 'VIEWED' }))));
    const { queryClient } = renderWithProviders(<EmployerApplicationDetailPage />, opts);
    queryClient.setQueryData(['employer', 'applicants', 101, {}], { items: [], meta: {} });
    await screen.findByRole('heading', { name: 'Lê Thị C' });
    await vi.waitFor(() => expect(queryClient.getQueryState(['employer', 'applicants', 101, {}])?.isInvalidated).toBe(true));
  });

  it('đổi trạng thái gặp 409 (hồ sơ đã đổi ở nơi khác) → tải lại hồ sơ để nút đúng trạng thái mới', async () => {
    let gets = 0;
    server.use(
      http.get('/api/v1/employer/applications/:id', () => (gets++, HttpResponse.json(detail()))),
      http.patch('/api/v1/employer/applications/:id/status', () =>
        HttpResponse.json({ statusCode: 409, error: 'CONFLICT', message: 'Không thể chuyển hồ sơ từ HIRED sang INTERVIEW' }, { status: 409 }),
      ),
    );
    renderWithProviders(<EmployerApplicationDetailPage />, opts);
    await userEvent.click(await screen.findByRole('button', { name: 'Mời phỏng vấn' }));
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    expect(await screen.findByText('Không thể chuyển hồ sơ từ HIRED sang INTERVIEW')).toBeInTheDocument();
    await vi.waitFor(() => expect(gets).toBeGreaterThanOrEqual(2));
  });

  it('VIEWED → không có nút "Hẹn phỏng vấn"; SHORTLISTED → có, kèm gợi ý tự chuyển trạng thái', async () => {
    server.use(http.get('/api/v1/employer/applications/:id', () => HttpResponse.json(detail({ status: 'VIEWED' }))));
    const { unmount } = renderWithProviders(<EmployerApplicationDetailPage />, opts);
    expect(await screen.findByText('Lịch phỏng vấn')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hẹn phỏng vấn/ })).not.toBeInTheDocument();
    unmount();
    server.use(http.get('/api/v1/employer/applications/:id', () => HttpResponse.json(detail({ status: 'SHORTLISTED' }))));
    renderWithProviders(<EmployerApplicationDetailPage />, opts);
    expect(await screen.findByRole('button', { name: /Hẹn phỏng vấn/ })).toBeInTheDocument();
    expect(screen.getByText('Hẹn phỏng vấn sẽ tự chuyển hồ sơ sang "Phỏng vấn".')).toBeInTheDocument();
  });

  it('lịch sắp tới có "Dời lịch" / "Hủy lịch"; lịch đã hủy hiện lý do và không có nút; hủy cần lý do ≥ 5 ký tự', async () => {
    let cancelBody: unknown;
    server.use(
      http.get('/api/v1/employer/applications/:id', () =>
        HttpResponse.json(detail({ status: 'INTERVIEW', interviews: [interview(), interview({ id: 502, status: 'CANCELLED', cancelReason: 'Người phỏng vấn bận' })] })),
      ),
      http.post('/api/v1/employer/interviews/:id/cancel', async ({ request, params }) => ((cancelBody = { id: params.id, ...(await request.json() as object) }), HttpResponse.json(interview({ status: 'CANCELLED' })))),
    );
    renderWithProviders(<EmployerApplicationDetailPage />, opts);
    const list = await screen.findByRole('list', { name: 'Lịch phỏng vấn' });
    expect(list.querySelectorAll('li')).toHaveLength(2);
    expect(screen.getByText('Lý do hủy: Người phỏng vấn bận')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Dời lịch' })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'https://meet.google.com/abc-defg-hij' })).toHaveAttribute('rel', 'noopener noreferrer');
    await userEvent.click(screen.getByRole('button', { name: 'Hủy lịch' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy lịch' }));
    expect(await within(dialog).findByText('Lý do hủy từ 5 đến 500 ký tự')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Lý do/), 'Đổi người phỏng vấn');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy lịch' }));
    await vi.waitFor(() => expect(cancelBody).toEqual({ id: '501', reason: 'Đổi người phỏng vấn' }));
  });
});
