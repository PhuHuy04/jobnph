import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { candidateUser, cv, fileOfSize } from '../../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { CvsPage } from './cvs-page';

describe('Trang CV của tôi', () => {
  beforeEach(() => useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser }));

  it('chọn file .docx → báo lỗi ngay, KHÔNG gọi API upload', async () => {
    let uploads = 0;
    server.use(
      http.get('/api/v1/cvs', () => HttpResponse.json([])),
      http.post('/api/v1/cvs', () => (uploads++, HttpResponse.json(cv()))),
    );
    renderWithProviders(<CvsPage />);
    await userEvent.type(await screen.findByLabelText(/Tên CV/), 'CV mới');
    await userEvent.upload(screen.getByLabelText(/File PDF/), fileOfSize(1000, 'cv.docx', 'application/msword'), { applyAccept: false });
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));
    expect(await screen.findByText('Chỉ nhận file PDF')).toBeInTheDocument();
    expect(uploads).toBe(0);
  });

  it('upload PDF hợp lệ → gửi multipart có title + file, danh sách tải lại', async () => {
    let gotTitle: FormDataEntryValue | null = null;
    let list = [] as ReturnType<typeof cv>[];
    server.use(
      http.get('/api/v1/cvs', () => HttpResponse.json(list)),
      http.post('/api/v1/cvs', async ({ request }) => {
        const fd = await request.formData();
        gotTitle = fd.get('title');
        list = [cv({ id: 9, title: 'CV mới', isDefault: true })];
        return HttpResponse.json(list[0], { status: 201 });
      }),
    );
    renderWithProviders(<CvsPage />);
    await userEvent.type(await screen.findByLabelText(/Tên CV/), 'CV mới');
    await userEvent.upload(screen.getByLabelText(/File PDF/), fileOfSize(2000, 'cv.pdf', 'application/pdf'));
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));
    expect(await screen.findByRole('heading', { name: 'CV mới' })).toBeInTheDocument();
    expect(gotTitle).toBe('CV mới');
  });

  it('đặt mặc định → POST /cvs/:id/default rồi tải lại', async () => {
    let defaultId: string | undefined;
    server.use(
      http.get('/api/v1/cvs', () => HttpResponse.json([cv({ id: 7, title: 'CV A', isDefault: true }), cv({ id: 8, title: 'CV B' })])),
      http.post('/api/v1/cvs/:id/default', ({ params }) => ((defaultId = params.id as string), HttpResponse.json({}))),
    );
    renderWithProviders(<CvsPage />);
    const row = (await screen.findByRole('heading', { name: 'CV B' })).closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Đặt làm mặc định' }));
    await vi.waitFor(() => expect(defaultId).toBe('8'));
  });

  it('đủ 10 CV → khóa nút tải lên, có giải thích', async () => {
    server.use(http.get('/api/v1/cvs', () => HttpResponse.json(Array.from({ length: 10 }, (_, i) => cv({ id: i + 1, title: `CV ${i + 1}` })))));
    renderWithProviders(<CvsPage />);
    expect(await screen.findByText(/tối đa 10 CV/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tải lên' })).toBeDisabled();
  });
});
