import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { Toaster } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { employerUser } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { ApplicantsBoard } from './applicants-board';

const row = (id: number, status: string) => ({
  id, status, cvTitle: 'CV', createdAt: '2026-11-20T10:00:00.000Z', employerNote: null, candidateId: id, fullName: `Ứng viên ${id}`,
  email: `u${id}@test.vn`, phone: null, headline: 'Kế toán', yearsExp: 2, avatarUrl: null,
});
const data: Record<string, ReturnType<typeof row>[]> = { VIEWED: [row(1, 'VIEWED')], SHORTLISTED: [row(2, 'SHORTLISTED'), row(3, 'SHORTLISTED')], HIRED: [row(4, 'HIRED')] };
const counts = { VIEWED: 1, SHORTLISTED: 2, HIRED: 1 };

describe('Bảng ứng viên dạng cột', () => {
  let patched: { id: string; body: unknown }[] = [];
  let fetches = 0;
  beforeEach(() => {
    patched = [];
    fetches = 0;
    useAuthStore.getState().setSession({ accessToken: 't', user: employerUser });
    server.use(
      http.get('/api/v1/employer/jobs/9/applications', ({ request }) => {
        fetches += 1;
        const s = new URL(request.url).searchParams.get('status') ?? '';
        const items = data[s] ?? [];
        return HttpResponse.json({ items, meta: { page: 1, limit: 50, total: items.length, totalPages: 1, statusCounts: counts } });
      }),
      http.patch('/api/v1/employer/applications/:id/status', async ({ params, request }) => (patched.push({ id: String(params.id), body: await request.json() }), HttpResponse.json({}))),
    );
  });

  it('8 cột theo thứ tự máy trạng thái, có số đếm; thẻ nằm đúng cột', async () => {
    renderWithProviders(<ApplicantsBoard jobId={9} />);
    await screen.findByRole('region', { name: 'Phù hợp (2)' }); // chờ dữ liệu về
    const cols = screen.getAllByRole('region');
    expect(cols.map((c) => c.getAttribute('aria-label'))).toEqual(['Đã nộp (0)', 'NTD đã xem (1)', 'Phù hợp (2)', 'Phỏng vấn (0)', 'Mời làm việc (0)', 'Đã tuyển (1)', 'Từ chối (0)', 'Đã rút (0)']);
    const shortlisted = screen.getByRole('region', { name: 'Phù hợp (2)' });
    expect(await within(shortlisted).findByText('Ứng viên 2')).toBeInTheDocument();
    expect(within(shortlisted).getByText('Ứng viên 3')).toBeInTheDocument();
  });

  it('"Chuyển sang…" của thẻ Phù hợp chỉ có Phỏng vấn / Từ chối; thẻ Đã tuyển không có menu', async () => {
    renderWithProviders(<ApplicantsBoard jobId={9} />);
    const menu = await screen.findByRole('combobox', { name: 'Chuyển Ứng viên 2 sang…' });
    expect(within(menu).getAllByRole('option').map((o) => o.textContent)).toEqual(['Chuyển sang…', 'Phỏng vấn', 'Từ chối']);
    expect(screen.queryByRole('combobox', { name: 'Chuyển Ứng viên 4 sang…' })).not.toBeInTheDocument();
  });

  it('chọn "Phỏng vấn" → hộp xác nhận (có ghi chú) → PATCH INTERVIEW → các cột tải lại', async () => {
    renderWithProviders(<ApplicantsBoard jobId={9} />);
    const menu = await screen.findByRole('combobox', { name: 'Chuyển Ứng viên 2 sang…' });
    await userEvent.selectOptions(menu, 'INTERVIEW');
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Ứng viên 2');
    await userEvent.type(within(dialog).getByLabelText(/Ghi chú/), 'Hẹn tuần sau');
    const before = fetches;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận' }));
    await vi.waitFor(() => expect(patched).toEqual([{ id: '2', body: { status: 'INTERVIEW', note: 'Hẹn tuần sau' } }]));
    await vi.waitFor(() => expect(fetches).toBeGreaterThan(before));
  });

  it('[review #7] bấm Xác nhận rồi đóng hộp thoại ngay khi đang lưu → vẫn báo thành công và tải lại cột (không lỗi)', async () => {
    server.use(http.patch('/api/v1/employer/applications/:id/status', async () => (await delay(400), HttpResponse.json({}))));
    renderWithProviders(<><ApplicantsBoard jobId={9} /><Toaster /></>);
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Chuyển Ứng viên 2 sang…' }), 'INTERVIEW');
    const dialog = await screen.findByRole('dialog');
    const before = fetches;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(); // đã đóng trong lúc request còn chạy
    expect(await screen.findByText('Đã chuyển Ứng viên 2 sang "Phỏng vấn"')).toBeInTheDocument();
    await vi.waitFor(() => expect(fetches).toBeGreaterThan(before));
  });
});
