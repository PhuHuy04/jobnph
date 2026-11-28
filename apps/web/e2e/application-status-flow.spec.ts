import { expect, test } from '@playwright/test';
import { API, DEMO_PASSWORD, login, newUserPage } from './helpers';

test('NTD mở hồ sơ (tự thành "NTD đã xem") → chuyển "Phù hợp" → ứng viên nhận thông báo và mở đúng hồ sơ', async ({ page, browser, request }) => {
  // Tìm 1 hồ sơ còn ở trạng thái APPLIED của ntd1 qua API (dữ liệu demo)
  const auth = await request.post(`${API}/auth/login`, { data: { email: 'ntd1@jobnph.local', password: DEMO_PASSWORD } });
  const headers = { authorization: `Bearer ${(await auth.json()).accessToken}` };
  const jobs = await (await request.get(`${API}/employer/jobs?status=PUBLISHED&limit=50`, { headers })).json();
  let target: { id: number; email: string } | undefined;
  for (const j of jobs.items) {
    const apps = await (await request.get(`${API}/employer/jobs/${j.id}/applications?status=APPLIED&limit=1`, { headers })).json();
    if (apps.items[0]) {
      target = { id: apps.items[0].id, email: apps.items[0].email };
      break;
    }
  }
  expect(target, 'dữ liệu demo phải có hồ sơ APPLIED').toBeDefined();

  // NTD mở hồ sơ → backend tự chuyển APPLIED → VIEWED
  await login(page, 'ntd1@jobnph.local');
  await page.goto(`/nha-tuyen-dung/ho-so/${target!.id}`);
  await expect(page.getByText('NTD đã xem').first()).toBeVisible();
  await page.getByRole('button', { name: 'Đưa vào danh sách phù hợp' }).click();
  await page.getByRole('dialog').getByLabel(/Ghi chú gửi ứng viên/).fill('Hẹn bạn trao đổi thêm');
  await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận' }).click();
  await expect(page.getByText('Phù hợp').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mời phỏng vấn' })).toBeVisible(); // bước kế tiếp theo máy trạng thái

  // Ứng viên đăng nhập ở máy khác → chuông có thông báo → mở → tới đúng hồ sơ
  const cand = await newUserPage(browser, target!.email);
  await expect(cand.getByRole('link', { name: /Thông báo \(\d+ chưa đọc\)/ })).toBeVisible();
  await cand.goto('/ung-vien/thong-bao');
  await cand.getByRole('button', { name: /Hồ sơ của bạn đã vào danh sách phù hợp/ }).first().click();
  await expect(cand).toHaveURL(new RegExp(`/ung-vien/viec-da-ung-tuyen/${target!.id}$`));
  await expect(cand.getByText('Phù hợp').first()).toBeVisible();
  await expect(cand.getByText('Hẹn bạn trao đổi thêm')).toBeVisible();
});
