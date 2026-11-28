import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { employerUser, interview } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { addDays, isoToVnLocal, vnToday } from '@/lib/vn-date';
import { InterviewDialog } from './interview-dialog';

const tomorrow9 = `${addDays(vnToday(), 2)}T09:00`;

describe('Hộp thoại hẹn / dời lịch phỏng vấn', () => {
  beforeEach(() => useAuthStore.getState().setSession({ accessToken: 't', user: employerUser }));

  it('hẹn mới → POST đúng hồ sơ, scheduledAt là ISO UTC của giờ VN đã chọn', async () => {
    let body: Record<string, unknown> | undefined;
    server.use(http.post('/api/v1/employer/applications/77/interviews', async ({ request }) => ((body = (await request.json()) as Record<string, unknown>), HttpResponse.json(interview(), { status: 201 }))));
    const onOpenChange = vi.fn();
    renderWithProviders(<InterviewDialog open onOpenChange={onOpenChange} applicationId={77} />);
    await userEvent.type(screen.getByLabelText(/Thời gian/), tomorrow9);
    await userEvent.selectOptions(screen.getByLabelText('Thời lượng'), '90');
    await userEvent.type(screen.getByLabelText(/Link phòng họp/), 'https://zoom.us/j/123');
    await userEvent.click(screen.getByRole('button', { name: 'Hẹn phỏng vấn' }));
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const [ymd] = tomorrow9.split('T');
    expect(body).toEqual({ scheduledAt: `${ymd}T02:00:00.000Z`, durationMinutes: 90, mode: 'ONLINE', locationOrLink: 'https://zoom.us/j/123' });
  });

  it('đổi sang "Tại công ty" → nhãn thành "Địa điểm"; link sai / thiếu giờ → báo lỗi, không gọi API', async () => {
    const spy = vi.fn();
    server.use(http.post('/api/v1/employer/applications/77/interviews', () => (spy(), HttpResponse.json(interview()))));
    renderWithProviders(<InterviewDialog open onOpenChange={() => {}} applicationId={77} />);
    await userEvent.type(screen.getByLabelText(/Link phòng họp/), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Hẹn phỏng vấn' }));
    expect(await screen.findByText('Vui lòng chọn giờ phỏng vấn')).toBeInTheDocument();
    expect(screen.getByText('Link phỏng vấn phải bắt đầu bằng http:// hoặc https://')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Hình thức'), 'ONSITE');
    expect(screen.getByLabelText(/Địa điểm/)).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it('dời lịch → form điền sẵn giờ VN của lịch cũ; lưu → PATCH /employer/interviews/:id; lỗi API hiện trong form', async () => {
    const iv = interview();
    let body: Record<string, unknown> | undefined;
    server.use(
      http.patch('/api/v1/employer/interviews/501', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ statusCode: 409, error: 'CONFLICT', message: 'Lịch phỏng vấn đã bị hủy' }, { status: 409 });
      }),
    );
    renderWithProviders(<InterviewDialog open onOpenChange={() => {}} applicationId={77} interview={iv} />);
    expect(screen.getByLabelText(/Thời gian/)).toHaveValue(isoToVnLocal(iv.scheduledAt));
    expect(screen.getByLabelText(/Link phòng họp/)).toHaveValue(iv.locationOrLink);
    await userEvent.click(screen.getByRole('button', { name: 'Lưu lịch mới' }));
    expect(await screen.findByText('Lịch phỏng vấn đã bị hủy')).toBeInTheDocument();
    expect(body).toMatchObject({ durationMinutes: 45, note: 'Mang theo laptop' });
    expect(body).not.toHaveProperty('scheduledAt'); // giờ không đổi → không gửi
  });

  it('[review #4] lịch còn 10 phút nữa: sửa link (giờ giữ nguyên) vẫn lưu được', async () => {
    const soon = new Date(Date.now() + 10 * 60_000);
    soon.setUTCSeconds(0, 0);
    const iv = interview({ scheduledAt: soon.toISOString() });
    let body: Record<string, unknown> | undefined;
    server.use(http.patch('/api/v1/employer/interviews/501', async ({ request }) => ((body = (await request.json()) as Record<string, unknown>), HttpResponse.json(iv))));
    const onOpenChange = vi.fn();
    renderWithProviders(<InterviewDialog open onOpenChange={onOpenChange} applicationId={77} interview={iv} />);
    const link = screen.getByLabelText(/Link phòng họp/);
    await userEvent.clear(link);
    await userEvent.type(link, 'https://meet.google.com/link-moi');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu lịch mới' }));
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(body).toMatchObject({ locationOrLink: 'https://meet.google.com/link-moi' });
    expect(body).not.toHaveProperty('scheduledAt'); // giờ không đổi → không gửi
  });
});
