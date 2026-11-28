import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { candidateUser } from '../../../test/fixtures';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { CvBuilderPage } from './cv-builder-page';
import { sampleCv } from './cv-builder/sample';

// Dựng PDF thật đã có test riêng (render.test.ts, môi trường node) → ở đây giả lập cho nhanh.
vi.mock('./cv-builder/render', () => ({
  renderCvPdf: vi.fn(async () => new Blob(['%PDF-1.4 fake'], { type: 'application/pdf' })),
}));

const profile = { userId: 1, email: 'uv@test.vn', fullName: 'Nguyễn Văn A', phone: '0987654321', gender: null, dob: null, avatarUrl: null, headline: 'Kế toán viên', provinceId: null, wardId: null, address: 'Hà Đông, Hà Nội', yearsExp: 2, desiredSalary: null, openToWork: true };
const cvRes = { id: 12, title: 'CV', type: 'BUILDER', fileName: 'CV.pdf', fileSize: 10, template: 'modern', isDefault: true, createdAt: '2026-11-29T00:00:00.000Z', modifiedAt: '2026-11-29T00:00:00.000Z' };

type Sent = { title: FormDataEntryValue | null; template: FormDataEntryValue | null; data: unknown; file: File };
const capture = async (request: Request): Promise<Sent> => {
  const fd = await request.formData();
  return { title: fd.get('title'), template: fd.get('template'), data: JSON.parse(String(fd.get('data'))), file: fd.get('file') as File };
};

describe('Trang tạo CV online', () => {
  beforeEach(() => useAuthStore.getState().setSession({ accessToken: 't', user: candidateUser }));

  it('tạo mới: điền sẵn từ hồ sơ; thêm 2 kinh nghiệm; chọn mẫu; Lưu → POST multipart đúng JSON + PDF + mẫu → về trang CV', async () => {
    let sent: Sent | undefined;
    server.use(
      http.get('/api/v1/candidates/me', () => HttpResponse.json(profile)),
      http.post('/api/v1/cvs/builder', async ({ request }) => ((sent = await capture(request)), HttpResponse.json(cvRes, { status: 201 }))),
    );
    const { router } = renderWithProviders(<CvBuilderPage />, { route: '/ung-vien/cv/tao', path: '/ung-vien/cv/tao', extraRoutes: [{ path: '/ung-vien/cv', element: <p>Trang CV</p> }] });
    expect(await screen.findByLabelText(/^Họ và tên/)).toHaveValue('Nguyễn Văn A');
    expect(screen.getByLabelText(/^Email/)).toHaveValue('uv@test.vn');
    expect(screen.getByLabelText('Chức danh')).toHaveValue('Kế toán viên');
    await userEvent.type(screen.getByLabelText(/^Tên CV/), 'CV Kế toán online');
    await userEvent.click(screen.getByRole('radio', { name: /Minimal/ }));
    for (const [company, pos] of [['Công ty A', 'Kế toán viên'], ['Công ty B', 'Thực tập sinh']]) {
      await userEvent.click(screen.getByRole('button', { name: 'Thêm kinh nghiệm' }));
      const i = screen.getAllByLabelText(/^Công ty/).length - 1;
      await userEvent.type(screen.getAllByLabelText(/^Công ty/)[i], company);
      await userEvent.type(screen.getAllByLabelText(/^Vị trí/)[i], pos);
      await userEvent.type(screen.getAllByLabelText(/^Từ tháng/)[i], '2024-01');
    }
    await userEvent.click(screen.getByRole('button', { name: 'Lưu CV' }));
    expect(await screen.findByText('Trang CV')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/ung-vien/cv');
    expect(sent!.title).toBe('CV Kế toán online');
    expect(sent!.template).toBe('minimal');
    expect(sent!.file.type).toBe('application/pdf');
    expect(sent!.data).toMatchObject({
      personal: { fullName: 'Nguyễn Văn A', email: 'uv@test.vn', phone: '0987654321', title: 'Kế toán viên', address: 'Hà Đông, Hà Nội' },
      experiences: [
        { company: 'Công ty A', position: 'Kế toán viên', startDate: '2024-01', endDate: null },
        { company: 'Công ty B', position: 'Thực tập sinh', startDate: '2024-01', endDate: null },
      ],
    });
  });

  it('thiếu tên CV / họ tên → báo lỗi, không gửi', async () => {
    const spy = vi.fn();
    server.use(http.get('/api/v1/candidates/me', () => HttpResponse.json({ ...profile, fullName: '' })), http.post('/api/v1/cvs/builder', () => (spy(), HttpResponse.json(cvRes))));
    renderWithProviders(<CvBuilderPage />, { route: '/ung-vien/cv/tao', path: '/ung-vien/cv/tao' });
    await screen.findByLabelText(/^Họ và tên/);
    await userEvent.click(screen.getByRole('button', { name: 'Lưu CV' }));
    expect(await screen.findByText('Tên CV từ 2 đến 100 ký tự')).toBeInTheDocument();
    expect(screen.getByText('Họ tên từ 2 đến 100 ký tự')).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it('sửa CV: nạp builderData + mẫu đã lưu; Lưu → PUT /cvs/:id/builder', async () => {
    let sent: Sent | undefined;
    server.use(
      http.get('/api/v1/cvs/12', () => HttpResponse.json({ ...cvRes, title: 'CV cũ', template: 'classic', builderData: sampleCv })),
      http.put('/api/v1/cvs/12/builder', async ({ request }) => ((sent = await capture(request)), HttpResponse.json(cvRes))),
    );
    renderWithProviders(<CvBuilderPage />, { route: '/ung-vien/cv/12/sua', path: '/ung-vien/cv/:id/sua', extraRoutes: [{ path: '/ung-vien/cv', element: <p>Trang CV</p> }] });
    expect(await screen.findByLabelText(/^Họ và tên/)).toHaveValue('Nguyễn Văn Ánh');
    expect(screen.getByLabelText(/^Tên CV/)).toHaveValue('CV cũ');
    expect(screen.getByRole('radio', { name: /Classic/ })).toBeChecked();
    expect(screen.getAllByLabelText(/^Công ty/)[0]).toHaveValue('Công ty Phần mềm Sao Việt');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu CV' }));
    expect(await screen.findByText('Trang CV')).toBeInTheDocument();
    expect(sent!.template).toBe('classic');
    expect(sent!.data).toEqual(sampleCv);
  });
});
