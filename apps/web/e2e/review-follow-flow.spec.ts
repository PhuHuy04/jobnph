import { expect, test } from '@playwright/test';
import { API, apiCandidate, apiToken, auth, login, newUserPage, vnDatePlus } from './helpers';

test('Theo dõi + đánh giá ẩn danh → admin ẩn → điểm về như cũ; công ty đăng tin mới → người theo dõi nhận thông báo realtime', async ({ page, browser, request }) => {
  const stamp = Date.now();
  const c = await apiCandidate(request, 'Ứng Viên Đánh Giá');
  const ntd = await apiToken(request, 'ntd1@jobnph.local');
  const company = await (await request.get(`${API}/companies/mine`, { headers: auth(ntd) })).json();
  const before = await (await request.get(`${API}/companies/${company.slug}`)).json();

  await login(page, c.email, c.password);
  await page.goto(`/cong-ty/${company.slug}`);
  await page.getByRole('button', { name: 'Theo dõi' }).click();
  await expect(page.getByRole('button', { name: 'Đang theo dõi' })).toBeVisible();
  await expect(page.getByText(`${before.followerCount + 1} người theo dõi`)).toBeVisible();

  // Viết đánh giá 5 sao, ẩn danh
  await page.getByRole('button', { name: 'Viết đánh giá' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: '5 sao' }).check({ force: true }); // input sr-only nằm trong nhãn hình ngôi sao
  await dialog.getByLabel('Tiêu đề').fill(`Môi trường tuyệt vời ${stamp}`);
  await dialog.getByLabel('Ưu điểm').fill('Đồng nghiệp thân thiện, quản lý hỗ trợ tận tình.');
  await dialog.getByLabel('Nhược điểm').fill('Văn phòng hơi xa trung tâm thành phố.');
  await dialog.getByRole('checkbox', { name: /Ẩn danh/ }).check();
  await dialog.getByRole('button', { name: 'Gửi đánh giá' }).click();
  await expect(page.getByText(`${before.ratingCount + 1} đánh giá`).first()).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: `Môi trường tuyệt vời ${stamp}` }).getByText('Ẩn danh')).toBeVisible();

  // Admin ẩn đánh giá → điểm về như cũ
  const admin = await newUserPage(browser, 'admin@jobnph.local');
  await admin.goto('/admin/danh-gia');
  await admin.getByRole('searchbox').fill(`${stamp}`);
  await admin.getByRole('button', { name: 'Tìm' }).click();
  await admin.getByRole('listitem').filter({ hasText: `Môi trường tuyệt vời ${stamp}` }).getByRole('button', { name: 'Ẩn' }).click();
  await admin.getByRole('dialog').getByRole('textbox').fill('Kiểm thử ẩn đánh giá');
  await admin.getByRole('dialog').getByRole('button', { name: 'Ẩn đánh giá' }).click();
  await expect(admin.getByText('Không có đánh giá nào')).toBeVisible();
  const after = await (await request.get(`${API}/companies/${company.slug}`)).json();
  expect({ avg: after.ratingAvg, count: after.ratingCount }).toEqual({ avg: before.ratingAvg, count: before.ratingCount });
  await page.reload();
  await expect(page.getByText(/Đánh giá của bạn đang bị ẩn: Kiểm thử ẩn đánh giá/)).toBeVisible();

  // ntd1 tạo tin, admin duyệt (qua API) → ứng viên đang mở trang nhận toast realtime, bấm "Xem" tới tin
  const cats = await (await request.get(`${API}/categories`)).json();
  const title = `Kế toán theo dõi ${stamp}`;
  const created = await request.post(`${API}/employer/jobs`, {
    headers: auth(ntd),
    data: {
      categoryId: cats[0].children?.[0]?.id ?? cats[0].id, title, description: '<p>Theo dõi công nợ và lập báo cáo tài chính.</p>',
      level: 'JUNIOR', experienceMin: 1, quantity: 1, salaryMin: 10_000_000, salaryMax: 15_000_000, salaryNegotiable: false,
      workType: 'FULL_TIME', dueDate: vnDatePlus(30), locations: [{ provinceId: 1, address: 'Ba Đình, Hà Nội' }],
    },
  });
  expect(created.status(), await created.text()).toBe(201);
  const jobId = (await created.json()).id;
  expect((await request.post(`${API}/employer/jobs/${jobId}/submit`, { headers: auth(ntd) })).status()).toBe(200);
  const adminToken = await apiToken(request, 'admin@jobnph.local');
  const approved = await (await request.post(`${API}/admin/jobs/${jobId}/approve`, { headers: auth(adminToken) })).json();

  const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'Công ty bạn theo dõi có tin mới' });
  await expect(toast).toBeVisible();
  await toast.getByRole('button', { name: 'Xem' }).click();
  await expect(page).toHaveURL(new RegExp(`/viec-lam/${approved.slug}$`));
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
});
